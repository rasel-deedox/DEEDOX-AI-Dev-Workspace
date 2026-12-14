export interface VaultProviderEntry {
  apiKey: string;
  model: string;
  baseUrl?: string;
  updatedAt?: string;
}

export interface VaultDataShape {
  activeProvider: string;
  providers: Record<string, VaultProviderEntry>;
}

export interface UnifiedAIMessage {
  role: string;
  content: string;
}

export interface UnifiedAIResult {
  content: string;
  providerUsed: string;
  modelUsed: string;
}

async function callSingleProvider(
  provider: string,
  entry: VaultProviderEntry,
  messages: UnifiedAIMessage[],
  temperature: number,
  maxTokens: number
): Promise<string | null> {
  const key = (entry.apiKey || '').trim();
  const model = (entry.model || '').trim();
  const baseUrl = (entry.baseUrl || '').trim();

  if (provider === 'ollama') {
    const target = (baseUrl || 'http://localhost:11434').replace(/\/+$/, '');
    const res = await fetch(`${target}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'llama3.2',
        messages,
        stream: false,
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.message?.content || data?.response || null;
  }

  if (!key) return null;

  if (provider === 'gemini') {
    const targetModel = model || 'gemini-2.0-flash';
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const chatParts = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemMsg ? { parts: [{ text: systemMsg }] } : undefined,
          contents: chatParts,
          generationConfig: { temperature, maxOutputTokens: maxTokens },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  }

  if (provider === 'anthropic') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const nonSystem = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model || 'claude-3-5-sonnet-latest',
        system: systemMsg,
        messages: nonSystem,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.content?.[0]?.text || null;
  }

  const endpointMap: Record<string, string> = {
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    deepseek: 'https://api.deepseek.com/chat/completions',
  };
  const endpoint =
    provider === 'custom' && baseUrl
      ? `${baseUrl.replace(/\/+$/, '')}/chat/completions`
      : endpointMap[provider];
  if (!endpoint) return null;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://deedox.site';
    headers['X-Title'] = 'DEEDOX AI Dev Workspace';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || (provider === 'openrouter' ? 'openrouter/free' : 'gpt-4o-mini'),
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return (
    data?.choices?.[0]?.message?.content ||
    data?.choices?.[0]?.message?.reasoning ||
    data?.choices?.[0]?.text ||
    null
  );
}

export async function callUnifiedAIWithFailover(params: {
  vault: VaultDataShape;
  legacyOpenRouterKey?: string;
  legacyOpenRouterModel?: string;
  messages: UnifiedAIMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<UnifiedAIResult | null> {
  const temp = params.temperature ?? 0.3;
  const maxTokens = params.maxTokens ?? 1500;
  const candidates: Array<{ provider: string; entry: VaultProviderEntry }> = [];

  const active = params.vault.activeProvider || 'openrouter';
  if (params.vault.providers[active]) {
    candidates.push({ provider: active, entry: params.vault.providers[active] });
  }

  for (const [prov, entry] of Object.entries(params.vault.providers)) {
    if (prov !== active && (entry.apiKey || prov === 'ollama')) {
      candidates.push({ provider: prov, entry });
    }
  }

  if (params.legacyOpenRouterKey && !params.vault.providers.openrouter?.apiKey) {
    candidates.push({
      provider: 'openrouter',
      entry: {
        apiKey: params.legacyOpenRouterKey,
        model: params.legacyOpenRouterModel || 'openrouter/free',
      },
    });
  }

  // Try configured cloud/vault providers first with automatic failover
  for (const cand of candidates) {
    try {
      const content = await callSingleProvider(cand.provider, cand.entry, params.messages, temp, maxTokens);
      if (content) {
        return {
          content,
          providerUsed: cand.provider,
          modelUsed: cand.entry.model || cand.provider,
        };
      }
    } catch {
      // Fail over to next provider
    }
  }

  // Try DEEDOX Control Plane AI Fallback Gateway (Cloudflare primary, Vercel backup)
  const gatewayUrls = [
    'https://deedox-control-plane.deedox-lab.workers.dev/api/v1/ai/chat',
    'https://deedox-control-plane.vercel.app/api/v1/ai/chat',
  ];
  for (const gwUrl of gatewayUrls) {
    try {
      const gwRes = await fetch(gwUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: params.messages,
          temperature: temp,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(25000),
      });
      if (gwRes.ok) {
        const gwData = await gwRes.json();
        const gwContent =
          gwData?.choices?.[0]?.message?.content ||
          gwData?.reply ||
          gwData?.content;
        if (gwContent) {
          return {
            content: String(gwContent),
            providerUsed: gwData?.provider || 'deedox-control-plane',
            modelUsed: gwData?.model || 'openrouter/free',
          };
        }
      }
    } catch {
      // Try next gateway
    }
  }

  // Final local offline fallback: Local Ollama auto-detect
  if (!candidates.some((c) => c.provider === 'ollama')) {
    try {
      const tagRes = await fetch('http://localhost:11434/api/tags', {
        signal: AbortSignal.timeout(1200),
      });
      if (tagRes.ok) {
        const tagData = await tagRes.json();
        const firstModel = tagData?.models?.[0]?.name || 'llama3.2';
        const content = await callSingleProvider(
          'ollama',
          { apiKey: '', model: firstModel, baseUrl: 'http://localhost:11434' },
          params.messages,
          temp,
          maxTokens
        );
        if (content) {
          return { content, providerUsed: 'ollama-local', modelUsed: firstModel };
        }
      }
    } catch {
      // Ollama not running
    }
  }

  return null;
}
