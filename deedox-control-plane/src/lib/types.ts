export interface GlobalFlags {
  demoFeaturesEnabled: boolean;
  demoAiEnabled?: boolean;
  monetizationEnforcement: boolean;
  contextualAdsEnabled: boolean;
  autoApprovePurchases?: boolean;
  docsPublicVisible: boolean;
  docsScheduleStart: string | null;
  docsScheduleEnd: string | null;
  maintenanceMode: boolean;
  updatedAt: string;
}

export type AiProviderId =
  | 'openrouter'
  | 'groq'
  | 'gemini'
  | 'deepseek'
  | 'openai'
  | 'anthropic'
  | 'custom';

export interface ApiKeyEntry {
  id: string;
  provider: AiProviderId;
  label: string;
  apiKey: string;
  baseUrl?: string;
  defaultModel: string;
  priority: number;
  enabled: boolean;
  status: 'HEALTHY' | 'RATE_LIMITED' | 'EXHAUSTED' | 'DISABLED';
  cooldownUntil: string | null;
  totalRequests: number;
  failedRequests: number;
}

export interface FailoverLogEntry {
  id: string;
  fromProvider: string;
  toProvider: string;
  httpStatus: number;
  latencyMs: number;
  reason: string;
  createdAt: string;
}

export interface TierQuotaRule {
  dailyBaseMinutes: number;
  cooldownMinutes: number;
  postCooldownBonusMinutes: number;
}

export interface QuotaRules {
  free: TierQuotaRule;
  pro: TierQuotaRule;
  team: TierQuotaRule;
}

export interface UserQuotaState {
  id: string;
  uid: string;
  dateKey: string;
  usedSecondsToday: number;
  cooldownStartedAt: string | null;
  bonusUnlockedToday: boolean;
  updatedAt: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  plan: 'free' | 'pro' | 'team';
  status: 'active' | 'banned';
  usedMinutesToday: number;
  lastSeenAt: string;
}

export type AdPlacementZone =
  | 'desktop_header'
  | 'desktop_footer'
  | 'desktop_sidebar'
  | 'desktop_marketplace'
  | 'website_hero'
  | 'website_footer'
  | 'header'
  | 'footer'
  | 'sidebar'
  | 'marketplace'
  | 'roundtable';

export interface AdDisplaySettings {
  globalAdsEnabled: boolean;
  hideForProUsers: boolean;
  maxAdsPerPage: number;
  scrollAdLimit: number;
  autoRotateSeconds: number;
  updatedAt?: string;
}

export interface AdCampaign {
  id: string;
  title: string;
  body: string;
  description?: string;
  imageUrl: string;
  thumbnailUrl?: string;
  badgeText?: string;
  format: 'text_card' | 'image_banner';
  ctaLabel: string;
  ctaText?: string;
  targetUrl: string;
  zone: AdPlacementZone;
  placement?: string;
  placements?: AdPlacementZone[];
  zones?: AdPlacementZone[];
  priority: number;
  active: boolean;
  impressions: number;
  clicks: number;
  updatedAt: string;
}

export interface OrderRecord {
  orderId: string;
  uid: string;
  email: string;
  displayName: string;
  planPurchased: string;
  amount: string;
  paymentMethod: string;
  status: 'PENDING_APPROVAL' | 'COMPLETED' | 'REJECTED';
  createdAt: string;
}

export interface PricingPlansConfig {
  free: { name: string; priceLabel: string; features: string[] };
  pro: { name: string; priceLabel: string; monthlyAmount: number; features: string[] };
  team: { name: string; priceLabel: string; monthlyAmount: number; features: string[] };
  updatedAt?: string;
}

export interface PromoCodeRecord {
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  applicablePlan: 'all' | 'pro' | 'team';
  createdAt?: string;
}

export interface MarketplaceCatalogItem {
  id: string;
  slug: string;
  title: string;
  type: 'skill' | 'mcp' | 'agent';
  category: string;
  description: string;
  sourceUrl: string;
  tags: string[];
  tier: 'free' | 'pro';
  syncedAt: string;
}

export interface DocsContentConfig {
  teamMembers: Array<{
    id: string;
    name: string;
    role: string;
    email: string;
    avatarUrl: string;
  }>;
  kpiMetrics: Array<{ label: string; value: string }>;
  roadmapItems: Array<{ quarter: string; title: string; status: string }>;
  planComparisonDocs: {
    freeFeatures: string[];
    proFeatures: string[];
    teamFeatures: string[];
  };
}

export interface LocalDbSchema {
  flags: GlobalFlags;
  apiKeys: ApiKeyEntry[];
  failoverLogs: FailoverLogEntry[];
  quotaRules: QuotaRules;
  userQuotas: Record<string, UserQuotaState>;
  users: UserAccount[];
  ads: AdCampaign[];
  marketplace: MarketplaceCatalogItem[];
  docsConfig: DocsContentConfig;
}
