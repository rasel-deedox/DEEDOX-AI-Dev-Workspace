import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const db = readLocalDb();
  return NextResponse.json({ users: db.users }, { headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const uid = String(body.uid || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const displayName = String(body.displayName || email.split('@')[0] || 'Builder').trim();
    const planPurchased =
      body.planPurchased === 'team' ? 'team' : body.planPurchased === 'pro' ? 'pro' : 'free';

    if (!uid || !email) {
      return NextResponse.json({ error: 'uid and email required' }, { status: 400, headers: CORS_HEADERS });
    }

    updateLocalDb((db) => {
      const existing = db.users.find((u) => u.uid === uid || u.email === email);
      const now = new Date().toISOString();
      if (existing) {
        if (planPurchased === 'pro' || planPurchased === 'team') {
          existing.plan = planPurchased;
        }
        existing.lastSeenAt = now;
      } else {
        db.users.unshift({
          uid,
          email,
          displayName,
          plan: planPurchased,
          status: 'active',
          usedMinutesToday: 0,
          lastSeenAt: now,
        });
      }
    });

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Invalid order payload' }, { status: 400, headers: CORS_HEADERS });
  }
}
