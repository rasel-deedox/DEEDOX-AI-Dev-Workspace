export type ProviderId =
  | 'openrouter'
  | 'gemini'
  | 'groq'
  | 'deepseek'
  | 'openai'
  | 'anthropic'
  | 'custom';

export interface GatewayApiKey {
  id: string;
  provider: ProviderId;
  label: string;
  apiKey: string;
  model: string;
  baseUrl?: string;
  priority: number;
  enabled: boolean;
  status: 'HEALTHY' | 'COOLDOWN' | 'DISABLED';
  cooldownUntil: string | null;
  totalRequests: number;
  failedRequests: number;
}

export interface FailoverEvent {
  id: string;
  fromKeyLabel: string;
  toKeyLabel: string;
  status: number;
  reason: string;
  timestamp: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface Env {
  DEEDOX_KV: KVNamespace;
  FIREBASE_PROJECT_ID: string;
  ALLOWED_ORIGINS: string;
  ADMIN_SECRET_TOKEN: string;
}
