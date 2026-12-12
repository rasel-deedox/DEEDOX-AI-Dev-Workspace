import nodemailer from 'nodemailer';

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendMailResult {
  delivered: boolean;
  transport: 'resend' | 'gmail-smtp' | 'console-fallback';
  messageId?: string;
  setupNote?: string;
}

export async function sendTransactionalEmail(input: SendMailInput): Promise<SendMailResult> {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const gmailUser = (process.env.GMAIL_SMTP_USER || '').trim();
  const gmailPass = (process.env.GMAIL_SMTP_APP_PASSWORD || '').trim();

  if (resendKey) {
    const fromEmail =
      (process.env.RESEND_FROM_EMAIL || '').trim() || 'DEEDOX <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend API error (${res.status}): ${errText}`);
    }
    const data = (await res.json()) as { id?: string };
    return { delivered: true, transport: 'resend', messageId: data.id };
  }

  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const info = await transporter.sendMail({
      from: `DEEDOX AI Dev Workspace <${gmailUser}>`,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    return { delivered: true, transport: 'gmail-smtp', messageId: info.messageId };
  }

  const setupNote =
    'Set GMAIL_SMTP_USER + GMAIL_SMTP_APP_PASSWORD (or RESEND_API_KEY) in deedox-control-plane/.env.local and Vercel env vars to deliver real inbox emails.';
  console.log(`[DEEDOX Mailer Fallback] To: ${input.to} | Subject: ${input.subject}`);
  console.log(`[DEEDOX Mailer Fallback] Text: ${input.text}`);
  console.log(`[DEEDOX Mailer Setup] ${setupNote}`);

  return {
    delivered: false,
    transport: 'console-fallback',
    setupNote,
  };
}
