import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'deedox_admin_session';

function getWhitelistedEmails(): string[] {
  const raw = process.env.NEXT_PUBLIC_ADMIN_EMAILS || 'rasel@deedox.site';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function getMasterPin(): string {
  return process.env.ADMIN_MASTER_PIN || '202600';
}

export async function GET() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  try {
    const parsed = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
    if (parsed.role === 'admin' && parsed.email) {
      return NextResponse.json({ authenticated: true, email: parsed.email });
    }
  } catch {
    // Invalid cookie
  }
  return NextResponse.json({ authenticated: false }, { status: 401 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mode, pin, email } = body as {
      mode: 'pin' | 'google';
      pin?: string;
      email?: string;
    };

    let adminEmail = '';

    if (mode === 'pin') {
      if (!pin || pin.trim() !== getMasterPin()) {
        return NextResponse.json({ error: 'Invalid Master Admin PIN' }, { status: 401 });
      }
      adminEmail = getWhitelistedEmails()[0] || 'rasel@deedox.site';
    } else if (mode === 'google') {
      const normalized = (email || '').trim().toLowerCase();
      if (!normalized || !getWhitelistedEmails().includes(normalized)) {
        return NextResponse.json(
          { error: '403 Unauthorized: Email is not whitelisted as super-admin' },
          { status: 403 }
        );
      }
      adminEmail = normalized;
    } else {
      return NextResponse.json({ error: 'Invalid auth mode' }, { status: 400 });
    }

    const sessionPayload = Buffer.from(
      JSON.stringify({ role: 'admin', email: adminEmail, iat: Date.now() }),
      'utf-8'
    ).toString('base64');

    const res = NextResponse.json({ authenticated: true, email: adminEmail });
    res.cookies.set(COOKIE_NAME, sessionPayload, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
