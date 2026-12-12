'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { ApiKeyEntry, FailoverLogEntry, AiProviderId } from '@/lib/types';
import { syncGlobalFlagsToFirestore } from '@/lib/firebaseClient';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Zap,
  RefreshCw,
  Power,
  Cloud,
  FlaskConical,
  Terminal,
  Sparkles,
} from 'lucide-react';

const DEFAULT_FREE_MODELS = [
  'openrouter/free',
  'openrouter/auto',
  'deepseek/deepseek-r1:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'qwen/qwen3-235b-a22b:free',
  'google/gemma-3-27b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'mistralai/mistral-small-3.1-24b-instruct:free',
];

const PROVIDER_DEFAULTS: Record<AiProviderId, string> = {
  openrouter: 'openrouter/free',
  groq: 'llama-3.3-70b-versatile',
  gemini: 'gemini-2.0-flash',
  deepseek: 'deepseek-chat',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
  custom: 'llama3.2',
};

interface CfKeyItem {
  id: string;
  provider: AiProviderId;
  label: string;
  apiKey: string;
  model: string;
  priority: number;
  enabled: boolean;
  status: 'HEALTHY' | 'COOLDOWN' | 'DISABLED';
  totalRequests: number;
  failedRequests: number;
}

interface CfFailoverLog {
  id: string;
  fromKeyLabel: string;
  toKeyLabel: string;
  status: number;
  reason: string;
  timestamp: string;
}

export default function ApiGatewayPage() {
  const { showToast } = useToast();
  const [apiKeys, setApiKeys] = useState<ApiKeyEntry[]>([]);
  const [failoverLogs, setFailoverLogs] = useState<FailoverLogEntry[]>([]);

  // Cloudflare Edge KV State
  const [cfConfigured, setCfConfigured] = useState(false);
  const [cfKeys, setCfKeys] = useState<CfKeyItem[]>([]);
  const [cfLogs, setCfLogs] = useState<CfFailoverLog[]>([]);
  const [cfTestingId, setCfTestingId] = useState<string | null>(null);

  const [provider, setProvider] = useState<AiProviderId>('openrouter');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState(PROVIDER_DEFAULTS.openrouter);
  const [priority, setPriority] = useState(1);
  const [freeModels, setFreeModels] = useState<string[]>(DEFAULT_FREE_MODELS);
  const [loadingFreeModels, setLoadingFreeModels] = useState(false);
  const [testPrompt, setTestPrompt] = useState('Reply with: DEEDOX Software AI Online');
  const [testRunning, setTestRunning] = useState(false);
  const [testOutput, setTestOutput] = useState<{
    ok: boolean;
    reply?: string;
    provider?: string;
    model?: string;
    hops?: number;
    latencyMs: number;
    error?: string;
  } | null>(null);

  const loadLiveFreeModels = useCallback(async () => {
    setLoadingFreeModels(true);
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (res.ok) {
        const json = await res.json();
        const ids: string[] = Array.isArray(json?.data)
          ? json.data
              .map((m: any) => String(m?.id || ''))
              .filter((id: string) => id.endsWith(':free') || id === 'openrouter/free' || id === 'openrouter/auto')
          : [];
        const merged = Array.from(new Set(['openrouter/free', 'openrouter/auto', ...ids, ...DEFAULT_FREE_MODELS]));
        setFreeModels(merged);
        showToast(`Loaded ${merged.length} live Free Models from OpenRouter`);
      }
    } catch {
      showToast('Using cached free models list', 'error');
    } finally {
      setLoadingFreeModels(false);
    }
  }, [showToast]);

  const handleUpdateCfModel = async (id: string, nextModel: string) => {
    const res = await fetch('/api/admin/cloudflare-gateway', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'keys', action: 'update_model', id, model: nextModel }),
    });
    await syncGlobalFlagsToFirestore({ defaultAiModel: nextModel } as any);
    if (res.ok) {
      await loadData();
      showToast(`Model updated to ${nextModel} & synced to software`);
    } else {
      showToast('Failed to update edge model', 'error');
    }
  };

  const handleRunLiveSoftwareTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPrompt.trim()) return;
    setTestRunning(true);
    setTestOutput(null);
    const start = Date.now();
    try {
      const res = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: testPrompt.trim() }],
        }),
      });
      const data = await res.json();
      const latencyMs = Date.now() - start;
      if (res.ok) {
        setTestOutput({
          ok: true,
          reply: data.reply,
          provider: data.provider,
          model: data.model,
          hops: data.fallbackAttempts ?? 0,
          latencyMs,
        });
      } else {
        setTestOutput({
          ok: false,
          error: data.error || `HTTP ${res.status}`,
          latencyMs,
        });
      }
    } catch (err: any) {
      setTestOutput({
        ok: false,
        error: err?.message || 'Network error',
        latencyMs: Date.now() - start,
      });
    } finally {
      setTestRunning(false);
    }
  };

  const loadData = useCallback(async () => {
    const [localRes, cfRes] = await Promise.all([
      fetch('/api/admin/api-keys', { cache: 'no-store' }),
      fetch('/api/admin/cloudflare-gateway', { cache: 'no-store' }),
    ]);
    if (localRes.ok) {
      const data = await localRes.json();
      setApiKeys(data.apiKeys || []);
      setFailoverLogs(data.failoverLogs || []);
      setPriority((data.apiKeys?.length || 0) + 1);
    }
    if (cfRes.ok) {
      const cf = await cfRes.json();
      setCfConfigured(Boolean(cf.configured));
      setCfKeys(cf.keys || []);
      setCfLogs(cf.failoverLogs || []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;

    // Save to local gateway AND Cloudflare Workers KV if configured
    const [res, cfRes] = await Promise.all([
      fetch('/api/admin/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, label: label || provider, apiKey, baseUrl, defaultModel, priority }),
      }),
      cfConfigured
        ? fetch('/api/admin/cloudflare-gateway', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              op: 'keys',
              action: 'add',
              provider,
              label: label || `${provider}-${cfKeys.length + 1}`,
              apiKey,
              model: defaultModel,
              baseUrl,
              priority: cfKeys.length + 1,
            }),
          })
        : Promise.resolve(null),
    ]);

    if (res.ok || cfRes?.ok) {
      setLabel('');
      setApiKey('');
      setBaseUrl('');
      await loadData();
      showToast('Saved & Synced to Edge KV');
    }
  };

  const handleAction = async (action: string, id = '') => {
    const res = await fetch('/api/admin/api-keys', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id }),
    });
    const data = await res.json();
    if (res.ok) {
      await loadData();
      showToast(data.message || 'Saved & Synced');
    }
  };

  const handleCfAction = async (op: string, payload: Record<string, any>) => {
    if (op === 'test' && payload.id) setCfTestingId(payload.id);
    try {
      const res = await fetch('/api/admin/cloudflare-gateway', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, ...payload }),
      });
      const data = await res.json();
      await loadData();
      if (op === 'simulate') {
        showToast(
          data.success
            ? `Failover OK -> ${data.activeKeyLabel} (${data.failoverHops} hop)`
            : data.error || 'Failover test completed',
          data.success ? 'success' : 'error'
        );
      } else if (op === 'test') {
        showToast(data.message || (data.success ? 'Key Healthy' : 'Key Failed'), data.success ? 'success' : 'error');
      } else {
        showToast('Cloudflare KV Updated');
      }
    } finally {
      setCfTestingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/api-keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      await loadData();
      showToast('Key removed');
    }
  };

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Cloudflare AI Gateway &amp; Multi-Provider Pool</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Priority-ranked 5+ API pool in Cloudflare Workers KV with automatic sequential failover
            </p>
          </div>
          <div className="flex items-center gap-2">
            {cfConfigured && (
              <button
                type="button"
                onClick={() => handleCfAction('simulate', {})}
                className="px-3.5 py-2 rounded-xl border border-[#70E000]/40 bg-[#70E000]/10 text-[#70E000] text-xs font-semibold hover:bg-[#70E000]/20 transition-all flex items-center gap-2"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Simulate Edge Failover</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleAction('simulate_failure')}
              className="px-3.5 py-2 rounded-xl border border-[#6B3CFF]/40 bg-[#6B3CFF]/15 text-[#EDEDED] text-xs font-semibold hover:bg-[#6B3CFF]/25 transition-all flex items-center gap-2"
            >
              <Zap className="w-3.5 h-3.5 text-[#70E000]" />
              <span>Simulate Local Failover</span>
            </button>
          </div>
        </div>

        {/* Add API Key Form */}
        <form
          onSubmit={handleAddKey}
          className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
              Add Provider Key to Priority Pool {cfConfigured ? '(Syncs to Cloudflare KV)' : ''}
            </div>
            <StatusBadge status={cfConfigured ? 'LIVE' : 'DISABLED'} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={provider}
              onChange={(e) => {
                const next = e.target.value as AiProviderId;
                setProvider(next);
                setDefaultModel(PROVIDER_DEFAULTS[next]);
              }}
              className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
            >
              <option value="openrouter">OpenRouter</option>
              <option value="groq">Groq</option>
              <option value="gemini">Google Gemini</option>
              <option value="deepseek">DeepSeek</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="custom">Custom URL</option>
            </select>

            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (e.g. Primary Key)"
              className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
            />

            <input
              type="password"
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="API Key (sk-... / AIza...)"
              className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
            />

            <input
              type="text"
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              placeholder="Default Model"
              className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
            />

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Key (#{priority})</span>
            </button>
          </div>

          {provider === 'custom' && (
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="Custom OpenAI-Compatible Base URL (e.g. http://localhost:11434/v1)"
              className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
            />
          )}
        </form>

        {/* Cloudflare Workers KV Pool Table */}
        {cfConfigured && (
          <div className="rounded-2xl border border-[#70E000]/25 bg-[#0A0A0F] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#70E000]" />
                <span className="text-xs font-bold text-white">Cloudflare Workers KV Edge Pool (DEEDOX_KV)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingFreeModels}
                  onClick={() => void loadLiveFreeModels()}
                  className="px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#030305] text-[10px] font-mono text-[#EDEDED] hover:border-[#70E000]/40 inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-[#70E000]" />
                  <span>{loadingFreeModels ? 'Fetching...' : `Sync All Free Models (${freeModels.length})`}</span>
                </button>
                <span className="text-[11px] font-mono text-[#70E000]">{cfKeys.length} edge keys</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.06] text-[10px] font-mono uppercase text-[#8A8F98]">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Provider</th>
                    <th className="px-4 py-3">Masked Key</th>
                    <th className="px-4 py-3">Model</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Hits</th>
                    <th className="px-4 py-3 text-right">Edge Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {cfKeys.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-[#8A8F98]">
                        No keys in Cloudflare KV yet. Add 5+ API keys using the form above.
                      </td>
                    </tr>
                  ) : (
                    cfKeys.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3 font-mono font-bold text-[#70E000]">#{idx + 1}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white uppercase">{item.provider}</div>
                          <div className="text-[10px] text-[#8A8F98]">{item.label}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#8A8F98]">{item.apiKey}</td>
                        <td className="px-4 py-3">
                          {item.provider === 'openrouter' ? (
                            <select
                              value={freeModels.includes(item.model) ? item.model : item.model}
                              onChange={(e) => void handleUpdateCfModel(item.id, e.target.value)}
                              className="max-w-[220px] px-2 py-1 rounded-lg bg-[#030305] border border-white/[0.10] text-[11px] font-mono text-[#EDEDED] outline-none focus:border-[#70E000]/50"
                            >
                              {!freeModels.includes(item.model) && (
                                <option value={item.model}>{item.model}</option>
                              )}
                              {freeModels.map((m) => (
                                <option key={m} value={m}>
                                  {m === 'openrouter/free' ? 'openrouter/free (All Free Auto)' : m}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="font-mono text-[#EDEDED]">{item.model}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-3 font-mono text-[#8A8F98]">
                          {item.totalRequests} ({item.failedRequests} err)
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={cfTestingId === item.id}
                              onClick={() => handleCfAction('test', { id: item.id })}
                              className="px-2 py-1 rounded-lg border border-white/[0.08] text-[10px] font-mono text-[#EDEDED] hover:border-[#70E000]/40 inline-flex items-center gap-1"
                            >
                              <FlaskConical className="w-3 h-3 text-[#70E000]" />
                              <span>{cfTestingId === item.id ? 'Testing...' : 'Test Key'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCfAction('keys', { action: 'move_up', id: item.id })}
                              className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCfAction('keys', { action: 'move_down', id: item.id })}
                              className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCfAction('keys', { action: 'toggle', id: item.id })}
                              className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                            >
                              <Power className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCfAction('keys', { action: 'delete', id: item.id })}
                              className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Local Fallback Priority Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
            <span className="text-xs font-bold text-white">Control Plane Local Routing Pool</span>
            <span className="text-[11px] font-mono text-[#8A8F98]">{apiKeys.length} keys configured</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[10px] font-mono uppercase text-[#8A8F98]">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Masked Key</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Requests</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {apiKeys.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[#8A8F98]">
                      No local keys added yet.
                    </td>
                  </tr>
                ) : (
                  apiKeys.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono font-bold text-white">#{idx + 1}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white uppercase">{item.provider}</div>
                        <div className="text-[10px] text-[#8A8F98]">{item.label}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#8A8F98]">{item.apiKey}</td>
                      <td className="px-4 py-3 font-mono text-[#EDEDED]">{item.defaultModel}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-[#8A8F98]">
                        {item.totalRequests} ({item.failedRequests} err)
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleAction('move_up', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('move_down', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('reset_health', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-[#70E000]"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('toggle', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                          >
                            <Power className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Software AI Test Console */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#70E000]" />
              <span className="text-xs font-bold text-white">Live Software AI Test Console (/api/v1/ai/chat)</span>
            </div>
            <span className="text-[10px] font-mono text-[#8A8F98]">End-to-End Desktop &amp; Website Verification</span>
          </div>
          <form onSubmit={handleRunLiveSoftwareTest} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Enter test prompt to verify live AI + failover..."
              className="flex-1 min-w-[240px] px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
            />
            <button
              type="submit"
              disabled={testRunning}
              className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 disabled:opacity-50"
            >
              {testRunning ? 'Testing Live AI...' : 'Run Live Test'}
            </button>
          </form>
          {testOutput && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-mono space-y-1.5 ${
                testOutput.ok
                  ? 'bg-[#030305] border-[#70E000]/30 text-[#EDEDED]'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
              }`}
            >
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className={testOutput.ok ? 'text-[#70E000] font-bold' : 'text-red-400 font-bold'}>
                  {testOutput.ok ? '200 OK' : 'FAILED'}
                </span>
                {testOutput.provider && <span>Key: {testOutput.provider}</span>}
                {testOutput.model && <span>Model: {testOutput.model}</span>}
                {typeof testOutput.hops === 'number' && <span>Failover Hops: {testOutput.hops}</span>}
                <span>Latency: {testOutput.latencyMs}ms</span>
              </div>
              <div className="text-xs text-white whitespace-pre-wrap">
                {testOutput.ok ? testOutput.reply : testOutput.error}
              </div>
            </div>
          )}
        </div>

        {/* Failover Logs (Edge + Local) */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Failover Event Logs</span>
            <span className="text-[10px] font-mono text-[#8A8F98]">Edge &amp; Local Trail</span>
          </div>
          {cfLogs.length === 0 && failoverLogs.length === 0 ? (
            <div className="text-xs text-[#8A8F98] py-4 text-center">
              Zero failover events recorded.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {cfLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-3.5 py-2.5 rounded-xl bg-[#030305] border border-[#70E000]/20 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                >
                  <div className="text-[#EDEDED]">
                    [EDGE] {log.fromKeyLabel} -&gt; <span className="text-[#70E000]">{log.toKeyLabel}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#8A8F98]">
                    <span>HTTP {log.status}</span>
                    <span>{log.reason}</span>
                  </div>
                </div>
              ))}
              {failoverLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-3.5 py-2.5 rounded-xl bg-[#030305] border border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                >
                  <div className="text-[#EDEDED]">
                    [LOCAL] {log.fromProvider} -&gt; <span className="text-[#70E000]">{log.toProvider}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#8A8F98]">
                    <span>HTTP {log.httpStatus}</span>
                    <span>{log.latencyMs}ms</span>
                    <span>{log.reason}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminGuard>
  );
}
