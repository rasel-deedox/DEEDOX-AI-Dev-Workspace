import type { ChatMessage, Env, FailoverEvent, GatewayApiKey } from './types';

export const KV_POOL_KEY = 'ai_keys_pool';
export const KV_LOGS_KEY = 'failover_logs';

export async function getKeysPool(kv: KVNamespace): Promise<GatewayApiKey[]> {
  const raw = await kv.get(KV_POOL_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as GatewayApiKey[];
  } catch {
    return [];
  }
}

export async function saveKeysPool(kv: KVNamespace, pool: GatewayApiKey[]): Promise<void> {
  await kv.put(KV_POOL_KEY, JSON.stringify(pool));
}

export async function getFailoverLogs(kv: KVNamespace): Promise<FailoverEvent[]> {
  const raw = await kv.get(KV_LOGS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as FailoverEvent[];
  } catch {
    return [];
  }
}

async function appendFailoverLog(kv: KVNamespace, event: FailoverEvent): Promise<void> {
  const logs = await getFailoverLogs(kv);
  const updated = [event, ...logs].slice(0, 50);
  await kv.put(KV_LOGS_KEY, JSON.stringify(updated));
}

export async function callProviderKey(
  keyEntry: GatewayApiKey,
  messages: ChatMessage[],
  simulateFailure = false
): Promise<{ ok: boolean; status: number; reply?: string; error?: string }> {
  if (simulateFailure) {
    return { ok: false, status: 429, error: 'Simulated 429 Rate Limit' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    if (keyEntry.provider === 'gemini') {
      const prompt = messages.map((m) => `${m.role}: ${m.content}`).join('\n');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        keyEntry.model || 'gemini-2.0-flash'
      )}:generateContent?key=${encodeURIComponent(keyEntry.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const data = (await res.json()) as any;
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return { ok: true, status: 200, reply: text };
    }

    if (keyEntry.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': keyEntry.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: keyEntry.model || 'claude-3-5-sonnet-latest',
          max_tokens: 1024,
          messages: messages.filter((m) => m.role !== 'system'),
        }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const data = (await res.json()) as any;
      const text = data?.content?.[0]?.text || '';
      return { ok: true, status: 200, reply: text };
    }

    const endpointMap: Record<string, string> = {
      openrouter: 'https://openrouter.ai/api/v1/chat/completions',
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      deepseek: 'https://api.deepseek.com/chat/completions',
      openai: 'https://api.openai.com/v1/chat/completions',
    };
    const url =
      keyEntry.provider === 'custom' && keyEntry.baseUrl
        ? `${keyEntry.baseUrl.replace(/\/+$/, '')}/chat/completions`
        : endpointMap[keyEntry.provider] || endpointMap.openrouter;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${keyEntry.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: keyEntry.model,
        messages,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    const data = (await res.json()) as any;
    const text = data?.choices?.[0]?.message?.content || '';
    return { ok: true, status: 200, reply: text };
  } catch (err: any) {
    return { ok: false, status: 504, error: err?.message || 'Timeout / Network error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function executeWithFailover(
  env: Env,
  messages: ChatMessage[],
  options?: { simulatePrimaryFailure?: boolean }
): Promise<{
  reply: string;
  activeKeyLabel: string;
  model: string;
  failoverHops: number;
}> {
  const pool = await getKeysPool(env.DEEDOX_KV);
  const nowMs = Date.now();

  let candidates = [...pool]
    .filter((k) => {
      if (!k.enabled || k.status === 'DISABLED') return false;
      if (k.cooldownUntil && new Date(k.cooldownUntil).getTime() > nowMs) return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority);

  if (candidates.length === 0) {
    // Fallback: if all enabled keys are in cooldown, try them in priority order anyway
    candidates = [...pool]
      .filter((k) => k.enabled && k.status !== 'DISABLED')
      .sort((a, b) => a.priority - b.priority);
  }

  if (candidates.length === 0) {
    throw new Error('No healthy AI API keys configured in DEEDOX_KV');
  }

  let hops = 0;

  for (let i = 0; i < candidates.length; i++) {
    const current = candidates[i];
    const simulate = Boolean(options?.simulatePrimaryFailure && i === 0);
    const result = await callProviderKey(current, messages, simulate);

    const target = pool.find((p) => p.id === current.id);
    if (result.ok) {
      if (target) {
        target.totalRequests += 1;
        target.status = 'HEALTHY';
        target.cooldownUntil = null;
        await saveKeysPool(env.DEEDOX_KV, pool);
      }
      return {
        reply: result.reply || '',
        activeKeyLabel: current.label,
        model: current.model,
        failoverHops: hops,
      };
    }

    hops += 1;
    const nextKey = candidates[i + 1];
    if (target) {
      target.totalRequests += 1;
      target.failedRequests += 1;
      target.status = 'COOLDOWN';
      target.cooldownUntil = new Date(Date.now() + 60 * 1000).toISOString();
      await saveKeysPool(env.DEEDOX_KV, pool);
    }

    await appendFailoverLog(env.DEEDOX_KV, {
      id: `fo-${Date.now()}-${i}`,
      fromKeyLabel: current.label,
      toKeyLabel: nextKey ? nextKey.label : 'NONE',
      status: result.status,
      reason: result.error || `HTTP ${result.status}`,
      timestamp: new Date().toISOString(),
    });
  }

  throw new Error('All configured AI API keys failed');
}
