import { NextRequest, NextResponse } from 'next/server';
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
  const { flags, quotaRules, docsConfig } = db;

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
