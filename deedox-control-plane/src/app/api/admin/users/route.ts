import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

export async function GET() {
  const db = readLocalDb();
  return NextResponse.json({ users: db.users, quotaRules: db.quotaRules });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, uid, plan } = body as {
      action: 'set_plan' | 'reset_timer' | 'toggle_ban' | 'reset_judge_demos';
      uid?: string;
      plan?: 'free' | 'pro' | 'team';
    };

    const dateKey = new Date().toISOString().slice(0, 10);

    updateLocalDb((db) => {
      if (action === 'reset_judge_demos') {
        const proJudge = db.users.find((u) => u.email === 'judge.pro@deedox.site');
        const freeJudge = db.users.find((u) => u.email === 'judge.free@deedox.site');
        if (proJudge) {
          proJudge.plan = 'pro';
          proJudge.status = 'active';
          proJudge.usedMinutesToday = 0;
          delete db.userQuotas[`${proJudge.uid}_${dateKey}`];
        }
        if (freeJudge) {
          freeJudge.plan = 'free';
          freeJudge.status = 'active';
          freeJudge.usedMinutesToday = 0;
          delete db.userQuotas[`${freeJudge.uid}_${dateKey}`];
        }
        return;
      }

      if (!uid) return;
      const user = db.users.find((u) => u.uid === uid);
      if (!user) return;

      if (action === 'set_plan' && plan) {
        user.plan = plan;
      } else if (action === 'reset_timer') {
        user.usedMinutesToday = 0;
        delete db.userQuotas[`${uid}_${dateKey}`];
      } else if (action === 'toggle_ban') {
        user.status = user.status === 'banned' ? 'active' : 'banned';
      }
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Invalid user update' }, { status: 400 });
  }
}
