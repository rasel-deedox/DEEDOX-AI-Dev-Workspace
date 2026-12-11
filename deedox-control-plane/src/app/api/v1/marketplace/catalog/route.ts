import { NextResponse } from 'next/server';
import { readLocalDb } from '@/lib/firebaseAdmin';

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
  return NextResponse.json(
    {
      items: db.marketplace,
      count: db.marketplace.length,
    },
    { headers: CORS_HEADERS }
  );
}
