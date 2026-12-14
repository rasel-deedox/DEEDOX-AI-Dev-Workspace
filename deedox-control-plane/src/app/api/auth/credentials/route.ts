import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  getStoredAdminCredentials,
  updateAdminCredentials,
} from '@/lib/adminAuthStore';

const COOKIE_NAME = 'deedox_admin_session';

async function getAuthenticatedAdmin(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const parsed = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
    if (parsed.role === 'admin' && parsed.email) {
      return String(parsed.email);
    }
  } catch {
    return null;
  }
  return null;
}

export async function GET() {
  const adminEmail = await getAuthenticatedAdmin();
  if (!adminEmail) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { creds, isCustom } = await getStoredAdminCredentials();
  return NextResponse.json({
    adminId: creds.adminId,
    updatedAt: creds.updatedAt,
    updatedBy: creds.updatedBy,
    isCustom,
  });
}

export async function POST(req: NextRequest) {
  const adminEmail = await getAuthenticatedAdmin();
  if (!adminEmail) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      newAdminId?: string;
      newPassword?: string;
      newPin?: string;
    };

    const trimmedId = (body.newAdminId || '').trim();
    const trimmedPass = (body.newPassword || '').trim();
    const trimmedPin = (body.newPin || '').trim();

    if (trimmedId && trimmedId.length < 3) {
      return NextResponse.json(
        { error: 'Admin ID must be at least 3 characters' },
        { status: 400 }
      );
    }
    if (trimmedPass && trimmedPass.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters' },
        { status: 400 }
      );
    }
    if (trimmedPin && trimmedPin.length < 6) {
      return NextResponse.json(
        { error: 'Master PIN must be at least 6 characters' },
        { status: 400 }
      );
    }
    if (!trimmedId && !trimmedPass && !trimmedPin) {
      return NextResponse.json(
        { error: 'Provide at least one field to update' },
        { status: 400 }
      );
    }

    const updated = await updateAdminCredentials({
      newAdminId: trimmedId || undefined,
      newPassword: trimmedPass || undefined,
      newPin: trimmedPin || undefined,
      updatedBy: adminEmail,
    });

    return NextResponse.json({
      success: true,
      adminId: updated.adminId,
      updatedAt: updated.updatedAt,
      updatedBy: updated.updatedBy,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to update admin credentials' },
      { status: 500 }
    );
  }
}
