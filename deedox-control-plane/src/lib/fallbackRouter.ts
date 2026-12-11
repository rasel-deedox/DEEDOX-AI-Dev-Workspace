import { readLocalDb, updateLocalDb } from './firebaseAdmin';
import type { ApiKeyEntry, FailoverLogEntry } from './types';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface FallbackResult {
  reply: string;
  activeProvider: string;
  activeModel: string;
  fallbackAttempts: number;
  failoverTrail: FailoverLogEntry[];
}

async function callSingleProvider(
  entry: ApiKeyEntry,
  messages: ChatMessage[],
  simulateFailure = false
): Promise<{ ok: boolean; status: number; reply?: string; error?: string }> {
  if (simulateFailure) {
    return { ok: false, status: 429, error: 'Simulated 429 Rate Limit' };
  }

  const key = entry.apiKey;
  const model = entry.defaultModel;

  try {
    if (entry.provider === 'gemini') {
      const prompt = messages.map((m) => `${m.role}: ${m.content}`).join('\n');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model || 'gemini-2.0-flash'
      )}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return { ok: true, status: 200, reply: text };
    }

    if (entry.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model || 'claude-3-5-sonnet-latest',
          max_tokens: 1024,
          messages: messages.filter((m) => m.role !== 'system'),
        }),
      });
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const json = await res.json();
      const text = json?.content?.[0]?.text || '';
      return { ok: true, status: 200, reply: text };
    }

    const baseMap: Record<string, string> = {
      openrouter: 'https://openrouter.ai/api/v1/chat/completions',
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      deepseek: 'https://api.deepseek.com/chat/completions',
      openai: 'https://api.openai.com/v1/chat/completions',
    };
    const endpoint =
      entry.provider === 'custom'
        ? `${(entry.baseUrl || 'http://localhost:11434/v1').replace(/\/+$/, '')}/chat/completions`
        : baseMap[entry.provider] || baseMap.openrouter;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.3,
      }),
    });
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content || '';
    return { ok: true, status: 200, reply: text };
  } catch (err: any) {
    return { ok: false, status: 503, error: err?.message || 'Network timeout' };
  }
}

export async function routeWithFallback(
  messages: ChatMessage[],
  options?: { simulatePrimaryFailure?: boolean }
): Promise<FallbackResult> {
  const db = readLocalDb();
  const nowMs = Date.now();

  const candidates = [...db.apiKeys]
    .filter((k) => {
      if (!k.enabled || k.status === 'DISABLED') return false;
      if (k.cooldownUntil && new Date(k.cooldownUntil).getTime() > nowMs) return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority);

  if (candidates.length === 0) {
    throw new Error('No healthy AI gateway keys available.');
  }

  let fallbackAttempts = 0;
  const failoverTrail: FailoverLogEntry[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const current = candidates[i];
    const start = Date.now();
    const shouldSimulate = Boolean(options?.simulatePrimaryFailure && i === 0);
    const result = await callSingleProvider(current, messages, shouldSimulate);
    const latencyMs = Date.now() - start;

    if (result.ok) {
      updateLocalDb((draft) => {
        const target = draft.apiKeys.find((k) => k.id === current.id);
        if (target) {
          target.totalRequests += 1;
          target.status = 'HEALTHY';
          target.cooldownUntil = null;
        }
      });
      return {
        reply: result.reply || '',
        activeProvider: `${current.provider}:${current.label}`,
        activeModel: current.defaultModel,
        fallbackAttempts,
        failoverTrail,
      };
    }

    fallbackAttempts += 1;
    const nextCandidate = candidates[i + 1];
    const isRateLimit = result.status === 429;
    const isExhausted = result.status === 401 || result.status === 402 || result.status === 403;

    const logEntry: FailoverLogEntry = {
      id: `fo-${Date.now()}-${i}`,
      fromProvider: `${current.provider} (${current.label})`,
      toProvider: nextCandidate ? `${nextCandidate.provider} (${nextCandidate.label})` : 'NONE',
      httpStatus: result.status,
      latencyMs,
      reason: result.error || `HTTP ${result.status}`,
      createdAt: new Date().toISOString(),
    };
    failoverTrail.push(logEntry);

    updateLocalDb((draft) => {
      const target = draft.apiKeys.find((k) => k.id === current.id);
      if (target) {
        target.totalRequests += 1;
        target.failedRequests += 1;
        if (isRateLimit) {
          target.status = 'RATE_LIMITED';
          target.cooldownUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        } else if (isExhausted) {
          target.status = 'EXHAUSTED';
        }
      }
      draft.failoverLogs = [logEntry, ...draft.failoverLogs].slice(0, 50);
    });
  }

  throw new Error('All configured AI gateway providers failed.');
}
