import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

export async function GET() {
  const db = readLocalDb();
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
    return NextResponse.json({ flags: updated.flags, docsConfig: updated.docsConfig });
  } catch {
    return NextResponse.json({ error: 'Invalid docs control payload' }, { status: 400 });
  }
}
