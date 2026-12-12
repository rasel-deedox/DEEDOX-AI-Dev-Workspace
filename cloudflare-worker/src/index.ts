import { verifyFirebaseIdToken } from './verifyFirebaseToken';
import {
  callProviderKey,
  executeWithFailover,
  getFailoverLogs,
  getKeysPool,
  saveKeysPool,
} from './failoverEngine';
import type { ChatMessage, Env, GatewayApiKey } from './types';

function maskApiKey(raw: string): string {
  if (!raw) return '';
  if (raw.length <= 10) return '••••••••';
  return `${raw.slice(0, 6)}••••••${raw.slice(-4)}`;
}

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.length === 0 || allowed.includes('*') || allowed.includes(origin)
      ? origin || '*'
      : allowed[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
    'Access-Control-Expose-Headers': 'X-Active-Key-Label, X-Failover-Hops',
  };
}

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

async function checkRateLimit(kv: KVNamespace, uid: string): Promise<boolean> {
  const minuteBucket = Math.floor(Date.now() / 60000);
  const rlKey = `rl:${uid}:${minuteBucket}`;
  const current = Number((await kv.get(rlKey)) || '0');
  if (current >= 60) return false;
  await kv.put(rlKey, String(current + 1), { expirationTtl: 120 });
  return true;
}

function isAdminAuthorized(request: Request, env: Env): boolean {
  const token = request.headers.get('X-Admin-Token') || '';
  return Boolean(env.ADMIN_SECRET_TOKEN && token === env.ADMIN_SECRET_TOKEN);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/health') {
      return jsonResponse({ ok: true, service: 'deedox-ai-gateway' }, 200, corsHeaders);
    }

    // Public AI Gateway Endpoint (Firebase JWT Protected or Server Admin Token)
    if (pathname === '/v1/chat' && request.method === 'POST') {
      let uid = '';
      if (isAdminAuthorized(request, env)) {
        uid = 'control-plane-proxy';
      } else {
        const authHeader = request.headers.get('Authorization') || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        if (!token) {
          return jsonResponse({ error: 'Missing Bearer Firebase ID Token' }, 401, corsHeaders);
        }

        try {
          const verified = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID);
          uid = verified.uid;
        } catch (err: any) {
          return jsonResponse(
            { error: err?.message || 'Unauthorized' },
            401,
            corsHeaders
          );
        }
      }

      const allowed = await checkRateLimit(env.DEEDOX_KV, uid);
      if (!allowed) {
        return jsonResponse({ error: 'Rate limit exceeded (60 req/min)' }, 429, corsHeaders);
      }

      try {
        const body = (await request.json()) as { messages?: ChatMessage[] };
        if (!Array.isArray(body?.messages) || body.messages.length === 0) {
          return jsonResponse({ error: 'messages array required' }, 400, corsHeaders);
        }
        const res = await executeWithFailover(env, body.messages);
        return jsonResponse(
          {
            reply: res.reply,
            content: res.reply,
            provider: res.activeKeyLabel,
            activeKeyLabel: res.activeKeyLabel,
            model: res.model,
            failoverHops: res.failoverHops,
          },
          200,
          corsHeaders,
          {
            'X-Active-Key-Label': res.activeKeyLabel,
            'X-Failover-Hops': String(res.failoverHops),
          }
        );
      } catch (err: any) {
        return jsonResponse({ error: err?.message || 'Gateway failed' }, 502, corsHeaders);
      }
    }

    // Protected Admin Routes
    if (pathname.startsWith('/admin/')) {
      if (!isAdminAuthorized(request, env)) {
        return jsonResponse({ error: 'Forbidden: Invalid X-Admin-Token' }, 403, corsHeaders);
      }

      if (pathname === '/admin/keys' && request.method === 'GET') {
        const pool = await getKeysPool(env.DEEDOX_KV);
        const logs = await getFailoverLogs(env.DEEDOX_KV);
        const masked = [...pool]
          .sort((a, b) => a.priority - b.priority)
          .map((k) => ({ ...k, apiKey: maskApiKey(k.apiKey) }));
        return jsonResponse({ keys: masked, failoverLogs: logs }, 200, corsHeaders);
      }

      if (pathname === '/admin/keys' && request.method === 'POST') {
        const body = (await request.json()) as Record<string, any>;
        const action = body.action || 'add';
        const pool = await getKeysPool(env.DEEDOX_KV);

        if (action === 'add') {
          const entry: GatewayApiKey = {
            id: body.id || `cfkey-${Date.now()}`,
            provider: body.provider || 'openrouter',
            label: String(body.label || body.provider || 'Key').trim(),
            apiKey: String(body.apiKey || '').trim(),
            model: String(body.model || 'openrouter/free').trim(),
            baseUrl: body.baseUrl ? String(body.baseUrl).trim() : undefined,
            priority: Number(body.priority) || pool.length + 1,
            enabled: true,
            status: 'HEALTHY',
            cooldownUntil: null,
            totalRequests: 0,
            failedRequests: 0,
          };
          pool.push(entry);
          await saveKeysPool(env.DEEDOX_KV, pool);
          return jsonResponse({ success: true, id: entry.id }, 200, corsHeaders);
        }

        if (action === 'toggle') {
          const target = pool.find((k) => k.id === body.id);
          if (target) {
            target.enabled = !target.enabled;
            target.status = target.enabled ? 'HEALTHY' : 'DISABLED';
            target.cooldownUntil = null;
            await saveKeysPool(env.DEEDOX_KV, pool);
          }
          return jsonResponse({ success: true }, 200, corsHeaders);
        }

        if (action === 'move_up' || action === 'move_down') {
          const sorted = [...pool].sort((a, b) => a.priority - b.priority);
          const idx = sorted.findIndex((k) => k.id === body.id);
          const swapIdx = action === 'move_up' ? idx - 1 : idx + 1;
          if (idx !== -1 && swapIdx >= 0 && swapIdx < sorted.length) {
            const tmp = sorted[idx].priority;
            sorted[idx].priority = sorted[swapIdx].priority;
            sorted[swapIdx].priority = tmp;
            await saveKeysPool(env.DEEDOX_KV, sorted);
          }
          return jsonResponse({ success: true }, 200, corsHeaders);
        }

        if (action === 'update_model') {
          const target = pool.find((k) => k.id === body.id);
          if (target && body.model) {
            target.model = String(body.model).trim();
            await saveKeysPool(env.DEEDOX_KV, pool);
          }
          return jsonResponse({ success: true }, 200, corsHeaders);
        }

        if (action === 'delete') {
          const filtered = pool.filter((k) => k.id !== body.id);
          await saveKeysPool(env.DEEDOX_KV, filtered);
          return jsonResponse({ success: true }, 200, corsHeaders);
        }

        return jsonResponse({ error: 'Unknown action' }, 400, corsHeaders);
      }

      if (pathname === '/admin/keys/test' && request.method === 'POST') {
        const body = (await request.json()) as { id: string };
        const pool = await getKeysPool(env.DEEDOX_KV);
        const target = pool.find((k) => k.id === body.id);
        if (!target) {
          return jsonResponse({ error: 'Key not found' }, 404, corsHeaders);
        }
        const testRes = await callProviderKey(target, [{ role: 'user', content: 'Say OK' }]);
        target.status = testRes.ok ? 'HEALTHY' : 'COOLDOWN';
        target.cooldownUntil = testRes.ok ? null : new Date(Date.now() + 5 * 60 * 1000).toISOString();
        await saveKeysPool(env.DEEDOX_KV, pool);
        return jsonResponse(
          { success: testRes.ok, status: testRes.status, message: testRes.ok ? 'HEALTHY' : testRes.error },
          200,
          corsHeaders
        );
      }

      if (pathname === '/admin/simulate-failover' && request.method === 'POST') {
        try {
          const res = await executeWithFailover(
            env,
            [{ role: 'user', content: 'Reply with: Failover verified.' }],
            { simulatePrimaryFailure: true }
          );
          return jsonResponse(
            {
              success: true,
              activeKeyLabel: res.activeKeyLabel,
              failoverHops: res.failoverHops,
              reply: res.reply,
            },
            200,
            corsHeaders
          );
        } catch (err: any) {
          return jsonResponse({ success: false, error: err?.message }, 200, corsHeaders);
        }
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404, corsHeaders);
  },
};
