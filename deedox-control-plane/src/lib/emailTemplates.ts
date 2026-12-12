const LOGO_URL =
  process.env.DEEDOX_EMAIL_LOGO_URL ||
  'https://deedox-control-plane.vercel.app/logo.png';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildOtpEmailHtml(otpCode: string): string {
  const safeCode = escapeHtml(otpCode.trim());
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DEEDOX Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#050505;color:#F4F4F6;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#050505;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#111116;border:1px solid rgba(255,255,255,0.10);border-radius:16px;overflow:hidden;">
          <tr>
            <td align="center" style="padding:32px 32px 20px 32px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <img src="${LOGO_URL}" alt="DEEDOX" height="44" style="display:block;height:44px;width:auto;margin:0 auto 12px auto;" />
              <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;letter-spacing:2.4px;color:#A1A1AA;text-transform:uppercase;">
                DEEDOX AI DEV WORKSPACE
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;line-height:28px;font-weight:600;color:#FFFFFF;text-align:center;">
                Confirm your email address
              </h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:22px;color:#B4B4BE;text-align:center;">
                Welcome to DEEDOX. Use the verification code below to confirm your email address and activate your workspace account.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="background-color:#0D0D12;border:1px solid #70E000;border-radius:12px;padding:22px 16px;">
                    <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;line-height:40px;font-weight:700;letter-spacing:8px;color:#70E000;">
                      ${safeCode}
                    </div>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:19px;color:#8E8E98;text-align:center;">
                This code expires in 10 minutes. If you did not request this, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#0B0B0F;border-top:1px solid rgba(255,255,255,0.08);text-align:center;font-size:12px;line-height:18px;color:#8E8E98;">
              <a href="https://deedox.site" style="color:#70E000;text-decoration:none;font-weight:500;">Explore Workspace: deedox.site</a>
              <span style="color:#52525B;padding:0 8px;">|</span>
              <a href="https://deedoxstudio.com" style="color:#D4D4D8;text-decoration:none;">Created by DEEDOX Studio: deedoxstudio.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmailHtml(displayName?: string): string {
  const safeName = escapeHtml((displayName || '').trim() || 'Builder');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to DEEDOX AI Dev Workspace</title>
</head>
<body style="margin:0;padding:0;background-color:#050505;color:#F4F4F6;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#050505;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#111116;border:1px solid rgba(255,255,255,0.10);border-radius:16px;overflow:hidden;">
          <tr>
            <td align="center" style="padding:34px 32px 24px 32px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <img src="${LOGO_URL}" alt="DEEDOX" height="44" style="display:block;height:44px;width:auto;margin:0 auto 14px auto;" />
              <div style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:rgba(112,224,0,0.12);border:1px solid rgba(112,224,0,0.40);font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;font-weight:600;letter-spacing:1.6px;color:#70E000;text-transform:uppercase;">
                OFFICIAL MEMBER ACCESS
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 14px 0;font-size:22px;line-height:30px;font-weight:600;color:#FFFFFF;">
                Hi ${safeName},
              </h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:23px;color:#C4C4CE;">
                You are now officially a member of the DEEDOX AI Dev Workspace ecosystem. Starting today, you have a unified, local-first command center built to organize, run, debug, and ship your software projects faster without leaving your flow.
              </p>

              <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;letter-spacing:1.6px;color:#8E8E98;text-transform:uppercase;margin:0 0 12px 0;">
                WHAT YOU CAN DO TODAY
              </div>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px 0;">
                <tr>
                  <td style="background-color:#0D0D12;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px 18px;">
                    <div style="font-size:14px;font-weight:600;color:#FFFFFF;margin:0 0 4px 0;">
                      1. Deep Drive AutoScan &amp; Smart Terminal
                    </div>
                    <div style="font-size:13px;line-height:20px;color:#A1A1AA;">
                      Automatically detect all local development projects, resolve port conflicts, and preview live builds inside one workspace.
                    </div>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px 0;">
                <tr>
                  <td style="background-color:#0D0D12;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px 18px;">
                    <div style="font-size:14px;font-weight:600;color:#FFFFFF;margin:0 0 4px 0;">
                      2. 7-Persona AI Roundtable &amp; Self-Healing AST
                    </div>
                    <div style="font-size:13px;line-height:20px;color:#A1A1AA;">
                      Collaborate with Architect, Security, Frontend, Backend, QA, and DevOps AI specialists to diagnose terminal errors and apply 1-click code fixes.
                    </div>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 28px 0;">
                <tr>
                  <td style="background-color:#0D0D12;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px 18px;">
                    <div style="font-size:14px;font-weight:600;color:#FFFFFF;margin:0 0 4px 0;">
                      3. Real-Time AI Marketplace &amp; Local Privacy
                    </div>
                    <div style="font-size:13px;line-height:20px;color:#A1A1AA;">
                      Install ready-to-use .md Skills, MCP tools, and custom agents in one click while keeping your source code private on your machine.
                    </div>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="padding:4px 0 8px 0;">
                    <a href="https://deedox.site" style="display:inline-block;background-color:#70E000;color:#050505;font-size:14px;font-weight:700;text-decoration:none;padding:13px 28px;border-radius:10px;">
                      Open DEEDOX Ecosystem
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 32px;background-color:#0B0B0F;border-top:1px solid rgba(255,255,255,0.08);font-size:12px;line-height:20px;color:#9CA3AF;">
              <div style="margin:0 0 6px 0;">
                <strong style="color:#E4E4E7;">Platform &amp; Docs:</strong>
                <a href="https://deedox.site" style="color:#70E000;text-decoration:none;">https://deedox.site</a>
              </div>
              <div style="margin:0 0 6px 0;">
                <strong style="color:#E4E4E7;">Web Workspace &amp; Downloads:</strong>
                <a href="https://deedox-ai-devworkspace.vercel.app" style="color:#70E000;text-decoration:none;">https://deedox-ai-devworkspace.vercel.app</a>
              </div>
              <div style="margin:0 0 12px 0;">
                <strong style="color:#E4E4E7;">Created &amp; Engineered by:</strong>
                <a href="https://deedoxstudio.com" style="color:#FFFFFF;text-decoration:none;font-weight:600;">DEEDOX Studio</a>
                <span style="color:#A1A1AA;"> - Custom AI Systems, Web Platforms &amp; Product Engineering.</span>
              </div>
              <div style="color:#71717A;font-size:11px;">
                &copy; 2026 DEEDOX. Built for builders.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
