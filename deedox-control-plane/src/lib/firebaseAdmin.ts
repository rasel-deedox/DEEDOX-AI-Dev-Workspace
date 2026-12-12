import fs from 'fs';
import path from 'path';
import type { LocalDbSchema } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'local-db.json');

export function getDefaultDb(): LocalDbSchema {
  const now = new Date().toISOString();
  return {
    flags: {
      demoFeaturesEnabled: false,
      monetizationEnforcement: false,
      contextualAdsEnabled: false,
      docsPublicVisible: true,
      docsScheduleStart: null,
      docsScheduleEnd: null,
      maintenanceMode: false,
      updatedAt: now,
    },
    apiKeys: [],
    failoverLogs: [],
    quotaRules: {
      free: { dailyBaseMinutes: 180, cooldownMinutes: 30, postCooldownBonusMinutes: 60 },
      pro: { dailyBaseMinutes: 480, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
      team: { dailyBaseMinutes: 720, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
    },
    userQuotas: {},
    users: [
      {
        uid: 'judge-demo-pro-2026',
        email: 'judge.pro@deedox.site',
        displayName: 'Hackathon Judge (PRO)',
        plan: 'pro',
        status: 'active',
        usedMinutesToday: 42,
        lastSeenAt: now,
      },
      {
        uid: 'judge-demo-free-2026',
        email: 'judge.free@deedox.site',
        displayName: 'Hackathon Judge (FREE)',
        plan: 'free',
        status: 'active',
        usedMinutesToday: 15,
        lastSeenAt: now,
      },
      {
        uid: 'builder-01',
        email: 'rasel@deedox.site',
        displayName: 'Rasel (Founder)',
        plan: 'team',
        status: 'active',
        usedMinutesToday: 118,
        lastSeenAt: now,
      },
    ],
    ads: [
      {
        id: 'ad-deedox-studio',
        title: 'DEEDOX Studio Digital Agency',
        body: 'Custom Web Platforms & AI SaaS Engineering. Build production Next.js apps and multi-agent systems.',
        imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_launcher.png',
        format: 'text_card',
        ctaLabel: 'Visit DEEDOX Studio',
        targetUrl: 'https://deedoxstudio.com',
        zone: 'sidebar',
        priority: 1,
        active: true,
        impressions: 1420,
        clicks: 94,
        updatedAt: now,
      },
      {
        id: 'ad-deedox-institute',
        title: 'DEEDOX AI Startup Institute',
        body: 'Master AI-Native Product Engineering. Join the DEEDOX builder ecosystem shipping multi-agent software.',
        imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_roundtable.png',
        format: 'image_banner',
        ctaLabel: 'Explore deedox.site',
        targetUrl: 'https://deedox.site',
        zone: 'marketplace',
        priority: 2,
        active: true,
        impressions: 980,
        clicks: 61,
        updatedAt: now,
      },
      {
        id: 'ad-deedox-enterprise',
        title: 'DEEDOX Enterprise Automation',
        body: 'Private AI Workflows for Growing Businesses. Deploy custom CRM agents and automated pipelines.',
        imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_terminal.png',
        format: 'text_card',
        ctaLabel: 'Book Consultation',
        targetUrl: 'https://deedoxstudio.com',
        zone: 'roundtable',
        priority: 3,
        active: true,
        impressions: 640,
        clicks: 38,
        updatedAt: now,
      },
    ],
    marketplace: [
      {
        id: 'skill-nextjs-app-router',
        slug: 'nextjs-app-router-architect',
        title: 'Next.js App Router Architect',
        type: 'skill',
        category: 'Frontend',
        description: 'Production patterns for Server Actions, streaming RSC, and Route Handlers.',
        sourceUrl: 'https://www.aitmpl.com',
        tags: ['nextjs', 'react', 'typescript'],
        tier: 'free',
        syncedAt: now,
      },
      {
        id: 'mcp-github-ops',
        slug: 'github-ops-mcp',
        title: 'GitHub Operations MCP',
        type: 'mcp',
        category: 'DevOps',
        description: 'Inspect PRs, trigger workflows, and manage releases from the workspace.',
        sourceUrl: 'https://www.aitmpl.com',
        tags: ['github', 'mcp', 'ci'],
        tier: 'free',
        syncedAt: now,
      },
      {
        id: 'agent-ast-self-healer',
        slug: 'ast-self-healer-agent',
        title: 'AST Self-Healer Specialist',
        type: 'agent',
        category: 'Diagnostics',
        description: 'Automated build-error root-cause analyzer and TypeScript patch generator.',
        sourceUrl: 'https://www.aitmpl.com',
        tags: ['ast', 'typescript', 'agent'],
        tier: 'pro',
        syncedAt: now,
      },
    ],
    docsConfig: {
      teamMembers: [
        {
          id: 'tm-1',
          name: 'Rasel',
          role: 'Founder & Lead Systems Architect',
          email: 'deedoxteam@gmail.com',
          avatarUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_launcher.png',
        },
      ],
      kpiMetrics: [
        { label: 'Catalog Items', value: '424+' },
        { label: 'AI Personas', value: '7 Active' },
        { label: 'Free Tier Daily Quota', value: '3 Hours + 1h Bonus' },
        { label: 'Pro Tier Price', value: '$12 / month' },
      ],
      roadmapItems: [
        { quarter: 'Q4 2026', title: 'Desktop Workspace v1.0 & aitmpl.com Sync', status: 'SHIPPED' },
        { quarter: 'Q1 2027', title: 'Control Plane Multi-Provider AI Gateway', status: 'ACTIVE' },
        { quarter: 'Q2 2027', title: 'Team Registry RBAC & Enterprise Relay', status: 'PLANNED' },
      ],
      planComparisonDocs: {
        freeFeatures: [
          'Up to 5 project runs per session',
          '3 hours daily active quota + 30m cooldown + 1 hour bonus',
          'Local Ollama AI & BYOK encrypted vault',
          '15 starter Marketplace skills and MCPs',
          'Contextual DEEDOX developer sponsor slots',
        ],
        proFeatures: [
          'Unlimited project runs',
          '8 hours daily active quota with zero cooldowns',
          'Multi-provider AI fallback gateway routing',
          'Full 424+ Marketplace catalog unlocked',
          '100% Ad-Free workspace',
        ],
        teamFeatures: [
          'Everything in Pro Builder',
          '12 hours daily active quota per seat',
          'Shared team skill and MCP registries',
          'Custom agent persona sync and RBAC audit trails',
        ],
      },
    },
  };
}

let memoryDbCache: LocalDbSchema | null = null;

export function readLocalDb(): LocalDbSchema {
  if (memoryDbCache) return memoryDbCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      const defaults = getDefaultDb();
      try {
        fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(defaults, null, 2), 'utf-8');
      } catch {}
      memoryDbCache = defaults;
      return defaults;
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    const defaults = getDefaultDb();
    const resolved: LocalDbSchema = {
      ...defaults,
      ...parsed,
      flags: { ...defaults.flags, ...(parsed.flags || {}) },
      quotaRules: { ...defaults.quotaRules, ...(parsed.quotaRules || {}) },
      docsConfig: { ...defaults.docsConfig, ...(parsed.docsConfig || {}) },
    };
    memoryDbCache = resolved;
    return resolved;
  } catch {
    const fallback = getDefaultDb();
    memoryDbCache = fallback;
    return fallback;
  }
}

export function writeLocalDb(next: LocalDbSchema): void {
  memoryDbCache = next;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // Read-only filesystem on Vercel serverless; memoryDbCache holds updated state.
  }
}

export function updateLocalDb(mutator: (db: LocalDbSchema) => LocalDbSchema | void): LocalDbSchema {
  const current = readLocalDb();
  const res = mutator(current);
  const updated = res || current;
  writeLocalDb(updated);
  return updated;
}
