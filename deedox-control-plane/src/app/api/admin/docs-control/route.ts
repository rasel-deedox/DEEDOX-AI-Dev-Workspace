import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

const DOCS_KV_KEY = 'DOCS_CONTROL_V1';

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
  const db = readLocalDb();
  const kv = await getKv();
  if (kv) {
    try {
      const saved = await kv.get(DOCS_KV_KEY, 'json');
      if (saved && (saved.flags || saved.docsConfig)) {
        return NextResponse.json({
          flags: saved.flags ? { ...db.flags, ...saved.flags } : db.flags,
          docsConfig: saved.docsConfig || db.docsConfig,
        });
      }
    } catch {
      // Fallback
    }
  }
  return NextResponse.json({ flags: db.flags, docsConfig: db.docsConfig });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const updated = updateLocalDb((db) => {
      if (body.flags) {
        db.flags = { ...db.flags, ...body.flags, updatedAt: new Date().toISOString() };
      }
      if (body.docsConfig) {
        db.docsConfig = body.docsConfig;
      }
    });
    const kv = await getKv();
    if (kv) {
      await kv.put(
        DOCS_KV_KEY,
        JSON.stringify({ flags: updated.flags, docsConfig: updated.docsConfig })
      );
    }
    const gwUrl = (process.env.CLOUDFLARE_GATEWAY_URL || '').replace(/\/+$/, '');
    const gwToken = process.env.CLOUDFLARE_ADMIN_TOKEN || '';
    if (gwUrl && gwToken) {
      await fetch(`${gwUrl}/admin/docs-public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': gwToken },
        body: JSON.stringify({
          docsPublicVisible: updated.flags.docsPublicVisible,
          docsScheduleStart: updated.flags.docsScheduleStart,
          docsScheduleEnd: updated.flags.docsScheduleEnd,
        }),
      }).catch(() => {});
    }
    return NextResponse.json({ flags: updated.flags, docsConfig: updated.docsConfig });
  } catch {
    return NextResponse.json({ error: 'Invalid docs control payload' }, { status: 400 });
  }
}
