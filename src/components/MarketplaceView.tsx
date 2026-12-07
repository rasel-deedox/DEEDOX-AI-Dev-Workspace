import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, RefreshCw, Download, ExternalLink, X, Check,
  FileText, Cpu, Bot, Lock, Folder, Sparkles, Terminal
} from 'lucide-react';
import type { MarketplaceItem, MarketplaceSyncProgress, ProjectConfig, PersonalAIAgentConfig } from '../types';
import { useMonetization } from '../contexts/MonetizationContext';
import { DeedoxSponsorSlot } from './DeedoxSponsorSlot';

interface MarketplaceViewProps {
  projects: ProjectConfig[];
  currentTheme?: string;
  onRegisterAgent?: (agent: PersonalAIAgentConfig) => void;
}

const WEB_FALLBACK_ITEMS: MarketplaceItem[] = [
  {
    id: 'aitmpl-skill-react-19-architect',
    slug: 'react-19-architect',
    title: 'React 19 & Vite Performance Architect',
    type: 'skill',
    category: 'Frontend Engineering',
    description: 'Enforces React 19 concurrent rendering patterns, zero-re-render state selectors, and strict TypeScript composition.',
    rawContent: '# React 19 & Vite Performance Architect\n\n- Prefer fine-grained context splitting.\n- Isolate side effects in custom hooks.',
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/react-19-architect',
    tags: ['react', 'vite', 'typescript'],
    syncedAt: new Date().toISOString(),
    tier: 'free',
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-filesystem',
    slug: 'filesystem-mcp-server',
    title: 'Filesystem Sandboxed MCP Server',
    type: 'mcp',
    category: 'Core Infrastructure',
    description: 'Standard Model Context Protocol server for safe workspace-scoped file reads and writes.',
    rawContent: '# Filesystem Sandboxed MCP\nProvides read_file, write_file, and list_directory tools.',
    configJson: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '${WORKSPACE_ROOT}'] },
    sourceUrl: 'https://www.aitmpl.com/mcps/filesystem-mcp-server',
    tags: ['mcp', 'filesystem', 'anthropic'],
    syncedAt: new Date().toISOString(),
    tier: 'free',
    envVars: [],
  },
  {
    id: 'aitmpl-agent-security-auditor',
    slug: 'owasp-security-auditor',
    title: 'OWASP Zero-Trust Security Auditor',
    type: 'agent',
    category: 'Security Specialists',
    description: 'Specialist agent that scans diffs for XSS, SQLi, SSRF, and exposed .env secrets.',
    rawContent: '# OWASP Zero-Trust Security Auditor\nReviews every code change against OWASP Top 10.',
    configJson: { role: 'OWASP Security Auditor', miniatureColor: '#ef4444' },
    sourceUrl: 'https://www.aitmpl.com/agents/owasp-security-auditor',
    tags: ['agent', 'security', 'owasp'],
    syncedAt: new Date().toISOString(),
    tier: 'free',
    envVars: [],
  },
];

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  projects,
  currentTheme = 'nova-dark',
  onRegisterAgent,
}) => {
  const { isMonetizationEnabled, isProUnlocked, openBillingModal } = useMonetization();
  const isLight = currentTheme === 'soft-light';

  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<MarketplaceSyncProgress | null>(null);

  const [activeFilter, setActiveFilter] = useState<'all' | 'skill' | 'mcp' | 'agent'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => projects[0]?.id || '');
  const [previewItem, setPreviewItem] = useState<MarketplaceItem | null>(null);
  const [installedIds, setInstalledIds] = useState<Record<string, string[]>>({});
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (window.electronAPI?.marketplaceGetCatalog) {
        try {
          const res = await window.electronAPI.marketplaceGetCatalog();
          if (mounted && res?.items) {
            setItems(res.items);
            setSyncedAt(res.syncedAt);
            return;
          }
        } catch {
          // Fall back to web seed
        }
      }
      if (mounted) {
        setItems(WEB_FALLBACK_ITEMS);
      }
    };
    load();

    const unsub = window.electronAPI?.onMarketplaceProgress?.((prog) => {
      if (mounted) setSyncProgress(prog);
    });

    return () => {
      mounted = false;
      if (unsub) unsub();
    };
  }, []);

  const handleSyncLive = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncProgress({ stage: 'Starting crawl of aitmpl.com...', fetchedCount: items.length });
    try {
      if (window.electronAPI?.marketplaceSync) {
        const res = await window.electronAPI.marketplaceSync();
        setItems(res.items);
        setSyncedAt(res.syncedAt);
        setInstallFeedback(`Synced ${res.items.length} items (${res.liveCount} live from aitmpl.com).`);
      } else {
        setInstallFeedback('Live filesystem crawler runs inside the DEEDOX Desktop Electron app.');
      }
    } catch {
      setInstallFeedback('Sync failed. Showing cached local catalog.');
    } finally {
      setIsSyncing(false);
      setTimeout(() => setInstallFeedback(null), 4000);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFilter !== 'all' && item.type !== activeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, activeFilter, searchQuery]);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  const handleInstall = async (item: MarketplaceItem) => {
    const isLocked = isMonetizationEnabled && !isProUnlocked && item.tier === 'pro';
    if (isLocked) {
      openBillingModal(`Unlock "${item.title}" and the full 424+ Marketplace catalog with Pro Builder`);
      return;
    }

    if (item.type === 'agent' && onRegisterAgent) {
      const cfg = item.configJson || {};
      onRegisterAgent({
        id: `aitmpl-${item.slug}`,
        name: item.title,
        role: String(cfg.role || item.category),
        miniatureShape: cfg.miniatureShape || 'octahedron-diamond',
        miniatureColor: String(cfg.miniatureColor || '#70E000'),
        systemPrompt: String(cfg.systemPrompt || item.rawContent || item.description),
        temperature: 0.4,
        selectedModel: 'openrouter/free',
        permissions: {
          masterAccess: true,
          readProjects: true,
          readTerminalLogs: true,
          executeCommands: false,
          readMiniApps: true,
          readNews: true,
        },
      });
    }

    if (window.electronAPI?.marketplaceInstallItem && activeProject?.path) {
      const res = await window.electronAPI.marketplaceInstallItem({
        item,
        projectPath: activeProject.path,
      });
      if (res.success) {
        if (res.registeredAgent && onRegisterAgent) {
          onRegisterAgent(res.registeredAgent);
        }
        setInstalledIds((prev) => ({
          ...prev,
          [item.id]: res.installedPaths || ['Installed'],
        }));
        setInstallFeedback(`Installed ${item.title} into ${activeProject.name}`);
      } else {
        setInstallFeedback(res.error || 'Installation failed.');
      }
    } else {
      setInstalledIds((prev) => ({
        ...prev,
        [item.id]: ['Registered in session'],
      }));
      setInstallFeedback(`Activated ${item.title} in workspace.`);
    }

    setTimeout(() => setInstallFeedback(null), 4000);
  };

  const getTypeIcon = (type: MarketplaceItem['type']) => {
    if (type === 'mcp') return <Cpu className="w-3.5 h-3.5 text-[#6B3CFF]" />;
    if (type === 'agent') return <Bot className="w-3.5 h-3.5 text-[#70E000]" />;
    return <FileText className="w-3.5 h-3.5 text-sky-400" />;
  };

  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden ${isLight ? 'bg-[#f8f8fa] text-zinc-900' : 'bg-[#080809] text-[#EDEDED]'}`}>
      {/* Header */}
      <div className={`px-6 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0 ${
        isLight ? 'border-black/[0.06] bg-white/80' : 'border-white/[0.06] bg-[#0B0B0E]/90'
      }`}>
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#70E000]" />
            <h1 className="text-base font-bold tracking-tight">aitmpl.com Live Marketplace</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30">
              {items.length} Items
            </span>
          </div>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-[#8A8F98]'}`}>
            Real-time Skills (.md), MCP Servers, and Specialist Agents synced locally for 1-click workspace installation.
            {syncedAt ? ` Last synced: ${new Date(syncedAt).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {projects.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5 text-[#8A8F98]" />
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className={`text-xs px-2.5 py-1.5 rounded-lg border outline-none ${
                  isLight
                    ? 'bg-white border-zinc-300 text-zinc-800'
                    : 'bg-[#141416] border-white/10 text-[#EDEDED]'
                }`}
                title="Target project for 1-click install"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    Target: {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleSyncLive}
            disabled={isSyncing}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#70E000] text-[#050505] hover:bg-[#A3E635] transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing aitmpl.com...' : 'Sync Live from aitmpl.com'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* Contextual Sponsor Banner (Rendered ONLY when Demo Ads ON & Free Tier) */}
        <DeedoxSponsorSlot variant="banner" currentTheme={currentTheme} />

        {/* Live Progress / Feedback */}
        {(syncProgress && isSyncing) && (
          <div className="px-4 py-2.5 rounded-xl border border-[#70E000]/30 bg-[#70E000]/10 text-xs flex items-center justify-between">
            <span className="font-medium text-[#A3E635]">{syncProgress.stage}</span>
            <span className="font-mono text-[#70E000]">{syncProgress.fetchedCount} indexed</span>
          </div>
        )}
        {installFeedback && (
          <div className="px-4 py-2.5 rounded-xl border border-[#6B3CFF]/40 bg-[#6B3CFF]/15 text-xs font-semibold text-[#c4b5fd] flex items-center gap-2">
            <Check className="w-4 h-4 text-[#70E000]" />
            <span>{installFeedback}</span>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'skill', label: 'Skills (.md)' },
                { id: 'mcp', label: 'MCP Tools' },
                { id: 'agent', label: 'Specialist Agents' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  activeFilter === tab.id
                    ? isLight
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-[#1C1C22] text-white border-white/20'
                    : isLight
                    ? 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
                    : 'bg-[#121215] text-[#8A8F98] border-white/[0.06] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search skills, MCPs, stacks..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-lg text-xs border outline-none ${
                isLight
                  ? 'bg-white border-zinc-300 text-zinc-900'
                  : 'bg-[#121215] border-white/[0.08] text-[#EDEDED] focus:border-white/25'
              }`}
            />
          </div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const isLocked = isMonetizationEnabled && !isProUnlocked && item.tier === 'pro';
            const isInstalled = Boolean(installedIds[item.id]);
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 flex flex-col justify-between transition-all ${
                  isLight
                    ? 'bg-white border-zinc-200 hover:border-zinc-300 shadow-sm'
                    : 'bg-[#121215] border-white/[0.07] hover:border-white/[0.18] hover:bg-[#16161B]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      {getTypeIcon(item.type)}
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#8A8F98]">
                        {item.type}
                      </span>
                    </div>
                    {isMonetizationEnabled && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                          item.tier === 'pro'
                            ? 'bg-[#6B3CFF]/20 text-[#c4b5fd] border border-[#6B3CFF]/40'
                            : 'bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30'
                        }`}
                      >
                        {item.tier}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold leading-snug mb-1.5">{item.title}</h3>
                  <p className={`text-xs leading-relaxed line-clamp-2 ${isLight ? 'text-zinc-600' : 'text-[#8A8F98]'}`}>
                    {item.description}
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap mt-3">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                          isLight ? 'bg-zinc-100 text-zinc-600' : 'bg-white/[0.05] text-[#A0A0A5]'
                        }`}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      isLight
                        ? 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        : 'border-white/10 text-[#A0A0A5] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInstall(item)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      isLocked
                        ? 'bg-[#6B3CFF] text-white hover:bg-[#7c52ff]'
                        : isInstalled
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-[#70E000] text-[#050505] hover:bg-[#A3E635]'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>PRO</span>
                      </>
                    ) : isInstalled ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Installed</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3 h-3" />
                        <span>Install</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview Drawer */}
      {previewItem && (
        <div className="fixed inset-0 z-[90] flex justify-end bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl h-full border-l p-6 flex flex-col justify-between overflow-y-auto ${
              isLight
                ? 'bg-white border-zinc-200 text-zinc-900'
                : 'bg-[#0d0d10] border-white/10 text-[#EDEDED]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {getTypeIcon(previewItem.type)}
                    <span className="text-[11px] font-mono uppercase text-[#8A8F98]">
                      {previewItem.category}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold">{previewItem.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#8A8F98] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className={`text-xs leading-relaxed mt-4 ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`}>
                {previewItem.description}
              </p>

              {previewItem.envVars && previewItem.envVars.length > 0 && (
                <div className="mt-4 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
                  <div className="text-[11px] font-bold text-amber-400 mb-1 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Required Environment Variables</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {previewItem.envVars.map((env) => (
                      <code key={env} className="px-2 py-0.5 rounded bg-black/30 text-[11px] font-mono text-amber-200">
                        {env}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <div className="text-[11px] font-mono uppercase text-[#8A8F98] mb-1.5">
                  Markdown Instructions / Source
                </div>
                <pre
                  className={`p-3.5 rounded-xl border text-[11.5px] font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-800' : 'bg-[#080809] border-white/[0.08] text-[#D1D5DB]'
                  }`}
                >
                  {previewItem.rawContent}
                </pre>
              </div>

              {previewItem.configJson && (
                <div className="mt-4">
                  <div className="text-[11px] font-mono uppercase text-[#8A8F98] mb-1.5">
                    JSON Configuration
                  </div>
                  <pre
                    className={`p-3.5 rounded-xl border text-[11.5px] font-mono overflow-x-auto leading-relaxed ${
                      isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-800' : 'bg-[#080809] border-white/[0.08] text-[#A3E635]'
                    }`}
                  >
                    {JSON.stringify(previewItem.configJson, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="pt-4 mt-6 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (window.electronAPI?.openExternal) {
                    window.electronAPI.openExternal(previewItem.sourceUrl);
                  } else {
                    window.open(previewItem.sourceUrl, '_blank', 'noopener,noreferrer');
                  }
                }}
                className="text-xs font-semibold text-[#8A8F98] hover:text-white inline-flex items-center gap-1"
              >
                <span>Source on aitmpl.com</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => handleInstall(previewItem)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#70E000] text-[#050505] hover:bg-[#A3E635] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>1-Click Install to Workspace</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
