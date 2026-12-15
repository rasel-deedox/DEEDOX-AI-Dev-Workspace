import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface WebsiteControlConfig {
  websiteDefaultTheme: 'light' | 'dark';
  demoThemeMode: 'dark_demo' | 'opposite_theme' | 'sync_theme' | 'force_light';
  announcementEnabled: boolean;
  announcementText: string;
  announcementHref: string;
  heroTitle: string;
  heroSubtitle: string;
  demoVideoUrl: string;
  downloadExeUrl: string;
  contactEmail: string;
  updatedAt?: string;
}

const DEFAULT_WEBSITE_CONFIG: WebsiteControlConfig = {
  websiteDefaultTheme: 'light',
  demoThemeMode: 'dark_demo',
  announcementEnabled: false,
  announcementText: 'AI Dev Workspace v1.0.0 is officially released! Download the Windows Setup installer',
  announcementHref: 'download.html',
  heroTitle: '',
  heroSubtitle: '',
  demoVideoUrl: 'https://youtu.be/SsyNbw1Czk0',
  downloadExeUrl: 'https://github.com/rasel-deedox/DEEDOX-AI-Dev-Workspace/releases/download/v1.0.0/DEEDOX-AI-Dev-Workspace-Setup-1.0.0.exe',
  contactEmail: 'deedoxteam@gmail.com',
};

const KV_KEY = 'website_control_v1';

async function getKv() {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, any> | undefined;
    if (env?.DEEDOX_KV && typeof env.DEEDOX_KV.get === 'function') {
      return env.DEEDOX_KV as {
        get(k: string, t?: 'json'): Promise<any>;
        put(k: string, v: string): Promise<void>;
      };
    }
  } catch {
    // Ignore outside Cloudflare context
  }
  return null;
}

export async function GET() {
  const kv = await getKv();
  if (kv) {
    try {
      const saved = await kv.get(KV_KEY, 'json');
      if (saved) {
        return NextResponse.json({
          websiteConfig: { ...DEFAULT_WEBSITE_CONFIG, ...saved },
        });
      }
    } catch {
      // Fallback
    }
  }
  return NextResponse.json({ websiteConfig: DEFAULT_WEBSITE_CONFIG });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<WebsiteControlConfig>;
    const nextConfig: WebsiteControlConfig = {
      ...DEFAULT_WEBSITE_CONFIG,
      ...body,
      updatedAt: new Date().toISOString(),
    };

    const kv = await getKv();
    if (kv) {
      await kv.put(KV_KEY, JSON.stringify(nextConfig));
    }

    const gwUrl = (process.env.CLOUDFLARE_GATEWAY_URL || '').replace(/\/+$/, '');
    const gwToken = process.env.CLOUDFLARE_ADMIN_TOKEN || '';
    if (gwUrl && gwToken) {
      await fetch(`${gwUrl}/admin/website-control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': gwToken },
        body: JSON.stringify(nextConfig),
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, websiteConfig: nextConfig });
  } catch {
    return NextResponse.json({ error: 'Invalid website control payload' }, { status: 400 });
  }
}
