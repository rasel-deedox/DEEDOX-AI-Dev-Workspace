import { NextRequest, NextResponse } from 'next/server';
import { buildOtpEmailHtml, buildWelcomeEmailHtml } from '@/lib/emailTemplates';
import { sendTransactionalEmail } from '@/lib/mailer';
import {
  generateSixDigitOtp,
  hasWelcomeEmailBeenSent,
  hashOtp,
  markWelcomeEmailSent,
  saveOtpRecord,
} from '@/lib/otpStore';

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
    const type = body?.type === 'welcome' ? 'welcome' : body?.type === 'otp' ? 'otp' : null;
    const email = String(body?.email || '').trim().toLowerCase();
    const displayName = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
    const uid = typeof body?.uid === 'string' ? body.uid.trim() : '';

    if (!type || !email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Valid type ("otp" or "welcome") and email are required.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (type === 'otp') {
      const otpCode = generateSixDigitOtp();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

      await saveOtpRecord({
        email,
        otpHash: hashOtp(email, otpCode),
        expiresAt,
        verified: false,
        displayName,
        createdAt: now.toISOString(),
      });

      const html = buildOtpEmailHtml(otpCode);
      const text = `Welcome to DEEDOX. Your verification code is ${otpCode}. This code expires in 10 minutes.`;
      const result = await sendTransactionalEmail({
        to: email,
        subject: 'Your DEEDOX Verification Code',
        html,
        text,
      });

      return NextResponse.json(
        {
          success: true,
          type: 'otp',
          expiresAt,
          delivered: result.delivered,
          transport: result.transport,
          setupNote: result.setupNote,
        },
        { headers: CORS_HEADERS }
      );
    }

    const alreadySent = await hasWelcomeEmailBeenSent(uid || undefined, email);
    if (alreadySent) {
      return NextResponse.json(
        {
          success: true,
          type: 'welcome',
          skipped: true,
          reason: 'Welcome email already sent for this account.',
        },
        { headers: CORS_HEADERS }
      );
    }

    const html = buildWelcomeEmailHtml(displayName || email.split('@')[0]);
    const text = `Hi ${displayName || 'Builder'}, welcome to DEEDOX AI Dev Workspace. Explore the ecosystem at https://deedox.site and https://deedox-ai-devworkspace.vercel.app.`;
    const result = await sendTransactionalEmail({
      to: email,
      subject: 'Welcome to DEEDOX AI Dev Workspace',
      html,
      text,
    });

    await markWelcomeEmailSent(uid || undefined, email);

    return NextResponse.json(
      {
        success: true,
        type: 'welcome',
        delivered: result.delivered,
        transport: result.transport,
        setupNote: result.setupNote,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to send email.';
    return NextResponse.json({ error: message }, { status: 500, headers: CORS_HEADERS });
  }
}
