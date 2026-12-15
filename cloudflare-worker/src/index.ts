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

async function checkDemoIpRateLimit(kv: KVNamespace, ip: string): Promise<boolean> {
  const hourBucket = Math.floor(Date.now() / 3600000);
  const rlKey = `demo_rl:${ip}:${hourBucket}`;
  const current = Number((await kv.get(rlKey)) || '0');
  if (current >= 20) return false;
  await kv.put(rlKey, String(current + 1), { expirationTtl: 3700 });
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

    // Public Sanitized Config for Website & Live Demo (no admin URLs or secrets)
    if (pathname === '/v1/public-config' && request.method === 'GET') {
      const enabledRaw = await env.DEEDOX_KV.get('demo_ai_enabled');
      const demoAiEnabled = enabledRaw === null ? true : enabledRaw === 'true';
      let docsFlags = {
        docsPublicVisible: true,
        docsScheduleStart: null as string | null,
        docsScheduleEnd: null as string | null,
      };
      try {
        const saved = (await env.DEEDOX_KV.get('docs_public_config_v1', 'json')) as Partial<typeof docsFlags> | null;
        if (saved) {
          docsFlags = { ...docsFlags, ...saved };
        }
      } catch {
        // Ignore parse error
      }
      let docsVisible = docsFlags.docsPublicVisible !== false;
      if (docsVisible && docsFlags.docsScheduleStart && docsFlags.docsScheduleEnd) {
        const now = new Date();
        const start = new Date(docsFlags.docsScheduleStart);
        const end = new Date(docsFlags.docsScheduleEnd);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
          docsVisible = now >= start && now <= end;
        }
      }
      let websiteConfig = {
        websiteDefaultTheme: 'light',
        demoThemeMode: 'dark_demo',
        announcementEnabled: false,
        announcementText: 'AI Dev Workspace v1.0.0 is officially released! Download the Windows Setup installer',
        announcementHref: 'download.html',
        heroTitle: '',
        heroSubtitle: '',
        demoVideoUrl: 'https://youtu.be/SsyNbw1Czk0',
        downloadExeUrl: 'https://github.com/rasel-deedox/DEEDOX-AI-Dev-Workspace/releases/download/v1.0.0/DEEDOX-AI-Dev-Workspace-Setup-1.0.0.exe',
        contactEmail: 'deedoxteam@gmail.com',
      };
      try {
        const savedSite = (await env.DEEDOX_KV.get('website_control_v1', 'json')) as Partial<typeof websiteConfig> | null;
        if (savedSite) {
          websiteConfig = { ...websiteConfig, ...savedSite };
        }
      } catch {
        // Ignore parse error
      }
      return jsonResponse(
        {
          flags: {
            demoAiEnabled,
            docsPublicVisible: docsVisible,
            docsScheduleStart: docsFlags.docsScheduleStart,
            docsScheduleEnd: docsFlags.docsScheduleEnd,
          },
          websiteConfig,
        },
        200,
        corsHeaders
      );
    }

    // Public Website Demo AI Endpoint (Admin-controlled ON/OFF in DEEDOX_KV, 20 req/hour per IP)
    if (pathname === '/v1/demo-chat' && request.method === 'POST') {
      const enabledRaw = await env.DEEDOX_KV.get('demo_ai_enabled');
      const isEnabled = enabledRaw === null ? true : enabledRaw === 'true';
      if (!isEnabled) {
        return jsonResponse(
          {
            active: false,
            message:
              'Live Demo AI is currently paused by the administrator. Enable it from the DEEDOX Control Plane to test live inference.',
          },
          200,
          corsHeaders
        );
      }

      const clientIp = request.headers.get('CF-Connecting-IP') || 'anonymous';
      const allowed = await checkDemoIpRateLimit(env.DEEDOX_KV, clientIp);
      if (!allowed) {
        return jsonResponse(
          {
            active: true,
            rateLimited: true,
            reply:
              'Demo AI hourly quota reached for this IP (20 requests/hour). Please try again shortly or download the desktop app for unlimited local Ollama & BYOK execution.',
            content:
              'Demo AI hourly quota reached for this IP (20 requests/hour). Please try again shortly or download the desktop app for unlimited local Ollama & BYOK execution.',
          },
          200,
          corsHeaders
        );
      }

      try {
        const body = (await request.json()) as { messages?: ChatMessage[] };
        if (!Array.isArray(body?.messages) || body.messages.length === 0) {
          return jsonResponse({ error: 'messages array required' }, 400, corsHeaders);
        }
        const res = await executeWithFailover(env, body.messages);
        return jsonResponse(
          {
            active: true,
            reply: res.reply,
            content: res.reply,
            provider: res.activeKeyLabel,
            model: res.model,
            failoverHops: res.failoverHops,
          },
          200,
          corsHeaders
        );
      } catch (err: any) {
        return jsonResponse(
          {
            active: true,
            error: err?.message || 'Demo AI gateway temporarily unavailable',
          },
          200,
          corsHeaders
        );
      }
    }

    // Public Cached Tech & AI News Endpoint (Dev.to + Hacker News, 30-min KV cache)
    if (pathname === '/v1/tech-news' && request.method === 'GET') {
      const CACHE_KEY = 'tech_news_cache_v1';
      try {
        const cached = (await env.DEEDOX_KV.get(CACHE_KEY, 'json')) as {
          items: any[];
          cachedAt: string;
        } | null;
        if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
          return jsonResponse({ ...cached, source: 'kv-cache' }, 200, corsHeaders);
        }
      } catch {
        // Cache miss
      }

      const items: Array<{
        id: string;
        title: string;
        summary: string;
        category: string;
        source: string;
        url: string;
        publishedAt: string;
        trendingScore: number;
        imageUrl: string;
      }> = [];

      try {
        const [aiRes, webRes, hnRes] = await Promise.all([
          fetch('https://dev.to/api/articles?tag=ai&per_page=8', {
            headers: { 'User-Agent': 'DEEDOX-Edge-News/1.0' },
          }),
          fetch('https://dev.to/api/articles?tag=webdev&per_page=6', {
            headers: { 'User-Agent': 'DEEDOX-Edge-News/1.0' },
          }),
          fetch('https://hacker-news.firebaseio.com/v0/topstories.json'),
        ]);

        if (aiRes.ok) {
          const arr = (await aiRes.json()) as any[];
          for (const a of arr) {
            items.push({
              id: `devto-ai-${a.id}`,
              title: String(a.title || ''),
              summary: String(a.description || 'AI engineering deep-dive on Dev.to.'),
              category: 'AI',
              source: 'Dev.to',
              url: String(a.url || 'https://dev.to'),
              publishedAt: String(a.published_at || new Date().toISOString()),
              trendingScore: Number(a.positive_reactions_count || 50) + Number(a.comments_count || 0) * 2,
              imageUrl: String(a.cover_image || a.social_image || ''),
            });
          }
        }

        if (webRes.ok) {
          const arr = (await webRes.json()) as any[];
          for (const a of arr) {
            if (items.some((x) => x.url === a.url)) continue;
            items.push({
              id: `devto-web-${a.id}`,
              title: String(a.title || ''),
              summary: String(a.description || 'Modern web engineering article on Dev.to.'),
              category: 'Web Dev',
              source: 'Dev.to',
              url: String(a.url || 'https://dev.to'),
              publishedAt: String(a.published_at || new Date().toISOString()),
              trendingScore: Number(a.positive_reactions_count || 40) + Number(a.comments_count || 0) * 2,
              imageUrl: String(a.cover_image || a.social_image || ''),
            });
          }
        }

        if (hnRes.ok) {
          const ids = ((await hnRes.json()) as number[]).slice(0, 6);
          const stories = await Promise.all(
            ids.map((id) =>
              fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) =>
                r.ok ? r.json() : null
              )
            )
          );
          for (const s of stories as any[]) {
            if (!s || !s.title) continue;
            items.push({
              id: `hn-${s.id}`,
              title: String(s.title),
              summary: `Trending on Hacker News with ${s.score || 0} points and ${s.descendants || 0} comments.`,
              category: /ai|llm|agent|gpt|claude|model/i.test(s.title) ? 'AI' : 'Startups',
              source: 'Hacker News',
              url: String(s.url || `https://news.ycombinator.com/item?id=${s.id}`),
              publishedAt: s.time ? new Date(s.time * 1000).toISOString() : new Date().toISOString(),
              trendingScore: Number(s.score || 30),
              imageUrl: '',
            });
          }
        }
      } catch {
        // Return any fetched items
      }

      items.sort((a, b) => b.trendingScore - a.trendingScore);
      const payload = { items, cachedAt: new Date().toISOString() };
      if (items.length > 0) {
        await env.DEEDOX_KV.put(CACHE_KEY, JSON.stringify(payload), { expirationTtl: 1800 });
      }
      return jsonResponse({ ...payload, source: 'live-fetch' }, 200, corsHeaders);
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

      if (pathname === '/admin/demo-ai' && request.method === 'GET') {
        const raw = await env.DEEDOX_KV.get('demo_ai_enabled');
        return jsonResponse(
          { demoAiEnabled: raw === null ? true : raw === 'true' },
          200,
          corsHeaders
        );
      }

      if (pathname === '/admin/demo-ai' && request.method === 'POST') {
        const body = (await request.json()) as { enabled?: boolean };
        const nextVal = Boolean(body?.enabled);
        await env.DEEDOX_KV.put('demo_ai_enabled', nextVal ? 'true' : 'false');
        return jsonResponse({ success: true, demoAiEnabled: nextVal }, 200, corsHeaders);
      }

      if (pathname === '/admin/docs-public' && request.method === 'POST') {
        const body = (await request.json()) as {
          docsPublicVisible?: boolean;
          docsScheduleStart?: string | null;
          docsScheduleEnd?: string | null;
        };
        await env.DEEDOX_KV.put(
          'docs_public_config_v1',
          JSON.stringify({
            docsPublicVisible: body.docsPublicVisible !== false,
            docsScheduleStart: body.docsScheduleStart || null,
            docsScheduleEnd: body.docsScheduleEnd || null,
          })
        );
        return jsonResponse({ success: true }, 200, corsHeaders);
      }

      if (pathname === '/admin/website-control' && request.method === 'GET') {
        const saved = await env.DEEDOX_KV.get('website_control_v1', 'json');
        return jsonResponse({ websiteConfig: saved || null }, 200, corsHeaders);
      }

      if (pathname === '/admin/website-control' && request.method === 'POST') {
        const body = (await request.json()) as Record<string, unknown>;
        await env.DEEDOX_KV.put('website_control_v1', JSON.stringify(body));
        return jsonResponse({ success: true, websiteConfig: body }, 200, corsHeaders);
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
