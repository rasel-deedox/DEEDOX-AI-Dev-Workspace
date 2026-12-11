import React, { useEffect, useState } from 'react';
import { Key, ShieldCheck, CheckCircle2, AlertCircle, Trash2, Loader2 } from 'lucide-react';

interface ByokVaultSectionProps {
  currentTheme?: string;
}

interface ProviderConfigMeta {
  id: string;
  label: string;
  placeholder: string;
  defaultModel: string;
  models: string[];
  needsBaseUrl?: boolean;
}

const PROVIDERS: ProviderConfigMeta[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    defaultModel: 'openrouter/free',
    models: ['openrouter/free', 'anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini', 'deepseek/deepseek-chat'],
  },
  {
    id: 'openai',
    label: 'OpenAI',
    placeholder: 'sk-...',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    placeholder: 'sk-ant-...',
    defaultModel: 'claude-3-5-sonnet-latest',
    models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    placeholder: 'AIza...',
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-1.5-pro'],
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    placeholder: 'sk-...',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  {
    id: 'groq',
    label: 'Groq',
    placeholder: 'gsk_...',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768'],
  },
  {
    id: 'ollama',
    label: 'Local Ollama / Custom URL',
    placeholder: 'Optional API key',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5-coder:7b', 'deepseek-r1:8b'],
    needsBaseUrl: true,
  },
];

export const ByokVaultSection: React.FC<ByokVaultSectionProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const isLight = currentTheme === 'soft-light';

  const [selectedProvider, setSelectedProvider] = useState<string>('openrouter');
  const [activeProvider, setActiveProvider] = useState<string>('openrouter');
  const [encryptionActive, setEncryptionActive] = useState<boolean>(true);
  const [savedProviders, setSavedProviders] = useState<
    Record<string, { hasKey: boolean; maskedKey: string; model: string; baseUrl?: string }>
  >({});

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelInput, setModelInput] = useState('openrouter/free');
  const [baseUrlInput, setBaseUrlInput] = useState('http://localhost:11434');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadVault = async () => {
    try {
      const data = await window.electronAPI?.vaultGetProviders?.();
      if (data) {
        setActiveProvider(data.activeProvider || 'openrouter');
        setEncryptionActive(Boolean(data.encryptionActive));
        setSavedProviders(data.providers || {});
        const cur = data.providers?.[selectedProvider];
        if (cur) {
          setApiKeyInput(cur.maskedKey || '');
          setModelInput(cur.model || PROVIDERS.find((p) => p.id === selectedProvider)?.defaultModel || '');
          if (cur.baseUrl) setBaseUrlInput(cur.baseUrl);
        }
      }
    } catch {
      // Ignore vault read error in browser-only dev
    }
  };

  useEffect(() => {
    loadVault();
  }, []);

  const handleSelectProvider = (id: string) => {
    setSelectedProvider(id);
    setStatusMsg(null);
    const meta = PROVIDERS.find((p) => p.id === id);
    const saved = savedProviders[id];
    setApiKeyInput(saved?.maskedKey || '');
    setModelInput(saved?.model || meta?.defaultModel || '');
    setBaseUrlInput(saved?.baseUrl || 'http://localhost:11434');
  };

  const handleTestAndSave = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const payload = {
        provider: selectedProvider,
        apiKey: apiKeyInput,
        model: modelInput,
        baseUrl: selectedProvider === 'ollama' ? baseUrlInput : undefined,
        setActive: true,
      };
      const testRes = await window.electronAPI?.vaultTestProvider?.(payload);
      if (testRes && !testRes.success) {
        setStatusMsg({ ok: false, text: testRes.message });
        setTesting(false);
        return;
      }
      await window.electronAPI?.vaultSaveProvider?.(payload);
      await loadVault();
      setStatusMsg({
        ok: true,
        text: testRes?.message || `${selectedProvider.toUpperCase()} saved & encrypted locally`,
      });
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Failed to save provider' });
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async () => {
    await window.electronAPI?.vaultDeleteProvider?.(selectedProvider);
    setApiKeyInput('');
    setStatusMsg({ ok: true, text: 'Provider key removed from local vault' });
    await loadVault();
  };

  const currentMeta = PROVIDERS.find((p) => p.id === selectedProvider) || PROVIDERS[0];

  return (
    <div className={`pt-3 border-t space-y-3 ${isLight ? 'border-zinc-200' : 'border-white/[0.06]'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Key className="w-3.5 h-3.5 text-[#F5A623]" />
          <span className={`text-xs font-semibold ${isLight ? 'text-zinc-900' : 'text-white'}`}>
            API Keys &amp; Model Providers (BYOK Vault)
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border ${
            isLight
              ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
              : 'bg-white/[0.05] border-white/[0.08] text-[#A0A0A5]'
          }`}
        >
          <ShieldCheck className="w-3 h-3 text-[#F5A623]" />
          <span>{encryptionActive ? 'safeStorage Encrypted' : 'Local Vault'}</span>
        </span>
      </div>

      {/* Provider Pills */}
      <div className="flex flex-wrap gap-1.5">
        {PROVIDERS.map((p) => {
          const isSelected = selectedProvider === p.id;
          const isActive = activeProvider === p.id && savedProviders[p.id]?.hasKey;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectProvider(p.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all flex items-center gap-1.5 ${
                isSelected
                  ? isLight
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-white text-zinc-950 border-white font-semibold'
                  : isLight
                  ? 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                  : 'bg-[#0E0E11] border-white/[0.08] text-[#A0A0A5] hover:text-white'
              }`}
            >
              <span>{p.label}</span>
              {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]" />}
            </button>
          );
        })}
      </div>

      {/* Inputs */}
      <div
        className={`p-3 rounded-xl border space-y-2.5 ${
          isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0E0E11] border-white/[0.07]'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-[#8A8F98] block mb-1">
              {currentMeta.label} API Key
            </label>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={currentMeta.placeholder}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none ${
                isLight ? 'bg-white border-zinc-300 text-zinc-900' : 'bg-[#141416] border-white/10 text-white'
              }`}
            />
          </div>
          <div>
            <label className="text-[10px] text-[#8A8F98] block mb-1">Active Model</label>
            <select
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                isLight ? 'bg-white border-zinc-300 text-zinc-900' : 'bg-[#141416] border-white/10 text-white'
              }`}
            >
              {currentMeta.models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {currentMeta.needsBaseUrl && (
          <div>
            <label className="text-[10px] text-[#8A8F98] block mb-1">
              Ollama / Custom OpenAI-Compatible Base URL
            </label>
            <input
              type="text"
              value={baseUrlInput}
              onChange={(e) => setBaseUrlInput(e.target.value)}
              placeholder="http://localhost:11434"
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none ${
                isLight ? 'bg-white border-zinc-300 text-zinc-900' : 'bg-[#141416] border-white/10 text-white'
              }`}
            />
          </div>
        )}

        {statusMsg && (
          <div
            className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border ${
              statusMsg.ok
                ? 'bg-[#F5A623]/10 border-[#F5A623]/30 text-[#F5A623]'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            {statusMsg.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={handleDelete}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-all ${
              isLight ? 'border-zinc-200 text-zinc-600 hover:bg-zinc-100' : 'border-white/[0.08] text-[#8A8F98] hover:text-white'
            }`}
          >
            <Trash2 className="w-3 h-3" />
            <span>Remove</span>
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={handleTestAndSave}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all ${
              isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:bg-zinc-200'
            }`}
          >
            {testing && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>{testing ? 'Verifying...' : 'Test & Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
