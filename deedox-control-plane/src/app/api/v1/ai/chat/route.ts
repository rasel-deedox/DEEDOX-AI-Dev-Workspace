import { NextRequest, NextResponse } from 'next/server';
import { routeWithFallback, type ChatMessage } from '@/lib/fallbackRouter';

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
    const messages = (body?.messages || []) as ChatMessage[];
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: 'messages array is required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const cfUrl = (process.env.CLOUDFLARE_GATEWAY_URL || '').replace(/\/+$/, '');
    const cfToken = process.env.CLOUDFLARE_ADMIN_TOKEN || '';

    if (cfUrl && cfToken && !body?.simulatePrimaryFailure) {
      try {
        const cfRes = await fetch(`${cfUrl}/v1/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Token': cfToken,
          },
          body: JSON.stringify({ messages }),
        });
        if (cfRes.ok) {
          const cfData = await cfRes.json();
          return NextResponse.json(
            {
              reply: cfData.reply,
              provider: cfData.activeKeyLabel || 'cloudflare-gateway',
              model: cfData.model || 'openrouter/free',
              fallbackAttempts: cfData.failoverHops || 0,
            },
            {
              headers: {
                ...CORS_HEADERS,
                'X-Active-Provider': cfData.activeKeyLabel || 'cloudflare-gateway',
                'X-Fallback-Attempts': String(cfData.failoverHops || 0),
              },
            }
          );
        }
      } catch {
        // Fall back to local router if Cloudflare Worker is unreachable
      }
    }

    const res = await routeWithFallback(messages, {
      simulatePrimaryFailure: Boolean(body?.simulatePrimaryFailure),
    });

    return NextResponse.json(
      {
        reply: res.reply,
        provider: res.activeProvider,
        model: res.activeModel,
        fallbackAttempts: res.fallbackAttempts,
        failoverTrail: res.failoverTrail,
      },
      {
        headers: {
          ...CORS_HEADERS,
          'X-Active-Provider': res.activeProvider,
          'X-Fallback-Attempts': String(res.fallbackAttempts),
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'AI Gateway routing failed' },
      { status: 502, headers: CORS_HEADERS }
    );
  }
}
