import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, RefreshCw, Download, ExternalLink, X, Check,
  FileText, Cpu, Bot, Lock, Folder, FolderOpen, Terminal, BookOpen, Store
} from 'lucide-react';
import type {
  MarketplaceItem,
  MarketplaceSyncProgress,
  ProjectConfig,
  PersonalAIAgentConfig,
  InstalledMarketplaceRecord,
} from '../types';
import { useMonetization } from '../contexts/MonetizationContext';
import { DeedoxSponsorSlot } from './DeedoxSponsorSlot';

interface MarketplaceViewProps {
  projects: ProjectConfig[];
  currentTheme?: string;
  onRegisterAgent?: (agent: PersonalAIAgentConfig) => void;
}

export const INSTALLED_SKILLS_STORAGE_KEY = 'deedox_installed_marketplace_items';
export const CUSTOM_FOLDER_STORAGE_KEY = 'deedox_marketplace_custom_folder';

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

function getParentFolder(filePath: string): string {
  if (!filePath) return '';
  const lastSlash = Math.max(filePath.lastIndexOf('\\'), filePath.lastIndexOf('/'));
  return lastSlash > 0 ? filePath.slice(0, lastSlash) : filePath;
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  projects,
  currentTheme = 'nova-dark',
  onRegisterAgent,
}) => {
  const { isMonetizationEnabled, isProUnlocked, isBundleUnlocked, openCheckoutModal } = useMonetization();
  const isLight = currentTheme === 'soft-light';

  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<MarketplaceSyncProgress | null>(null);

  const [activeFilter, setActiveFilter] = useState<'all' | 'skill' | 'mcp' | 'agent'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Target selection: either a workspace project OR a custom folder path
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => projects[0]?.id || 'custom');
  const [customFolder, setCustomFolder] = useState<string>(() => {
    try {
      return localStorage.getItem(CUSTOM_FOLDER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [previewItem, setPreviewItem] = useState<MarketplaceItem | null>(null);
  const [installedRecords, setInstalledRecords] = useState<Record<string, InstalledMarketplaceRecord>>(() => {
    try {
      const raw = localStorage.getItem(INSTALLED_SKILLS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const map: Record<string, InstalledMarketplaceRecord> = {};
        parsed.forEach((rec: InstalledMarketplaceRecord) => {
          if (rec?.id) map[rec.id] = rec;
        });
        return map;
      }
      return parsed || {};
    } catch {
      return {};
    }
  });
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (selectedProjectId !== 'custom' && !projects.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(projects[0]?.id || 'custom');
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(INSTALLED_SKILLS_STORAGE_KEY, JSON.stringify(Object.values(installedRecords)));
    } catch {
      // Ignore storage errors
    }
  }, [installedRecords]);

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

  const activeProject = projects.find((p) => p.id === selectedProjectId);
  const targetFolderPath = selectedProjectId === 'custom'
    ? customFolder
    : activeProject?.path || customFolder;

  const handleBrowseCustomFolder = async () => {
    if (!window.electronAPI?.selectFolder) return;
    const folder = await window.electronAPI.selectFolder();
    if (folder) {
      setCustomFolder(folder);
      setSelectedProjectId('custom');
      try {
        localStorage.setItem(CUSTOM_FOLDER_STORAGE_KEY, folder);
      } catch {}
    }
  };

  const handleOpenFolder = (folderToOpen?: string) => {
    const target = folderToOpen || targetFolderPath;
    if (!target) {
      setInstallFeedback('Select a project or custom folder first.');
      setTimeout(() => setInstallFeedback(null), 3000);
      return;
    }
    if (window.electronAPI?.openPathInExplorer) {
      window.electronAPI.openPathInExplorer(target);
    }
  };

  const handleSyncLive = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncProgress({ stage: 'Connecting to aitmpl.com...', fetchedCount: items.length });
    try {
      if (window.electronAPI?.marketplaceSync) {
        const res = await window.electronAPI.marketplaceSync();
        setItems(res.items);
        setSyncedAt(res.syncedAt);
        setInstallFeedback(`Synced ${res.items.length} items (${res.liveCount} live from aitmpl.com).`);
      } else {
        setInstallFeedback('Live sync runs inside the DEEDOX Desktop Electron app.');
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
        item.slug.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        (item.rawContent && item.rawContent.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, activeFilter, searchQuery]);

  const handleInstall = async (item: MarketplaceItem) => {
    const isLocked = isMonetizationEnabled && !isProUnlocked && item.tier === 'pro' && !isBundleUnlocked(item.id);
    if (isLocked) {
      openCheckoutModal({
        itemType: 'bundle',
        itemTitle: item.title,
        priceLabel: '$9.00',
        bundleId: item.id,
      });
      return;
    }

    if (item.type === 'agent' && onRegisterAgent) {
      const cfg = item.configJson || {};
      onRegisterAgent({
        id: `aitmpl-${item.slug}`,
        name: item.title,
        role: String(cfg.role || item.category),
        miniatureShape: cfg.miniatureShape || 'octahedron-diamond',
        miniatureColor: String(cfg.miniatureColor || '#10B981'),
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

    if (window.electronAPI?.marketplaceInstallItem && targetFolderPath) {
      const res = await window.electronAPI.marketplaceInstallItem({
        item,
        projectPath: targetFolderPath,
      });
      if (res.success) {
        if (res.registeredAgent && onRegisterAgent) {
          onRegisterAgent(res.registeredAgent);
        }
        const paths = res.installedPaths || [];
        const resolvedFolder = paths.length > 0 ? getParentFolder(paths[0]) : targetFolderPath;
        setInstalledRecords((prev) => ({
          ...prev,
          [item.id]: {
            id: item.id,
            slug: item.slug,
            title: item.title,
            type: item.type,
            targetFolder: resolvedFolder,
            installedPaths: paths,
            installedAt: new Date().toISOString(),
          },
        }));
        setInstallFeedback(`Installed ${item.title} into ${resolvedFolder}`);
      } else {
        setInstallFeedback(res.error || 'Installation failed.');
      }
    } else {
      setInstalledRecords((prev) => ({
        ...prev,
        [item.id]: {
          id: item.id,
          slug: item.slug,
          title: item.title,
          type: item.type,
          targetFolder: targetFolderPath || 'Session',
          installedPaths: [],
          installedAt: new Date().toISOString(),
        },
      }));
      setInstallFeedback(
        targetFolderPath
          ? `Activated ${item.title} in ${targetFolderPath}.`
          : `Activated ${item.title} in session. Select a folder to write files to disk.`
      );
    }

    setTimeout(() => setInstallFeedback(null), 4500);
  };

  const getTypeIcon = (type: MarketplaceItem['type']) => {
    if (type === 'mcp') return <Cpu className={`w-3.5 h-3.5 ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`} />;
    if (type === 'agent') return <Bot className={`w-3.5 h-3.5 ${isLight ? 'text-zinc-800' : 'text-[#EDEDED]'}`} />;
    return <FileText className={`w-3.5 h-3.5 ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`} />;
  };

  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden ${isLight ? 'bg-[#f8f8fa] text-zinc-900' : 'bg-[#080809] text-[#EDEDED]'}`}>
      {/* Header */}
      <div className={`px-6 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0 ${
        isLight ? 'border-black/[0.06] bg-white' : 'border-white/[0.06] bg-[#0D0D0E]'
      }`}>
        <div>
          <div className="flex items-center gap-2">
            <Store className={`w-4 h-4 ${isLight ? 'text-zinc-700' : 'text-[#A0A0A5]'}`} />
            <h1 className="text-base font-bold tracking-tight">Marketplace</h1>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
              isLight ? 'bg-zinc-100 text-zinc-700 border-zinc-200' : 'bg-white/[0.06] text-[#A0A0A5] border-white/[0.08]'
            }`}>
              {items.length} Items
            </span>
          </div>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-zinc-500' : 'text-[#8A8F98]'}`}>
            Skills (.md), MCP servers, and specialist agents synced from aitmpl.com.
            {syncedAt ? ` Last synced: ${new Date(syncedAt).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Target Project / Custom Folder Selector */}
          <div className="flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-[#8A8F98]" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className={`text-xs px-2.5 py-1.5 rounded-lg border outline-none max-w-[190px] ${
                isLight
                  ? 'bg-white border-zinc-300 text-zinc-800'
                  : 'bg-[#141416] border-white/10 text-[#EDEDED]'
              }`}
              title="Target folder for 1-click install"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Project: {p.name}
                </option>
              ))}
              <option value="custom">
                {customFolder ? `Custom: ${customFolder.split(/[/\\]/).pop()}` : 'Custom Folder...'}
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleBrowseCustomFolder}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
              isLight
                ? 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50'
                : 'bg-[#141416] border-white/10 text-[#A0A0A5] hover:text-white hover:bg-[#1C1C1F]'
            }`}
            title={customFolder || 'Select any custom target folder'}
          >
            <Folder className="w-3.5 h-3.5" />
            <span>Custom Folder</span>
          </button>

          {/* Direct 1-Click Open Target / Skills Folder Icon */}
          <button
            type="button"
            onClick={() => handleOpenFolder()}
            className={`p-1.5 rounded-lg border transition-colors ${
              isLight
                ? 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50'
                : 'bg-[#141416] border-white/10 text-[#A0A0A5] hover:text-white hover:bg-[#1C1C1F]'
            }`}
            title={targetFolderPath ? `Open folder: ${targetFolderPath}` : 'Open target skills folder'}
          >
            <FolderOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleSyncLive}
            disabled={isSyncing}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 ${
              isLight
                ? 'bg-zinc-900 text-white hover:bg-black'
                : 'bg-white text-zinc-950 hover:bg-zinc-200'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Live'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* Contextual Sponsor Banner (Rendered ONLY when Demo Ads ON & Free Tier) */}
        <DeedoxSponsorSlot variant="banner" currentTheme={currentTheme} />

        {/* Active Target Folder Path Bar */}
        {targetFolderPath && (
          <div className={`px-3.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-[11px] ${
            isLight ? 'bg-white border-zinc-200 text-zinc-600' : 'bg-[#121215] border-white/[0.06] text-[#8A8F98]'
          }`}>
            <div className="flex items-center gap-2 truncate">
              <Folder className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-mono">{targetFolderPath}</span>
            </div>
            <button
              type="button"
              onClick={() => handleOpenFolder()}
              className={`font-semibold inline-flex items-center gap-1 shrink-0 hover:underline ${
                isLight ? 'text-zinc-900' : 'text-[#EDEDED]'
              }`}
            >
              <FolderOpen className="w-3 h-3" />
              <span>Open in Explorer</span>
            </button>
          </div>
        )}

        {/* Live Progress / Feedback */}
        {(syncProgress && isSyncing) && (
          <div className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
            isLight ? 'bg-zinc-100 border-zinc-200 text-zinc-800' : 'bg-[#141418] border-white/[0.1] text-[#EDEDED]'
          }`}>
            <span className="font-medium">{syncProgress.stage}</span>
            <span className="font-mono">{syncProgress.fetchedCount} indexed</span>
          </div>
        )}
        {installFeedback && (
          <div className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            isLight ? 'bg-zinc-100 border-zinc-300 text-zinc-900' : 'bg-[#141418] border-white/[0.14] text-[#EDEDED]'
          }`}>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{installFeedback}</span>
            </div>
            {targetFolderPath && (
              <button
                type="button"
                onClick={() => handleOpenFolder()}
                className="underline font-semibold shrink-0"
              >
                Open Folder
              </button>
            )}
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
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  activeFilter === tab.id
                    ? isLight
                      ? 'bg-zinc-900 text-white border-zinc-900 font-semibold'
                      : 'bg-[#1C1C1F] text-[#EDEDED] border-white/[0.12] font-semibold'
                    : isLight
                    ? 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
                    : 'bg-[#121215] text-[#8A8F98] border-white/[0.06] hover:text-[#EDEDED]'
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
            const isLocked = isMonetizationEnabled && !isProUnlocked && item.tier === 'pro' && !isBundleUnlocked(item.id);
            const installedRec = installedRecords[item.id];
            const isInstalled = Boolean(installedRec);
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
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase border ${
                          item.tier === 'pro'
                            ? isLight
                              ? 'bg-amber-50 text-amber-700 border-amber-500/35'
                              : 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35'
                            : isLight
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-950 border-white'
                        }`}
                      >
                        {item.tier}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold leading-snug mb-1.5">{item.title}</h3>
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

                <div className={`flex items-center gap-2 mt-4 pt-3 border-t ${isLight ? 'border-zinc-100' : 'border-white/[0.06]'}`}>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center justify-center gap-1.5 ${
                      isLight
                        ? 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        : 'border-white/10 text-[#A0A0A5] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>View Docs</span>
                  </button>

                  {isInstalled && installedRec.targetFolder ? (
                    <button
                      type="button"
                      onClick={() => handleOpenFolder(installedRec.targetFolder)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isLight
                          ? 'bg-zinc-100 border-zinc-300 text-zinc-900 hover:bg-zinc-200'
                          : 'bg-[#1C1C1F] border-white/[0.12] text-[#EDEDED] hover:bg-[#26262C]'
                      }`}
                      title={`Open installed folder: ${installedRec.targetFolder}`}
                    >
                      <FolderOpen className="w-3 h-3" />
                      <span>Open Folder</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleInstall(item)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isLocked
                          ? isLight
                            ? 'bg-zinc-800 text-white hover:bg-black'
                            : 'bg-[#26262C] text-white border border-white/15 hover:bg-[#32323A]'
                          : isLight
                          ? 'bg-zinc-900 text-white hover:bg-black'
                          : 'bg-white text-zinc-950 hover:bg-zinc-200'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Buy / Unlock</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" />
                          <span>Install</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview / Docs Drawer */}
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
              <div className={`flex items-start justify-between gap-4 pb-4 border-b ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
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
                  className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98] hover:text-white'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className={`text-xs leading-relaxed mt-4 ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`}>
                {previewItem.description}
              </p>

              {previewItem.envVars && previewItem.envVars.length > 0 && (
                <div className="mt-4 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
                  <div className="text-[11px] font-bold text-amber-500 mb-1 flex items-center gap-1.5">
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
                  Skill Documentation / Instructions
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
                      isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-800' : 'bg-[#080809] border-white/[0.08] text-[#EDEDED]'
                    }`}
                  >
                    {JSON.stringify(previewItem.configJson, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className={`pt-4 mt-6 border-t flex items-center justify-between gap-3 flex-wrap ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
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

              <div className="flex items-center gap-2">
                {installedRecords[previewItem.id]?.targetFolder && (
                  <button
                    type="button"
                    onClick={() => handleOpenFolder(installedRecords[previewItem.id].targetFolder)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                      isLight ? 'border-zinc-300 text-zinc-800 hover:bg-zinc-100' : 'border-white/15 text-white hover:bg-white/5'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Open Folder</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleInstall(previewItem)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                    isLight
                      ? 'bg-zinc-900 text-white hover:bg-black'
                      : 'bg-white text-zinc-950 hover:bg-zinc-200'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>1-Click Install</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
