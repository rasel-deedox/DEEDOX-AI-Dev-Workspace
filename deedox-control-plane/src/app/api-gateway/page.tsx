'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { ApiKeyEntry, FailoverLogEntry, AiProviderId } from '@/lib/types';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Zap,
  RefreshCw,
  Power,
} from 'lucide-react';

const PROVIDER_DEFAULTS: Record<AiProviderId, string> = {
  openrouter: 'deepseek/deepseek-r1',
  groq: 'llama-3.3-70b-versatile',
  gemini: 'gemini-2.0-flash',
  deepseek: 'deepseek-chat',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
  custom: 'llama3.2',
};

export default function ApiGatewayPage() {
  const { showToast } = useToast();
  const [apiKeys, setApiKeys] = useState<ApiKeyEntry[]>([]);
  const [failoverLogs, setFailoverLogs] = useState<FailoverLogEntry[]>([]);

  const [provider, setProvider] = useState<AiProviderId>('openrouter');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultModel, setDefaultModel] = useState(PROVIDER_DEFAULTS.openrouter);
  const [priority, setPriority] = useState(1);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/admin/api-keys', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setApiKeys(data.apiKeys || []);
      setFailoverLogs(data.failoverLogs || []);
      setPriority((data.apiKeys?.length || 0) + 1);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;
    const res = await fetch('/api/admin/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, label: label || provider, apiKey, baseUrl, defaultModel, priority }),
    });
    if (res.ok) {
      setLabel('');
      setApiKey('');
      setBaseUrl('');
      await loadData();
      showToast('Saved & Synced');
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
            <h1 className="text-xl font-bold text-white">Multi-Provider AI API Gateway</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Priority-ranked API pool with automatic sequential failover on 429, 401/402/403, or 5xx errors
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAction('simulate_failure')}
            className="px-3.5 py-2 rounded-xl border border-[#6B3CFF]/40 bg-[#6B3CFF]/15 text-[#EDEDED] text-xs font-semibold hover:bg-[#6B3CFF]/25 transition-all flex items-center gap-2"
          >
            <Zap className="w-3.5 h-3.5 text-[#70E000]" />
            <span>Simulate Primary Failure</span>
          </button>
        </div>

        {/* Add API Key Form */}
        <form
          onSubmit={handleAddKey}
          className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
            Add Provider Key to Priority Pool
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

        {/* Priority Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
            <span className="text-xs font-bold text-white">Priority Routing Table</span>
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
                      No API keys added yet. Add your first provider key above.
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
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('move_down', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('reset_health', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-[#70E000]"
                            title="Reset Health"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction('toggle', item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-white"
                            title="Enable / Disable"
                          >
                            <Power className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-red-400"
                            title="Delete"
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

        {/* Failover Logs */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Failover Event Logs</span>
            <span className="text-[10px] font-mono text-[#8A8F98]">Recent 50 events</span>
          </div>
          {failoverLogs.length === 0 ? (
            <div className="text-xs text-[#8A8F98] py-4 text-center">
              Zero failover events recorded. Click &quot;Simulate Primary Failure&quot; to test automatic routing.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {failoverLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-3.5 py-2.5 rounded-xl bg-[#030305] border border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
                >
                  <div className="text-[#EDEDED]">
                    {log.fromProvider} -&gt; <span className="text-[#70E000]">{log.toProvider}</span>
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
