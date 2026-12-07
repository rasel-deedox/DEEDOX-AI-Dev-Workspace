import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import type { MarketplaceItem, MarketplaceSyncProgress, PersonalAIAgentConfig } from '../../src/types';

const BASE_URL = 'https://www.aitmpl.com';
const CATALOG_FILENAME = 'aitmpl-catalog.json';

interface StoredCatalog {
  items: MarketplaceItem[];
  syncedAt: string | null;
  source: string;
}

const SEED_ITEMS: Omit<MarketplaceItem, 'syncedAt' | 'tier'>[] = [
  {
    id: 'aitmpl-skill-react-19-architect',
    slug: 'react-19-architect',
    title: 'React 19 & Vite Performance Architect',
    type: 'skill',
    category: 'Frontend Engineering',
    description: 'Enforces React 19 concurrent rendering patterns, zero-re-render state selectors, and strict TypeScript composition.',
    rawContent: `# React 19 & Vite Performance Architect\n\n## Rules\n- Prefer fine-grained context splitting and memoized selectors.\n- Keep side effects isolated in custom hooks with AbortController cleanup.\n- Avoid barrel re-exports in hot UI modules.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/react-19-architect',
    tags: ['react', 'vite', 'typescript', 'performance'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-electron-ipc-security',
    slug: 'electron-ipc-security',
    title: 'Electron 34 IPC Security & Sandbox Guard',
    type: 'skill',
    category: 'Desktop Security',
    description: 'Audits BrowserWindow contextIsolation, preload bridges, and child_process spawn sanitization.',
    rawContent: `# Electron 34 IPC Security Guard\n\n## Checklist\n- Always enforce contextIsolation: true and nodeIntegration: false.\n- Validate all IPC arguments in ipcMain.handle before fs or child_process calls.\n- Never expose raw ipcRenderer to window.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/electron-ipc-security',
    tags: ['electron', 'security', 'ipc', 'nodejs'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-ast-error-patcher',
    slug: 'ast-error-patcher',
    title: 'AST Stack Trace & Diff Auto-Patcher',
    type: 'skill',
    category: 'Diagnostics',
    description: 'Parses TypeScript, Webpack, and Vite runtime stack traces into minimal unified diffs without touching unrelated code.',
    rawContent: `# AST Stack Trace & Diff Auto-Patcher\n\n## Workflow\n1. Parse file path, line, and symbol from stderr.\n2. Inspect surrounding 40 lines of AST context.\n3. Emit minimal unified diff preserving existing docstrings.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/ast-error-patcher',
    tags: ['ast', 'debugging', 'typescript', 'diagnostics'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-nextjs-app-router',
    slug: 'nextjs-app-router-pro',
    title: 'Next.js App Router & RSC Blueprint',
    type: 'skill',
    category: 'Full-Stack Web',
    description: 'Guides Server Components, streaming Suspense boundaries, and edge-safe route handlers.',
    rawContent: `# Next.js App Router & RSC Blueprint\n\n- Keep data fetching in Server Components.\n- Isolate interactive client islands with 'use client' at leaf nodes.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/nextjs-app-router-pro',
    tags: ['nextjs', 'rsc', 'fullstack', 'vercel'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-tailwind-liquid-glass',
    slug: 'tailwind-liquid-glass',
    title: 'Liquid Glass Dark UI System',
    type: 'skill',
    category: 'UI/UX Design',
    description: 'Translucent obsidian surfaces, 1px hairline borders, and accessible contrast tokens for desktop apps.',
    rawContent: `# Liquid Glass Dark UI System\n\n- Surface: #080809 / #121215 with backdrop-blur-xl.\n- Borders: rgba(255,255,255,0.08).\n- Accents: #70E000 and #6B3CFF.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/tailwind-liquid-glass',
    tags: ['tailwind', 'ui', 'design-system', 'glassmorphism'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-python-fastapi-async',
    slug: 'python-fastapi-async',
    title: 'FastAPI Async Microservice Standard',
    type: 'skill',
    category: 'Backend APIs',
    description: 'Pydantic v2 validation, async SQLAlchemy sessions, and structured OpenAPI error schemas.',
    rawContent: `# FastAPI Async Microservice Standard\n\n- Use async def for non-blocking I/O.\n- Enforce strict Pydantic v2 response models.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/python-fastapi-async',
    tags: ['python', 'fastapi', 'async', 'backend'],
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-filesystem',
    slug: 'filesystem-mcp-server',
    title: 'Filesystem Sandboxed MCP Server',
    type: 'mcp',
    category: 'Core Infrastructure',
    description: 'Standard Model Context Protocol server for safe workspace-scoped file reads, writes, and directory traversal.',
    rawContent: `# Filesystem Sandboxed MCP\nProvides read_file, write_file, and list_directory tools restricted to the active project root.`,
    configJson: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '${WORKSPACE_ROOT}'],
      env: {},
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/filesystem-mcp-server',
    tags: ['mcp', 'filesystem', 'anthropic', 'local'],
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-github',
    slug: 'github-mcp-server',
    title: 'GitHub Repository & PR MCP Server',
    type: 'mcp',
    category: 'Version Control',
    description: 'Create branches, inspect pull request diffs, search code, and manage issues directly via MCP.',
    rawContent: `# GitHub MCP Server\nConnects AI agents to GitHub REST & GraphQL APIs for automated PR reviews and issue triage.`,
    configJson: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-github'],
      env: { GITHUB_PERSONAL_ACCESS_TOKEN: '' },
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/github-mcp-server',
    tags: ['mcp', 'github', 'git', 'devops'],
    envVars: ['GITHUB_PERSONAL_ACCESS_TOKEN'],
  },
  {
    id: 'aitmpl-mcp-postgres',
    slug: 'postgres-readonly-mcp',
    title: 'PostgreSQL Schema & Query MCP',
    type: 'mcp',
    category: 'Databases',
    description: 'Read-only schema inspection and parameterized SQL query execution for PostgreSQL and Supabase.',
    rawContent: `# PostgreSQL Schema & Query MCP\nSafely inspects tables, indexes, and runs EXPLAIN ANALYZE without mutating production rows.`,
    configJson: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-postgres', '${DATABASE_URL}'],
      env: { DATABASE_URL: '' },
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/postgres-readonly-mcp',
    tags: ['mcp', 'postgres', 'supabase', 'sql'],
    envVars: ['DATABASE_URL'],
  },
  {
    id: 'aitmpl-mcp-playwright',
    slug: 'playwright-browser-mcp',
    title: 'Playwright E2E Browser MCP',
    type: 'mcp',
    category: 'Testing & QA',
    description: 'Headless Chromium automation, DOM snapshots, console error capture, and visual regression testing.',
    rawContent: `# Playwright E2E Browser MCP\nAllows agents to navigate localhost apps, click UI controls, and verify console logs.`,
    configJson: {
      command: 'npx',
      args: ['-y', '@playwright/mcp@latest'],
      env: {},
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/playwright-browser-mcp',
    tags: ['mcp', 'playwright', 'testing', 'browser'],
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-pulse-watchdog',
    slug: 'deedox-pulse-watchdog-mcp',
    title: 'Pulse Dev Port Watchdog MCP',
    type: 'mcp',
    category: 'Process Orchestration',
    description: 'Real-time localhost port telemetry (:3000, :5173, :8080), orphaned PID reaping, and memory profiling.',
    rawContent: `# Pulse Dev Port Watchdog MCP\nExposes port inspection and zombie process termination tools to AI agents.`,
    configJson: {
      command: 'node',
      args: ['dist-electron/pulse-mcp.js'],
      env: {},
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/deedox-pulse-watchdog-mcp',
    tags: ['mcp', 'ports', 'watchdog', 'deedox'],
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-ollama-bridge',
    slug: 'ollama-local-bridge-mcp',
    title: 'Ollama Local Inference Bridge MCP',
    type: 'mcp',
    category: 'Local AI',
    description: 'Routes agent tool calls and embeddings to local Ollama models with zero outbound cloud traffic.',
    rawContent: `# Ollama Local Bridge MCP\nConnects local DeepSeek-R1, Qwen 2.5 Coder, and Llama 3.3 models to workspace tools.`,
    configJson: {
      command: 'npx',
      args: ['-y', 'ollama-mcp-bridge'],
      env: { OLLAMA_HOST: 'http://127.0.0.1:11434' },
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/ollama-local-bridge-mcp',
    tags: ['mcp', 'ollama', 'local-llm', 'air-gapped'],
    envVars: ['OLLAMA_HOST'],
  },
  {
    id: 'aitmpl-agent-security-auditor',
    slug: 'owasp-security-auditor',
    title: 'OWASP Zero-Trust Security Auditor',
    type: 'agent',
    category: 'Security Specialists',
    description: 'Specialist agent that scans diffs for XSS, SQLi, SSRF, exposed .env secrets, and unsafe IPC handlers.',
    rawContent: `# OWASP Zero-Trust Security Auditor\nReviews every code change against OWASP Top 10 and Electron security boundaries.`,
    configJson: {
      role: 'OWASP Security Auditor',
      miniatureShape: 'octahedron-diamond',
      miniatureColor: '#ef4444',
      systemPrompt: 'You are an OWASP Zero-Trust Security Auditor. Audit diffs for injection, secret leaks, and IPC privilege escalation.',
    },
    sourceUrl: 'https://www.aitmpl.com/agents/owasp-security-auditor',
    tags: ['agent', 'security', 'owasp', 'audit'],
    envVars: [],
  },
  {
    id: 'aitmpl-agent-performance-profiler',
    slug: 'v8-performance-profiler',
    title: 'V8 & Bundle Performance Profiler',
    type: 'agent',
    category: 'Performance Engineering',
    description: 'Identifies React re-render bottlenecks, heavy bundle chunks, and memory leaks in Node/Electron.',
    rawContent: `# V8 & Bundle Performance Profiler\nAnalyzes Vite/Rollup chunks and React component trees to cut latency and memory overhead.`,
    configJson: {
      role: 'Performance Profiler',
      miniatureShape: 'torus-ring',
      miniatureColor: '#70E000',
      systemPrompt: 'You are a V8 & React Performance Profiler. Identify render bottlenecks, memory leaks, and bundle bloat.',
    },
    sourceUrl: 'https://www.aitmpl.com/agents/v8-performance-profiler',
    tags: ['agent', 'performance', 'v8', 'react'],
    envVars: [],
  },
  {
    id: 'aitmpl-agent-db-architect',
    slug: 'postgres-schema-architect',
    title: 'Database & Indexing Architect',
    type: 'agent',
    category: 'Data Engineering',
    description: 'Designs normalized relational schemas, composite indexes, RLS policies, and zero-downtime migrations.',
    rawContent: `# Database & Indexing Architect\nSpecializes in PostgreSQL, SQLite, and Supabase RLS policy design.`,
    configJson: {
      role: 'Database Architect',
      miniatureShape: 'icosahedron-core',
      miniatureColor: '#3b82f6',
      systemPrompt: 'You are a Principal Database Architect. Design clean schemas, composite indexes, and strict RLS policies.',
    },
    sourceUrl: 'https://www.aitmpl.com/agents/postgres-schema-architect',
    tags: ['agent', 'database', 'postgres', 'sqlite'],
    envVars: [],
  },
  {
    id: 'aitmpl-agent-qa-automation',
    slug: 'e2e-qa-automation-lead',
    title: 'Playwright & Vitest QA Lead',
    type: 'agent',
    category: 'Quality Assurance',
    description: 'Writes deterministic unit tests, mocks IPC channels, and builds Playwright end-to-end regression suites.',
    rawContent: `# Playwright & Vitest QA Lead\nGenerates minimal, high-signal regression tests covering edge cases and failure paths.`,
    configJson: {
      role: 'QA Automation Lead',
      miniatureShape: 'cube-matrix',
      miniatureColor: '#f59e0b',
      systemPrompt: 'You are a Staff QA Automation Engineer. Write deterministic Vitest and Playwright regression tests.',
    },
    sourceUrl: 'https://www.aitmpl.com/agents/e2e-qa-automation-lead',
    tags: ['agent', 'qa', 'playwright', 'vitest'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-docker-compose-prod',
    slug: 'docker-multi-stage-prod',
    title: 'Multi-Stage Docker & Healthcheck Spec',
    type: 'skill',
    category: 'DevOps & Cloud',
    description: 'Produces minimal non-root Alpine/Distroless Dockerfiles with healthchecks and layer caching.',
    rawContent: `# Multi-Stage Docker Spec\n- Use non-root USER.\n- Pin base image digests and add HEALTHCHECK instructions.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/docker-multi-stage-prod',
    tags: ['docker', 'devops', 'containers', 'cloud'],
    envVars: [],
  },
  {
    id: 'aitmpl-mcp-vercel-deploy',
    slug: 'vercel-preview-mcp',
    title: 'Vercel Preview & Logs MCP',
    type: 'mcp',
    category: 'Deployment',
    description: 'Inspect deployment build logs, trigger preview deployments, and manage environment variables.',
    rawContent: `# Vercel Preview & Logs MCP\nIntegrates Vercel deployments and runtime logs directly into the agent loop.`,
    configJson: {
      command: 'npx',
      args: ['-y', 'vercel-mcp'],
      env: { VERCEL_TOKEN: '' },
    },
    sourceUrl: 'https://www.aitmpl.com/mcps/vercel-preview-mcp',
    tags: ['mcp', 'vercel', 'deployment', 'logs'],
    envVars: ['VERCEL_TOKEN'],
  },
  {
    id: 'aitmpl-agent-api-designer',
    slug: 'openapi-contract-architect',
    title: 'REST & OpenAPI Contract Designer',
    type: 'agent',
    category: 'API Architecture',
    description: 'Designs versioned REST endpoints, idempotency keys, rate-limit headers, and strict OpenAPI 3.1 specs.',
    rawContent: `# REST & OpenAPI Contract Designer\nReviews API routes for consistent pagination, error envelopes, and backward compatibility.`,
    configJson: {
      role: 'API Contract Designer',
      miniatureShape: 'dodecahedron-prism',
      miniatureColor: '#8b5cf6',
      systemPrompt: 'You are a Principal API Architect. Design consistent REST/OpenAPI contracts with clear error envelopes.',
    },
    sourceUrl: 'https://www.aitmpl.com/agents/openapi-contract-architect',
    tags: ['agent', 'api', 'openapi', 'rest'],
    envVars: [],
  },
  {
    id: 'aitmpl-skill-clean-git-commits',
    slug: 'conventional-commits-guard',
    title: 'Conventional Commits & PR Changelog',
    type: 'skill',
    category: 'Developer Workflow',
    description: 'Formats atomic commit messages and release notes from staged git diffs.',
    rawContent: `# Conventional Commits & PR Changelog\n- Enforce feat:, fix:, refactor:, docs: prefixes.\n- Keep subject lines under 72 characters.\n`,
    configJson: null,
    sourceUrl: 'https://www.aitmpl.com/skills/conventional-commits-guard',
    tags: ['git', 'changelog', 'workflow', 'cli'],
    envVars: [],
  },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'aitmpl-item';
}

function inferType(urlOrText: string): 'skill' | 'mcp' | 'agent' {
  const low = urlOrText.toLowerCase();
  if (low.includes('mcp') || low.includes('server') || low.includes('protocol')) return 'mcp';
  if (low.includes('agent') || low.includes('persona') || low.includes('specialist')) return 'agent';
  return 'skill';
}

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'DEEDOX-AI-Dev-Workspace/1.0 (+https://deedoxstudio.com)',
        Accept: 'text/html,application/json,application/xhtml+xml',
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeWithTiers(items: Omit<MarketplaceItem, 'tier'>[]): MarketplaceItem[] {
  return items.map((item, idx) => ({
    ...item,
    tier: idx < 15 ? 'free' : 'pro',
  }));
}

export function getCatalogPath(userDataPath: string): string {
  return path.join(userDataPath, CATALOG_FILENAME);
}

export function loadCachedCatalog(userDataPath: string): StoredCatalog {
  const filePath = getCatalogPath(userDataPath);
  const nowIso = new Date().toISOString();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        return {
          items: normalizeWithTiers(parsed.items),
          syncedAt: parsed.syncedAt || nowIso,
          source: parsed.source || 'local-cache',
        };
      }
    }
  } catch {
    // Fall back to seed catalog
  }

  const seeded = normalizeWithTiers(
    SEED_ITEMS.map((item) => ({ ...item, syncedAt: nowIso }))
  );
  try {
    fs.writeFileSync(
      filePath,
      JSON.stringify({ items: seeded, syncedAt: null, source: 'offline-seed' }, null, 2),
      'utf-8'
    );
  } catch {
    // Ignore write error
  }
  return { items: seeded, syncedAt: null, source: 'offline-seed' };
}

export async function syncAitmplCatalog(
  userDataPath: string,
  onProgress?: (progress: MarketplaceSyncProgress) => void
): Promise<{ items: MarketplaceItem[]; syncedAt: string; liveCount: number; error?: string }> {
  const nowIso = new Date().toISOString();
  const discoveredMap = new Map<string, Omit<MarketplaceItem, 'tier'>>();

  const emit = (stage: string, fetchedCount: number, done = false) => {
    if (onProgress) {
      onProgress({ stage, fetchedCount, done });
    }
  };

  emit('Connecting to aitmpl.com...', 0);

  const entryUrls = [
    `${BASE_URL}/`,
    `${BASE_URL}/skills`,
    `${BASE_URL}/mcps`,
    `${BASE_URL}/agents`,
    `${BASE_URL}/templates`,
    `${BASE_URL}/api/templates`,
    `${BASE_URL}/api/skills`,
  ];

  const detailQueue = new Set<string>();

  for (const url of entryUrls) {
    const body = await fetchWithTimeout(url, 6500);
    if (!body) continue;

    // Try JSON API response first if applicable
    if (body.trim().startsWith('{') || body.trim().startsWith('[')) {
      try {
        const data = JSON.parse(body);
        const arr = Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : [];
        for (const entry of arr) {
          if (!entry || (!entry.title && !entry.name)) continue;
          const title = String(entry.title || entry.name).trim();
          const slug = slugify(String(entry.slug || title));
          const type = entry.type === 'mcp' || entry.type === 'agent' || entry.type === 'skill'
            ? entry.type
            : inferType(`${title} ${entry.category || ''}`);
          discoveredMap.set(slug, {
            id: `aitmpl-${type}-${slug}`,
            slug,
            title,
            type,
            category: String(entry.category || 'Community Template'),
            description: String(entry.description || entry.summary || `${title} template synced from aitmpl.com.`).slice(0, 260),
            rawContent: String(entry.content || entry.markdown || `# ${title}\n\n${entry.description || ''}`),
            configJson: entry.configJson || entry.config || null,
            sourceUrl: String(entry.url || `${BASE_URL}/${type}s/${slug}`),
            tags: Array.isArray(entry.tags) ? entry.tags.map(String) : [type, 'aitmpl'],
            syncedAt: nowIso,
            envVars: Array.isArray(entry.envVars) ? entry.envVars.map(String) : [],
          });
        }
        emit(`Parsed JSON endpoint (${discoveredMap.size} items)`, discoveredMap.size);
        continue;
      } catch {
        // Not valid JSON, parse as HTML
      }
    }

    const $ = cheerio.load(body);
    // Collect links to detail pages & pagination
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('mailto:')) return;
      const abs = href.startsWith('http') ? href : `${BASE_URL}${href.startsWith('/') ? '' : '/'}${href}`;
      if (!abs.startsWith(BASE_URL)) return;

      if (/\/(skill|skills|mcp|mcps|agent|agents|template|templates)\//i.test(abs)) {
        detailQueue.add(abs.split('#')[0]);
      }

      // Extract inline card metadata if present
      const cardText = $(el).text().replace(/\s+/g, ' ').trim();
      if (cardText.length >= 4 && cardText.length <= 90 && /\/(skill|mcp|agent|template)/i.test(abs)) {
        const slug = slugify(abs.split('/').filter(Boolean).pop() || cardText);
        if (!discoveredMap.has(slug)) {
          const type = inferType(`${abs} ${cardText}`);
          discoveredMap.set(slug, {
            id: `aitmpl-${type}-${slug}`,
            slug,
            title: cardText,
            type,
            category: type === 'mcp' ? 'MCP Tools' : type === 'agent' ? 'Specialist Agents' : 'Skills (.md)',
            description: `${cardText} synced directly from aitmpl.com catalog.`,
            rawContent: `# ${cardText}\n\nSource: ${abs}\n`,
            configJson: type === 'mcp' ? { command: 'npx', args: ['-y', slug] } : null,
            sourceUrl: abs,
            tags: [type, 'aitmpl'],
            syncedAt: nowIso,
            envVars: [],
          });
        }
      }
    });

    emit(`Scanned ${url.replace(BASE_URL, '') || '/'}`, discoveredMap.size);
  }

  // Crawl up to 40 detail pages concurrently in small batches for rich markdown/JSON
  const detailUrls = Array.from(detailQueue).slice(0, 40);
  const batchSize = 6;
  for (let i = 0; i < detailUrls.length; i += batchSize) {
    const batch = detailUrls.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (detailUrl) => {
        const html = await fetchWithTimeout(detailUrl, 5500);
        if (!html) return;
        const $ = cheerio.load(html);
        const title = ($('h1').first().text() || $('title').text() || '').replace(/\s+/g, ' ').trim();
        if (!title) return;
        const slug = slugify(detailUrl.split('/').filter(Boolean).pop() || title);
        const type = inferType(`${detailUrl} ${title}`);
        const desc =
          $('meta[name="description"]').attr('content') ||
          $('p').first().text().replace(/\s+/g, ' ').trim() ||
          `${title} template from aitmpl.com.`;
        const codeBlock = $('pre, code').first().text().trim();
        let configJson: Record<string, any> | null = null;
        if (codeBlock.startsWith('{')) {
          try {
            configJson = JSON.parse(codeBlock);
          } catch {
            configJson = null;
          }
        }
        discoveredMap.set(slug, {
          id: `aitmpl-${type}-${slug}`,
          slug,
          title: title.slice(0, 100),
          type,
          category: type === 'mcp' ? 'MCP Tools' : type === 'agent' ? 'Specialist Agents' : 'Skills (.md)',
          description: desc.slice(0, 260),
          rawContent: codeBlock || `# ${title}\n\n${desc}\n\nSource: ${detailUrl}`,
          configJson,
          sourceUrl: detailUrl,
          tags: [type, 'aitmpl'],
          syncedAt: nowIso,
          envVars: [],
        });
      })
    );
    emit(`Fetched detail pages (${Math.min(i + batchSize, detailUrls.length)}/${detailUrls.length})`, discoveredMap.size);
  }

  const liveCount = discoveredMap.size;

  // Merge live crawled items with curated seed catalog (live items take priority)
  for (const seed of SEED_ITEMS) {
    if (!discoveredMap.has(seed.slug)) {
      discoveredMap.set(seed.slug, { ...seed, syncedAt: nowIso });
    }
  }

  const finalItems = normalizeWithTiers(Array.from(discoveredMap.values()));

  try {
    fs.writeFileSync(
      getCatalogPath(userDataPath),
      JSON.stringify(
        {
          items: finalItems,
          syncedAt: nowIso,
          source: liveCount > 0 ? 'aitmpl.com-live+seed' : 'offline-seed',
        },
        null,
        2
      ),
      'utf-8'
    );
  } catch {
    // Ignore cache write errors
  }

  emit('Sync complete', finalItems.length, true);
  return {
    items: finalItems,
    syncedAt: nowIso,
    liveCount,
  };
}

export function installMarketplaceItemToWorkspace(
  item: MarketplaceItem,
  projectPath: string
): {
  success: boolean;
  installedPaths?: string[];
  registeredAgent?: PersonalAIAgentConfig;
  error?: string;
} {
  try {
    if (!projectPath || !fs.existsSync(projectPath)) {
      return { success: false, error: 'Active project path does not exist on disk.' };
    }

    const installedPaths: string[] = [];

    if (item.type === 'skill') {
      const skillsDir = path.join(projectPath, '.skills');
      const cursorRulesDir = path.join(projectPath, '.cursor', 'rules');
      fs.mkdirSync(skillsDir, { recursive: true });
      fs.mkdirSync(cursorRulesDir, { recursive: true });

      const skillFile = path.join(skillsDir, `${item.slug}.md`);
      const cursorFile = path.join(cursorRulesDir, `${item.slug}.md`);
      const content = item.rawContent || `# ${item.title}\n\n${item.description}\n`;

      fs.writeFileSync(skillFile, content, 'utf-8');
      fs.writeFileSync(cursorFile, content, 'utf-8');
      installedPaths.push(skillFile, cursorFile);
      return { success: true, installedPaths };
    }

    if (item.type === 'mcp') {
      const deedoxDir = path.join(projectPath, '.deedox');
      fs.mkdirSync(deedoxDir, { recursive: true });

      const registryPaths = [
        path.join(deedoxDir, 'mcp.json'),
        path.join(projectPath, '.mcp.json'),
      ];

      const serverEntry = item.configJson || {
        command: 'npx',
        args: ['-y', item.slug],
        env: {},
      };

      for (const regPath of registryPaths) {
        let existing: { mcpServers?: Record<string, any> } = { mcpServers: {} };
        if (fs.existsSync(regPath)) {
          try {
            existing = JSON.parse(fs.readFileSync(regPath, 'utf-8'));
          } catch {
            existing = { mcpServers: {} };
          }
        }
        if (!existing.mcpServers || typeof existing.mcpServers !== 'object') {
          existing.mcpServers = {};
        }
        existing.mcpServers[item.slug] = {
          ...serverEntry,
          active: true,
          source: item.sourceUrl,
          installedAt: new Date().toISOString(),
        };
        fs.writeFileSync(regPath, JSON.stringify(existing, null, 2), 'utf-8');
        installedPaths.push(regPath);
      }

      return { success: true, installedPaths };
    }

    // Specialist Agent -> write to .deedox/agents/ and return PersonalAIAgentConfig for Roundtable
    const agentsDir = path.join(projectPath, '.deedox', 'agents');
    fs.mkdirSync(agentsDir, { recursive: true });
    const agentFile = path.join(agentsDir, `${item.slug}.json`);
    const cfg = item.configJson || {};

    const registeredAgent: PersonalAIAgentConfig = {
      id: `aitmpl-${item.slug}`,
      name: item.title,
      role: String(cfg.role || item.category || 'Marketplace Specialist'),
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
    };

    fs.writeFileSync(agentFile, JSON.stringify(registeredAgent, null, 2), 'utf-8');
    installedPaths.push(agentFile);
    return { success: true, installedPaths, registeredAgent };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to install marketplace item.' };
  }
}
