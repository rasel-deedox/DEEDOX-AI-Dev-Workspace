import { NextRequest, NextResponse } from 'next/server';
import { readLocalDb, updateLocalDb } from '@/lib/firebaseAdmin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const uid = String(body?.uid || '').trim();
    const plan = (body?.plan === 'pro' || body?.plan === 'team' ? body.plan : 'free') as
      | 'free'
      | 'pro'
      | 'team';
    const delta = Math.max(0, Number(body?.activeSecondsDelta) || 0);

    if (!uid) {
      return NextResponse.json({ error: 'uid is required' }, { status: 400 });
    }

    const db = readLocalDb();
    const userRecord = db.users.find((u) => u.uid === uid);
    if (userRecord && userRecord.status === 'banned') {
      return NextResponse.json({
        status: 'BANNED',
        allowed: false,
        reason: 'Account suspended by administrator.',
      });
    }

    const rule = db.quotaRules[plan] || db.quotaRules.free;
    const baseSeconds = rule.dailyBaseMinutes * 60;
    const cooldownSeconds = rule.cooldownMinutes * 60;
    const bonusSeconds = rule.postCooldownBonusMinutes * 60;

    const dateKey = new Date().toISOString().slice(0, 10);
    const key = `${uid}_${dateKey}`;
    const nowMs = Date.now();

    let responsePayload: Record<string, any> = {};

    updateLocalDb((draft) => {
      const existing = draft.userQuotas[key] || {
        id: key,
        uid,
        dateKey,
        usedSecondsToday: 0,
        cooldownStartedAt: null,
        bonusUnlockedToday: false,
        updatedAt: new Date(nowMs).toISOString(),
      };

      // Check active cooldown transition
      if (existing.cooldownStartedAt && !existing.bonusUnlockedToday) {
        const elapsedCooldown = Math.floor(
          (nowMs - new Date(existing.cooldownStartedAt).getTime()) / 1000
        );
        if (elapsedCooldown >= cooldownSeconds) {
          existing.bonusUnlockedToday = true;
          existing.cooldownStartedAt = null;
        } else {
          existing.updatedAt = new Date(nowMs).toISOString();
          draft.userQuotas[key] = existing;
          responsePayload = {
            status: 'COOLDOWN_LOCKED',
            allowed: false,
            cooldownRemainingSeconds: Math.max(0, cooldownSeconds - elapsedCooldown),
            usedSecondsToday: existing.usedSecondsToday,
          };
          return;
        }
      }

      existing.usedSecondsToday += delta;
      existing.updatedAt = new Date(nowMs).toISOString();

      // Also update user summary
      const u = draft.users.find((x) => x.uid === uid);
      if (u) {
        u.usedMinutesToday = Math.round(existing.usedSecondsToday / 60);
        u.lastSeenAt = existing.updatedAt;
      }

      if (existing.usedSecondsToday < baseSeconds) {
        draft.userQuotas[key] = existing;
        responsePayload = {
          status: 'ACTIVE',
          allowed: true,
          remainingSeconds: baseSeconds - existing.usedSecondsToday,
          usedSecondsToday: existing.usedSecondsToday,
        };
        return;
      }

      if (cooldownSeconds > 0 && !existing.bonusUnlockedToday) {
        existing.cooldownStartedAt = existing.cooldownStartedAt || new Date(nowMs).toISOString();
        draft.userQuotas[key] = existing;
        responsePayload = {
          status: 'COOLDOWN_LOCKED',
          allowed: false,
          cooldownRemainingSeconds: cooldownSeconds,
          usedSecondsToday: existing.usedSecondsToday,
        };
        return;
      }

      const totalAllowed = baseSeconds + bonusSeconds;
      if (existing.usedSecondsToday < totalAllowed) {
        draft.userQuotas[key] = existing;
        responsePayload = {
          status: 'BONUS_ACTIVE',
          allowed: true,
          remainingSeconds: totalAllowed - existing.usedSecondsToday,
          usedSecondsToday: existing.usedSecondsToday,
        };
        return;
      }

      draft.userQuotas[key] = existing;
      const tomorrow = new Date();
      tomorrow.setUTCHours(24, 0, 0, 0);
      responsePayload = {
        status: 'DAILY_EXHAUSTED',
        allowed: false,
        nextResetAt: tomorrow.toISOString(),
        usedSecondsToday: existing.usedSecondsToday,
      };
    });

    return NextResponse.json(responsePayload);
  } catch {
    return NextResponse.json({ error: 'Invalid heartbeat payload' }, { status: 400 });
  }
}
