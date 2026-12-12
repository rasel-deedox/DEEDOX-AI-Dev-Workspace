import http from 'http';
import crypto from 'crypto';
import { shell, BrowserWindow } from 'electron';

export interface GoogleOAuthResult {
  success: boolean;
  idToken?: string;
  accessToken?: string;
  error?: string;
}

const LOOPBACK_PORT = 48921;
const REDIRECT_URI = `http://127.0.0.1:${LOOPBACK_PORT}/oauth/callback`;

export function runSystemBrowserGoogleOAuth(
  clientId: string,
  mainWindow: BrowserWindow | null
): Promise<GoogleOAuthResult> {
  return new Promise((resolve) => {
    let settled = false;
    let timeoutHandle: NodeJS.Timeout | null = null;

    const finish = (res: GoogleOAuthResult) => {
      if (settled) return;
      settled = true;
      if (timeoutHandle) clearTimeout(timeoutHandle);
      try {
        server.close();
      } catch {
        // Ignore close errors
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
      resolve(res);
    };

    const nonce = crypto.randomBytes(16).toString('hex');

    const server = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url?.startsWith('/oauth/callback')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>DEEDOX Sign-In</title>
  <style>
    body { margin: 0; background: #030305; color: #EDEDED; font-family: Inter, system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; }
    .box { border: 1px solid rgba(255,255,255,0.08); background: #0A0A0F; padding: 28px 32px; border-radius: 16px; text-align: center; max-width: 360px; }
    .ok { color: #70E000; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
    .msg { color: #8A8F98; font-size: 12px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="box">
    <div id="title" class="ok">Completing sign-in...</div>
    <div id="msg" class="msg">Returning to DEEDOX AI Dev Workspace.</div>
  </div>
  <script>
    (async function () {
      const hash = window.location.hash ? window.location.hash.substring(1) : '';
      const params = new URLSearchParams(hash);
      const idToken = params.get('id_token');
      const accessToken = params.get('access_token');
      const error = params.get('error') || new URLSearchParams(window.location.search).get('error');
      await fetch('/oauth/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, accessToken, error })
      });
      if (error) {
        document.getElementById('title').textContent = 'Sign-in cancelled';
        document.getElementById('title').style.color = '#f87171';
        document.getElementById('msg').textContent = error;
      } else {
        document.getElementById('title').textContent = 'Signed in to DEEDOX';
        document.getElementById('msg').textContent = 'You can close this tab and return to the app.';
      }
    })();
  </script>
</body>
</html>`);
        return;
      }

      if (req.method === 'POST' && req.url === '/oauth/complete') {
        let raw = '';
        req.on('data', (chunk) => {
          raw += chunk;
        });
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{"ok":true}');
          try {
            const parsed = JSON.parse(raw);
            if (parsed.error || !parsed.idToken) {
              finish({
                success: false,
                error: parsed.error || 'No Google ID token returned',
              });
            } else {
              finish({
                success: true,
                idToken: parsed.idToken,
                accessToken: parsed.accessToken || undefined,
              });
            }
          } catch {
            finish({ success: false, error: 'Invalid OAuth callback payload' });
          }
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    server.on('error', (err: any) => {
      finish({ success: false, error: err?.message || 'Failed to start OAuth callback server' });
    });

    server.listen(LOOPBACK_PORT, '127.0.0.1', () => {
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
      authUrl.searchParams.set('response_type', 'id_token token');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('prompt', 'select_account');
      authUrl.searchParams.set('nonce', nonce);

      timeoutHandle = setTimeout(() => {
        finish({ success: false, error: 'Google sign-in timed out. Please try again.' });
      }, 180000);

      shell.openExternal(authUrl.toString());
    });
  });
}
