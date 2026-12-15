import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const db = readLocalDb();
  const { quotaRules } = db;
  let docsConfig = db.docsConfig;
  let flags = { ...db.flags };

  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, any> | undefined;
    if (env?.DEEDOX_KV && typeof env.DEEDOX_KV.get === 'function') {
      const savedDocs = await env.DEEDOX_KV.get('DOCS_CONTROL_V1', 'json');
      if (savedDocs?.flags) {
        flags = { ...flags, ...savedDocs.flags };
      }
      if (savedDocs?.docsConfig) {
        docsConfig = savedDocs.docsConfig;
      }
    }
  } catch {
    // Ignore outside Cloudflare context
  }

  try {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'deedox-ai-workspace';
    const fsRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/system_config/global_flags`,
      { cache: 'no-store' }
    );
    if (fsRes.ok) {
      const fsJson = await fsRes.json();
      const f = fsJson?.fields || {};
      const boolVal = (k: string, cur: boolean | undefined) =>
        f[k]?.booleanValue !== undefined ? Boolean(f[k].booleanValue) : cur;
      flags = {
        ...flags,
        demoFeaturesEnabled: Boolean(boolVal('demoFeaturesEnabled', flags.demoFeaturesEnabled)),
        demoAiEnabled: boolVal('demoAiEnabled', flags.demoAiEnabled ?? true),
        monetizationEnforcement: Boolean(boolVal('monetizationEnforcement', flags.monetizationEnforcement)),
        contextualAdsEnabled: Boolean(boolVal('contextualAdsEnabled', flags.contextualAdsEnabled)),
        autoApprovePurchases: boolVal('autoApprovePurchases', flags.autoApprovePurchases ?? true),
      };
    }
  } catch {
    // Fallback to local flags if Firestore REST unreachable
  }

  // Strictly sanitized public payload: NEVER expose API keys, admin PINs, or demo passwords
  const now = new Date();
  let docsVisible = flags.docsPublicVisible;
  if (docsVisible && flags.docsScheduleStart && flags.docsScheduleEnd) {
    const start = new Date(flags.docsScheduleStart);
    const end = new Date(flags.docsScheduleEnd);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      docsVisible = now >= start && now <= end;
    }
  }

  return NextResponse.json(
    {
      flags: {
        ...flags,
        docsPublicVisible: docsVisible,
      },
      quotaRules,
      docsConfig: docsVisible ? docsConfig : null,
      serverTime: now.toISOString(),
    },
    { headers: CORS_HEADERS }
  );
}

export async function PATCH(req: NextRequest) {
  try {
    const patch = await req.json();
    const updated = updateLocalDb((db) => {
      db.flags = {
        ...db.flags,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
    });
    return NextResponse.json({ flags: updated.flags });
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}
