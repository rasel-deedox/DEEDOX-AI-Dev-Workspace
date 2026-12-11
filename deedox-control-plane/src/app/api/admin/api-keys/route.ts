import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';
import type { ApiKeyEntry } from '@/lib/types';

function maskKey(raw: string): string {
  if (!raw) return '';
  if (raw.length <= 10) return '••••••••';
  return `${raw.slice(0, 6)}••••••${raw.slice(-4)}`;
}

export async function GET() {
  const db = readLocalDb();
  const keys = [...db.apiKeys]
    .sort((a, b) => a.priority - b.priority)
    .map((k) => ({ ...k, apiKey: maskKey(k.apiKey) }));
  return NextResponse.json({ apiKeys: keys, failoverLogs: db.failoverLogs });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const entry: ApiKeyEntry = {
      id: `key-${Date.now()}`,
      provider: body.provider || 'openrouter',
      label: body.label || body.provider || 'Primary Key',
      apiKey: String(body.apiKey || '').trim(),
      baseUrl: body.baseUrl ? String(body.baseUrl).trim() : undefined,
      defaultModel: String(body.defaultModel || 'openrouter/free').trim(),
      priority: Number(body.priority) || 1,
      enabled: true,
      status: 'HEALTHY',
      cooldownUntil: null,
      totalRequests: 0,
      failedRequests: 0,
    };
    updateLocalDb((db) => {
      db.apiKeys.push(entry);
    });
    return NextResponse.json({ success: true, id: entry.id });
  } catch {
    return NextResponse.json({ error: 'Invalid key payload' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, id } = body as { action: string; id: string };

    if (action === 'toggle') {
      updateLocalDb((db) => {
        const k = db.apiKeys.find((x) => x.id === id);
        if (k) {
          k.enabled = !k.enabled;
          k.status = k.enabled ? 'HEALTHY' : 'DISABLED';
          k.cooldownUntil = null;
        }
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'move_up' || action === 'move_down') {
      updateLocalDb((db) => {
        const sorted = [...db.apiKeys].sort((a, b) => a.priority - b.priority);
        const idx = sorted.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const swapIdx = action === 'move_up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return;
        const temp = sorted[idx].priority;
        sorted[idx].priority = sorted[swapIdx].priority;
        sorted[swapIdx].priority = temp;
        db.apiKeys = sorted;
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'simulate_failure') {
      let resultMessage = 'Simulated primary failure logged';
      updateLocalDb((db) => {
        const sorted = [...db.apiKeys].filter((x) => x.enabled).sort((a, b) => a.priority - b.priority);
        if (sorted.length === 0) return;
        const primary = sorted[0];
        const secondary = sorted[1];
        primary.status = 'RATE_LIMITED';
        primary.cooldownUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        primary.failedRequests += 1;
        db.failoverLogs = [
          {
            id: `fo-sim-${Date.now()}`,
            fromProvider: `${primary.provider} (${primary.label})`,
            toProvider: secondary ? `${secondary.provider} (${secondary.label})` : 'NONE',
            httpStatus: 429,
            latencyMs: 84,
            reason: 'Simulated 429 Rate Limit Failover Test',
            createdAt: new Date().toISOString(),
          },
          ...db.failoverLogs,
        ].slice(0, 50);
        resultMessage = secondary
          ? `Failed over from ${primary.provider} to ${secondary.provider}`
          : `Marked ${primary.provider} as RATE_LIMITED`;
      });
      return NextResponse.json({ success: true, message: resultMessage });
    }

    if (action === 'reset_health') {
      updateLocalDb((db) => {
        const k = db.apiKeys.find((x) => x.id === id);
        if (k) {
          k.status = k.enabled ? 'HEALTHY' : 'DISABLED';
          k.cooldownUntil = null;
        }
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  updateLocalDb((db) => {
    db.apiKeys = db.apiKeys.filter((k) => k.id !== id);
  });
  return NextResponse.json({ success: true });
}
