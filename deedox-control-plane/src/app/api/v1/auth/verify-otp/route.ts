import { NextRequest, NextResponse } from 'next/server';
import { buildWelcomeEmailHtml } from '@/lib/emailTemplates';
import { sendTransactionalEmail } from '@/lib/mailer';
import {
  getOtpRecord,
  hasWelcomeEmailBeenSent,
  hashOtp,
  markOtpVerified,
  markWelcomeEmailSent,
} from '@/lib/otpStore';
import { updateLocalDb } from '@/lib/firebaseAdmin';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const otpCode = String(body?.otpCode || '').trim();
    const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    const uid = typeof body?.uid === 'string' ? body.uid.trim() : '';

    if (!email || !otpCode || !/^\d{6}$/.test(otpCode)) {
      return NextResponse.json(
        { error: 'Valid email and 6-digit OTP code are required.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const record = await getOtpRecord(email);
    if (!record) {
      return NextResponse.json(
        { error: 'No verification code found for this email. Please request a new code.' },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    if (record.verified) {
      return NextResponse.json(
        { error: 'Verification code already used. Please request a new code.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'Verification code has expired. Please request a new code.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const expectedHash = hashOtp(email, otpCode);
    if (record.otpHash !== expectedHash) {
      return NextResponse.json(
        { error: 'Invalid verification code. Please check your inbox and try again.' },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    await markOtpVerified(email);

    const resolvedName = displayName || record.displayName || email.split('@')[0] || 'Builder';
    const resolvedUid = uid || `otp_${email.replace(/[^a-z0-9]/g, '_')}`;
    const now = new Date().toISOString();

    updateLocalDb((db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === email || u.uid === resolvedUid);
      if (existing) {
        existing.lastSeenAt = now;
      } else {
        db.users.unshift({
          uid: resolvedUid,
          email,
          displayName: resolvedName,
          plan: 'free',
          status: 'active',
          usedMinutesToday: 0,
          lastSeenAt: now,
        });
      }
    });

    let welcomeSentNow = false;
    const alreadySent = await hasWelcomeEmailBeenSent(resolvedUid, email);
    if (!alreadySent) {
      try {
        const html = buildWelcomeEmailHtml(resolvedName);
        const text = `Hi ${resolvedName}, welcome to DEEDOX AI Dev Workspace. Explore the ecosystem at https://deedox.site and https://deedox-ai-devworkspace.vercel.app.`;
        await sendTransactionalEmail({
          to: email,
          subject: 'Welcome to DEEDOX AI Dev Workspace',
          html,
          text,
        });
        await markWelcomeEmailSent(resolvedUid, email);
        welcomeSentNow = true;
      } catch {
        // Welcome email failure must not block OTP verification
      }
    }

    return NextResponse.json(
      {
        success: true,
        verified: true,
        uid: resolvedUid,
        email,
        displayName: resolvedName,
        welcomeSent: welcomeSentNow,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'OTP verification failed.';
    return NextResponse.json({ error: message }, { status: 500, headers: CORS_HEADERS });
  }
}
