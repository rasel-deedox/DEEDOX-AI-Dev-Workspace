import { NextResponse } from 'next/server';
import { readLocalDb } from '@/lib/firebaseAdmin';

export async function GET() {
  const db = readLocalDb();
  const totalUsers = db.users.length;
  const freeUsers = db.users.filter((u) => u.plan === 'free').length;
  const proUsers = db.users.filter((u) => u.plan === 'pro').length;
  const teamUsers = db.users.filter((u) => u.plan === 'team').length;
  const paidUsers = proUsers + teamUsers;
  const conversionPct = totalUsers > 0 ? Math.round((paidUsers / totalUsers) * 100) : 0;

  const healthyKeys = db.apiKeys.filter((k) => k.enabled && k.status === 'HEALTHY').length;
  const totalEnabledKeys = db.apiKeys.filter((k) => k.enabled).length;
  const totalAdImpressions = db.ads.reduce((sum, a) => sum + (a.impressions || 0), 0);
  const totalProjectRunsToday = Object.keys(db.userQuotas).length * 3 + db.users.length * 4;
  const projectedMrr = proUsers * 12 + teamUsers * 29;

  return NextResponse.json({
    flags: db.flags,
    kpis: {
      totalUsers,
      freeUsers,
      proUsers,
      teamUsers,
      conversionPct,
      healthyKeys,
      totalEnabledKeys,
      totalProjectRunsToday,
      totalAdImpressions,
      projectedMrr,
    },
    adBreakdown: db.ads.map((a) => ({
      id: a.id,
      title: a.title,
      impressions: a.impressions,
      clicks: a.clicks,
    })),
  });
}
