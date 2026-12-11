import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { updateLocalDb, readLocalDb } from '@/lib/firebaseAdmin';
import type { MarketplaceCatalogItem } from '@/lib/types';

export async function POST() {
  const now = new Date().toISOString();
  const scraped: MarketplaceCatalogItem[] = [];

  try {
    const res = await fetch('https://www.aitmpl.com', {
      headers: { 'User-Agent': 'DEEDOX-Control-Plane/1.0' },
    });
    if (res.ok) {
      const html = await res.text();
      const $ = cheerio.load(html);
      $('a[href*="/"]').each((idx, el) => {
        if (scraped.length >= 30) return;
        const text = $(el).text().trim().replace(/\s+/g, ' ');
        const href = $(el).attr('href') || '';
        if (text.length > 4 && text.length < 70 && (href.includes('skill') || href.includes('mcp') || href.includes('agent'))) {
          const type: 'skill' | 'mcp' | 'agent' = href.includes('mcp')
            ? 'mcp'
            : href.includes('agent')
            ? 'agent'
            : 'skill';
          const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          if (!scraped.some((s) => s.slug === slug)) {
            scraped.push({
              id: `${type}-${slug}`,
              slug,
              title: text,
              type,
              category: type === 'mcp' ? 'MCP Server' : type === 'agent' ? 'Specialist Agent' : 'Skill',
              description: `Synced from aitmpl.com (${href})`,
              sourceUrl: href.startsWith('http') ? href : `https://www.aitmpl.com${href}`,
              tags: [type, 'aitmpl'],
              tier: idx < 15 ? 'free' : 'pro',
              syncedAt: now,
            });
          }
        }
      });
    }
  } catch {
    // Fallback to existing catalog if offline
  }

  const db = updateLocalDb((draft) => {
    if (scraped.length > 0) {
      const existingById = new Map(draft.marketplace.map((m) => [m.id, m]));
      for (const item of scraped) {
        const prev = existingById.get(item.id);
        existingById.set(item.id, prev ? { ...item, tier: prev.tier } : item);
      }
      draft.marketplace = Array.from(existingById.values());
    }
  });

  return NextResponse.json({
    success: true,
    syncedCount: scraped.length,
    totalCount: db.marketplace.length,
    items: db.marketplace,
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, tier } = (await req.json()) as { id: string; tier: 'free' | 'pro' };
    updateLocalDb((db) => {
      const item = db.marketplace.find((m) => m.id === id);
      if (item) item.tier = tier;
    });
    return NextResponse.json({ success: true, items: readLocalDb().marketplace });
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
