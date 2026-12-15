import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'deedox_admin_session';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith('/api/admin/')) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
  }

  try {
    const decoded = atob(token);
    const parsed = JSON.parse(decoded) as { role?: string; email?: string };
    if (parsed.role === 'admin' && parsed.email) {
      return NextResponse.next();
    }
  } catch {
    // Invalid session token
  }

  return NextResponse.json({ error: 'Unauthorized: Invalid admin session' }, { status: 401 });
}

export const config = {
  matcher: ['/api/admin/:path*'],
};
