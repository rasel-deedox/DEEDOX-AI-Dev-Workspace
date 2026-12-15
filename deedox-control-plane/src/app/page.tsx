'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { AdminSecurityPanel } from '@/components/AdminSecurityPanel';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { GlobalFlags } from '@/lib/types';
import {
  subscribeToLiveUsers,
  subscribeToLiveOrdersCount,
  subscribeToGlobalFlagsAdmin,
  syncGlobalFlagsToFirestore,
  type LiveUserAccount,
} from '@/lib/firebaseClient';
import {
  Power,
  ShieldCheck,
  Megaphone,
  Users,
  TrendingUp,
  Cpu,
  Activity,
  DollarSign,
  Eye,
  RefreshCw,
  Wifi,
} from 'lucide-react';

interface OverviewData {
  flags: GlobalFlags;
  kpis: {
    totalUsers: number;
    freeUsers: number;
    proUsers: number;
    teamUsers: number;
    conversionPct: number;
    healthyKeys: number;
    totalEnabledKeys: number;
    totalProjectRunsToday: number;
    totalAdImpressions: number;
    projectedMrr: number;
  };
  adBreakdown: Array<{ id: string; title: string; impressions: number; clicks: number }>;
}

export default function OverviewPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<OverviewData | null>(null);
  const [liveFlags, setLiveFlags] = useState<Partial<GlobalFlags>>({});
  const [liveUsers, setLiveUsers] = useState<LiveUserAccount[] | null>(null);
  const [liveOrdersCount, setLiveOrdersCount] = useState<number | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const fetchOverview = useCallback(async () => {
    const res = await fetch('/api/admin/overview', { cache: 'no-store' });
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview, refreshTick]);

  useEffect(() => {
    const unsubUsers = subscribeToLiveUsers(
      (list) => setLiveUsers(list),
      () => setLiveUsers(null)
    );
    const unsubOrders = subscribeToLiveOrdersCount((count) => setLiveOrdersCount(count));
    const unsubFlags = subscribeToGlobalFlagsAdmin((f) => setLiveFlags(f));
    return () => {
      unsubUsers();
      unsubOrders();
      unsubFlags();
    };
  }, [refreshTick]);

  const toggleFlag = async (key: keyof GlobalFlags, nextVal: boolean) => {
    setLiveFlags((prev) => ({ ...prev, [key]: nextVal }));
    setData((prev) => (prev ? { ...prev, flags: { ...prev.flags, [key]: nextVal } } : prev));
    try {
      await syncGlobalFlagsToFirestore({ [key]: nextVal });
      if (key === 'demoAiEnabled') {
        await fetch('/api/admin/cloudflare-gateway', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: 'demo_ai', enabled: nextVal }),
        });
      }
      const res = await fetch('/api/v1/client-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: nextVal }),
      });
      if (res.ok) {
        showToast('Saved & Synced');
      } else {
        showToast('Synced to Firestore');
      }
    } catch {
      showToast('Failed to update flag', 'error');
    }
  };

  const flags = data?.flags ? { ...data.flags, ...liveFlags } : undefined;
  const baseKpis = data?.kpis;
  const kpis = baseKpis
    ? liveUsers
      ? (() => {
          const totalUsers = liveUsers.length;
          const freeUsers = liveUsers.filter((u) => u.plan === 'free').length;
          const proUsers = liveUsers.filter((u) => u.plan === 'pro').length;
          const teamUsers = liveUsers.filter((u) => u.plan === 'team').length;
          const paidUsers = proUsers + teamUsers;
          return {
            ...baseKpis,
            totalUsers,
            freeUsers,
            proUsers,
            teamUsers,
            conversionPct: totalUsers > 0 ? Math.round((paidUsers / totalUsers) * 100) : 0,
            projectedMrr: proUsers * 12 + teamUsers * 29,
            totalProjectRunsToday:
              liveOrdersCount !== null ? liveOrdersCount : baseKpis.totalProjectRunsToday,
          };
        })()
      : baseKpis
    : undefined;
  const maxImpressions = Math.max(1, ...(data?.adBreakdown.map((a) => a.impressions) || [1]));

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Command Overview</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Remote kill-switches, monetization telemetry, and live desktop config broadcast
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono inline-flex items-center gap-2 ${
                liveUsers
                  ? 'bg-[#70E000]/10 border-[#70E000]/30 text-[#70E000]'
                  : 'bg-white/[0.04] border-white/[0.08] text-[#8A8F98]'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>
                {liveUsers ? `Firebase Live | ${liveUsers.length} Users Synced` : 'Local Telemetry'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="px-3 py-1.5 rounded-xl border border-white/[0.08] bg-[#0A0A0F] text-xs text-[#EDEDED] hover:bg-white/[0.06] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Live Data</span>
            </button>
            <StatusBadge status="LIVE" />
          </div>
        </div>

        {/* Top Master Switches */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Switch 1 */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#70E000]/10 border border-[#70E000]/30 flex items-center justify-center">
                  <Power className="w-4 h-4 text-[#70E000]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Master Demo Kill-Switch</div>
                  <div className="text-[11px] font-mono text-[#8A8F98]">demoFeaturesEnabled</div>
                </div>
              </div>
              <StatusBadge status={flags?.demoFeaturesEnabled ? 'ACTIVE' : 'DISABLED'} />
            </div>
            <p className="text-xs text-[#8A8F98]">
              Turning OFF signals all desktop clients to hide MVP demo controls and sandbox checkout prompts.
            </p>
            <button
              type="button"
              onClick={() => toggleFlag('demoFeaturesEnabled', !flags?.demoFeaturesEnabled)}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                flags?.demoFeaturesEnabled
                  ? 'bg-[#70E000] text-[#030305] border-[#70E000]'
                  : 'bg-white/[0.04] text-[#EDEDED] border-white/[0.08] hover:bg-white/[0.08]'
              }`}
            >
              {flags?.demoFeaturesEnabled ? 'Demo Features: ON' : 'Demo Features: OFF'}
            </button>
          </div>

          {/* Switch 2 */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#6B3CFF]/15 border border-[#6B3CFF]/35 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-[#A98BFF]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Monetization &amp; Quotas</div>
                  <div className="text-[11px] font-mono text-[#8A8F98]">monetizationEnforcement</div>
                </div>
              </div>
              <StatusBadge status={flags?.monetizationEnforcement ? 'ACTIVE' : 'DISABLED'} />
            </div>
            <p className="text-xs text-[#8A8F98]">
              Enforces Free vs. Pro daily minute quotas, cooldown locks, and Marketplace soft-gating.
            </p>
            <button
              type="button"
              onClick={() => toggleFlag('monetizationEnforcement', !flags?.monetizationEnforcement)}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                flags?.monetizationEnforcement
                  ? 'bg-[#6B3CFF] text-white border-[#6B3CFF]'
                  : 'bg-white/[0.04] text-[#EDEDED] border-white/[0.08] hover:bg-white/[0.08]'
              }`}
            >
              {flags?.monetizationEnforcement ? 'Enforcement: ON' : 'Enforcement: OFF'}
            </button>
          </div>

          {/* Switch 3 */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/[0.12] flex items-center justify-center">
                  <Megaphone className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Contextual Ads Broadcast</div>
                  <div className="text-[11px] font-mono text-[#8A8F98]">contextualAdsEnabled</div>
                </div>
              </div>
              <StatusBadge status={flags?.contextualAdsEnabled ? 'LIVE' : 'PAUSED'} />
            </div>
            <p className="text-xs text-[#8A8F98]">
              Controls whether active sponsor banners broadcast across Free-tier desktop workspaces.
            </p>
            <button
              type="button"
              onClick={() => toggleFlag('contextualAdsEnabled', !flags?.contextualAdsEnabled)}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                flags?.contextualAdsEnabled
                  ? 'bg-[#70E000] text-[#030305] border-[#70E000]'
                  : 'bg-white/[0.04] text-[#EDEDED] border-white/[0.08] hover:bg-white/[0.08]'
              }`}
            >
              {flags?.contextualAdsEnabled ? 'Ads Broadcast: ON' : 'Ads Broadcast: OFF'}
            </button>
          </div>

          {/* Switch 4: Auto-Approve Purchases */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#70E000]/10 border border-[#70E000]/30 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-[#70E000]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Auto-Approve Purchases</div>
                  <div className="text-[11px] font-mono text-[#8A8F98]">autoApprovePurchases</div>
                </div>
              </div>
              <StatusBadge status={flags?.autoApprovePurchases !== false ? 'ACTIVE' : 'PAUSED'} />
            </div>
            <p className="text-xs text-[#8A8F98]">
              When ON, checkout upgrades Pro immediately. When OFF, orders wait in the Admin Approval Queue.
            </p>
            <button
              type="button"
              onClick={() => toggleFlag('autoApprovePurchases', !(flags?.autoApprovePurchases !== false))}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                flags?.autoApprovePurchases !== false
                  ? 'bg-[#70E000] text-[#030305] border-[#70E000]'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
              }`}
            >
              {flags?.autoApprovePurchases !== false ? 'Auto-Approve: ON' : 'Manual Approval: ON'}
            </button>
          </div>

          {/* Switch 5: Website Demo Live AI */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#70E000]/10 border border-[#70E000]/30 flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-[#70E000]" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Website Demo Live AI</div>
                  <div className="text-[11px] font-mono text-[#8A8F98]">demoAiEnabled</div>
                </div>
              </div>
              <StatusBadge status={flags?.demoAiEnabled !== false ? 'LIVE' : 'PAUSED'} />
            </div>
            <p className="text-xs text-[#8A8F98]">
              Controls public /v1/demo-chat AI inference on the Website Live Demo via Edge KV.
            </p>
            <button
              type="button"
              onClick={() => toggleFlag('demoAiEnabled', !(flags?.demoAiEnabled !== false))}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                flags?.demoAiEnabled !== false
                  ? 'bg-[#70E000] text-[#030305] border-[#70E000]'
                  : 'bg-white/[0.04] text-[#EDEDED] border-white/[0.08] hover:bg-white/[0.08]'
              }`}
            >
              {flags?.demoAiEnabled !== false ? 'Demo Live AI: ON' : 'Demo Live AI: OFF'}
            </button>
          </div>
        </div>

        {/* Executive KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>Registered Users</span>
              <Users className="w-3.5 h-3.5" />
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-2">{kpis?.totalUsers ?? 0}</div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>Pro Conversion</span>
              <TrendingUp className="w-3.5 h-3.5 text-[#70E000]" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#70E000] mt-2">{kpis?.conversionPct ?? 0}%</div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>AI Gateway</span>
              <Cpu className="w-3.5 h-3.5 text-[#6B3CFF]" />
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-2">
              {kpis?.healthyKeys ?? 0}/{kpis?.totalEnabledKeys ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>Runs Today</span>
              <Activity className="w-3.5 h-3.5" />
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-2">{kpis?.totalProjectRunsToday ?? 0}</div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>Ad Impressions</span>
              <Eye className="w-3.5 h-3.5" />
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-2">
              {(kpis?.totalAdImpressions ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F] p-4">
            <div className="flex items-center justify-between text-[#8A8F98] text-[11px]">
              <span>Projected MRR</span>
              <DollarSign className="w-3.5 h-3.5 text-[#70E000]" />
            </div>
            <div className="text-2xl font-bold font-mono text-white mt-2">${kpis?.projectedMrr ?? 0}</div>
          </div>
        </div>

        {/* Visual Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Free vs Pro Distribution */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
                Free vs. Pro User Distribution
              </h2>
              <span className="text-[11px] font-mono text-[#70E000]">Live Telemetry</span>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Free Tier', count: kpis?.freeUsers ?? 0, color: 'bg-white/70' },
                { label: 'Pro Builder ($12/mo)', count: kpis?.proUsers ?? 0, color: 'bg-[#70E000]' },
                { label: 'Team ($29/seat)', count: kpis?.teamUsers ?? 0, color: 'bg-[#6B3CFF]' },
              ].map((row) => {
                const pct = kpis && kpis.totalUsers > 0 ? Math.round((row.count / kpis.totalUsers) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#EDEDED]">{row.label}</span>
                      <span className="font-mono text-[#8A8F98]">{row.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Ad Impressions Chart */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
                Ad Impressions by Campaign
              </h2>
              <span className="text-[11px] font-mono text-[#8A8F98]">24h Window</span>
            </div>
            <div className="space-y-3">
              {(data?.adBreakdown || []).map((ad) => {
                const pct = Math.round((ad.impressions / maxImpressions) * 100);
                return (
                  <div key={ad.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#EDEDED] truncate pr-2">{ad.title}</span>
                      <span className="font-mono text-[#8A8F98] shrink-0">
                        {ad.impressions.toLocaleString()} imp / {ad.clicks} clicks
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
                      <div className="h-full rounded-full bg-[#6B3CFF]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Admin Security & Credentials */}
        <AdminSecurityPanel />
      </div>
    </AdminGuard>
  );
}
