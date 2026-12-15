import { NextRequest, NextResponse } from 'next/server';

function getWorkerConfig() {
  const url = (process.env.CLOUDFLARE_GATEWAY_URL || '').replace(/\/+$/, '');
  const token = process.env.CLOUDFLARE_ADMIN_TOKEN || '';
  return { url, token };
}

export async function GET() {
  const { url, token } = getWorkerConfig();
  if (!url || !token) {
    return NextResponse.json(
      { configured: false, keys: [], failoverLogs: [] },
      { status: 200 }
    );
  }

  try {
    const res = await fetch(`${url}/admin/keys`, {
      headers: { 'X-Admin-Token': token },
      cache: 'no-store',
    });
    const data = await res.json();
    return NextResponse.json({ configured: true, ...data }, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      { configured: true, error: err?.message || 'Failed to reach Cloudflare Worker' },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const { url, token } = getWorkerConfig();
  if (!url || !token) {
    return NextResponse.json(
      { error: 'CLOUDFLARE_GATEWAY_URL or CLOUDFLARE_ADMIN_TOKEN not configured' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const op = body.op || 'keys';

    let targetPath = '/admin/keys';
    if (op === 'test') targetPath = '/admin/keys/test';
    if (op === 'simulate') targetPath = '/admin/simulate-failover';
    if (op === 'demo_ai') targetPath = '/admin/demo-ai';

    const res = await fetch(`${url}${targetPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': token,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Cloudflare Worker request failed' },
      { status: 502 }
    );
  }
}
