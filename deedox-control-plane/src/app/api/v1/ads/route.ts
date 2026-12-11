import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';
import type { AdCampaign } from '@/lib/types';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const db = readLocalDb();
  const zone = req.nextUrl.searchParams.get('zone');
  const includeInactive = req.nextUrl.searchParams.get('all') === '1';

  let ads = [...db.ads].sort((a, b) => a.priority - b.priority);
  if (!includeInactive) {
    ads = ads.filter((a) => a.active);
  }
  if (zone) {
    ads = ads.filter((a) => a.zone === zone);
  }

  return NextResponse.json({ ads }, { headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const ad: AdCampaign = {
      id: body.id || `ad-${Date.now()}`,
      title: String(body.title || 'DEEDOX Sponsor').trim(),
      body: String(body.body || '').trim(),
      imageUrl: String(body.imageUrl || '').trim(),
      format: body.format === 'image_banner' ? 'image_banner' : 'text_card',
      ctaLabel: String(body.ctaLabel || 'Visit').trim(),
      targetUrl: String(body.targetUrl || 'https://deedoxstudio.com').trim(),
      zone: body.zone === 'marketplace' || body.zone === 'roundtable' ? body.zone : 'sidebar',
      priority: Number(body.priority) || 1,
      active: body.active !== false,
      impressions: Number(body.impressions) || 0,
      clicks: Number(body.clicks) || 0,
      updatedAt: new Date().toISOString(),
    };

    updateLocalDb((db) => {
      const idx = db.ads.findIndex((a) => a.id === ad.id);
      if (idx >= 0) {
        db.ads[idx] = ad;
      } else {
        db.ads.push(ad);
      }
    });

    return NextResponse.json({ success: true, ad });
  } catch {
    return NextResponse.json({ error: 'Invalid ad payload' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, active } = (await req.json()) as { id: string; active: boolean };
    updateLocalDb((db) => {
      const target = db.ads.find((a) => a.id === id);
      if (target) {
        target.active = active;
        target.updatedAt = new Date().toISOString();
      }
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  updateLocalDb((db) => {
    db.ads = db.ads.filter((a) => a.id !== id);
  });
  return NextResponse.json({ success: true });
}
