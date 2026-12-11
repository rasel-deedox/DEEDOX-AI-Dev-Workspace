import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';
import type { QuotaRules } from '@/lib/types';

export async function GET() {
  const db = readLocalDb();
  return NextResponse.json({ quotaRules: db.quotaRules });
}

export async function PUT(req: NextRequest) {
  try {
    const nextRules = (await req.json()) as QuotaRules;
    const updated = updateLocalDb((db) => {
      db.quotaRules = nextRules;
    });
    return NextResponse.json({ quotaRules: updated.quotaRules });
  } catch {
    return NextResponse.json({ error: 'Invalid quota rules' }, { status: 400 });
  }
}
