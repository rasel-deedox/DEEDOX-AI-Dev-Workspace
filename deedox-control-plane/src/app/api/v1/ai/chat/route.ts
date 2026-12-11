import { NextRequest, NextResponse } from 'next/server';
import { routeWithFallback, type ChatMessage } from '@/lib/fallbackRouter';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = (body?.messages || []) as ChatMessage[];
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'messages array is required' }, { status: 400 });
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
          'X-Active-Provider': res.activeProvider,
          'X-Fallback-Attempts': String(res.fallbackAttempts),
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'AI Gateway routing failed' },
      { status: 502 }
    );
  }
}
