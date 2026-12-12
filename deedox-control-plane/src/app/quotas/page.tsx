'use client';

import React, { useEffect, useState } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { useToast } from '@/components/ToastProvider';
import type { PricingPlansConfig, QuotaRules, TierQuotaRule } from '@/lib/types';
import { loadPricingPlansFromFirestore, savePricingPlansToFirestore } from '@/lib/firebaseClient';
import { Clock, Save, Play, DollarSign } from 'lucide-react';

export default function QuotasPage() {
  const { showToast } = useToast();
  const [rules, setRules] = useState<QuotaRules>({
    free: { dailyBaseMinutes: 180, cooldownMinutes: 30, postCooldownBonusMinutes: 60 },
    pro: { dailyBaseMinutes: 480, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
    team: { dailyBaseMinutes: 720, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
  });

  const [simTier, setSimTier] = useState<'free' | 'pro'>('free');
  const [simUsedMins, setSimUsedMins] = useState(175);
  const [pricing, setPricing] = useState<PricingPlansConfig>({
    free: {
      name: 'Free',
      priceLabel: '$0',
      features: ['Up to 5 project runs per session', 'Local Ollama AI & BYOK vault', '15 starter Marketplace skills'],
    },
    pro: {
      name: 'Pro Builder',
      priceLabel: '$12/mo',
      monthlyAmount: 12,
      features: ['Unlimited project runs', '7-Persona AI Roundtable', 'Full 424+ Marketplace unlocked', '100% Ad-Free'],
    },
    team: {
      name: 'Team',
      priceLabel: '$29/seat',
      monthlyAmount: 29,
      features: ['Everything in Pro Builder', 'Shared team skill & MCP registries', 'RBAC & audit logs'],
    },
  });

  useEffect(() => {
    fetch('/api/admin/quotas', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.quotaRules) setRules(d.quotaRules);
      })
      .catch(() => {});
    loadPricingPlansFromFirestore().then((p) => {
      if (p) setPricing(p);
    });
  }, []);

  const handleSavePricing = async () => {
    try {
      await savePricingPlansToFirestore(pricing);
      showToast('Pricing synced to all Desktop Apps');
    } catch (err: any) {
      showToast(err?.message || 'Connect Google Admin to save pricing to Firestore', 'error');
    }
  };

  const updateTierField = (
    tier: keyof QuotaRules,
    field: keyof TierQuotaRule,
    val: number
  ) => {
    setRules((prev) => ({
      ...prev,
      [tier]: { ...prev[tier], [field]: Math.max(0, val) },
    }));
  };

  const handleSave = async () => {
    const res = await fetch('/api/admin/quotas', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rules),
    });
    if (res.ok) showToast('Saved & Synced');
  };

  const activeRule = rules[simTier];
  let simState = 'ACTIVE';
  if (simUsedMins >= activeRule.dailyBaseMinutes + activeRule.postCooldownBonusMinutes) {
    simState = 'DAILY_EXHAUSTED';
  } else if (simUsedMins >= activeRule.dailyBaseMinutes) {
    simState = activeRule.cooldownMinutes > 0 ? 'COOLDOWN_LOCKED -> BONUS_ACTIVE' : 'DAILY_EXHAUSTED';
  }

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Dynamic Time-Quota &amp; Cooldown Engine</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Configure daily active usage minutes, cooldown locks, and post-cooldown bonus unlocks
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Quota Rules</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['free', 'pro', 'team'] as const).map((tier) => (
            <div key={tier} className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white uppercase">{tier} Tier</span>
                <Clock className="w-4 h-4 text-[#70E000]" />
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[11px] text-[#8A8F98] block mb-1">
                    Daily Active Limit (Minutes)
                  </label>
                  <input
                    type="number"
                    value={rules[tier].dailyBaseMinutes}
                    onChange={(e) => updateTierField(tier, 'dailyBaseMinutes', Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] font-mono text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#8A8F98] block mb-1">
                    Cooldown Lock Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    value={rules[tier].cooldownMinutes}
                    onChange={(e) => updateTierField(tier, 'cooldownMinutes', Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] font-mono text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#8A8F98] block mb-1">
                    Post-Cooldown Bonus Unlock (Minutes)
                  </label>
                  <input
                    type="number"
                    value={rules[tier].postCooldownBonusMinutes}
                    onChange={(e) =>
                      updateTierField(tier, 'postCooldownBonusMinutes', Number(e.target.value))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] font-mono text-white outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Quota Timeline Simulator */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4 text-[#6B3CFF]" />
              <span className="text-xs font-bold text-white">Quota Timeline Simulator</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSimTier('free')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                  simTier === 'free'
                    ? 'bg-[#70E000]/15 border-[#70E000]/40 text-[#70E000]'
                    : 'border-white/[0.08] text-[#8A8F98]'
                }`}
              >
                Free ({rules.free.dailyBaseMinutes}m -&gt; {rules.free.cooldownMinutes}m lock -&gt; +{rules.free.postCooldownBonusMinutes}m)
              </button>
              <button
                type="button"
                onClick={() => setSimTier('pro')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                  simTier === 'pro'
                    ? 'bg-[#6B3CFF]/20 border-[#6B3CFF]/40 text-white'
                    : 'border-white/[0.08] text-[#8A8F98]'
                }`}
              >
                Pro ({rules.pro.dailyBaseMinutes}m)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-[#8A8F98]">Simulated Used Minutes Today: {simUsedMins}m</span>
              <span className="text-[#70E000] font-bold">State: {simState}</span>
            </div>
            <input
              type="range"
              min={0}
              max={rules.free.dailyBaseMinutes + rules.free.postCooldownBonusMinutes + 60}
              value={simUsedMins}
              onChange={(e) => setSimUsedMins(Number(e.target.value))}
              className="w-full accent-[#70E000]"
            />
          </div>
        </div>

        {/* Live Pricing & Plan Editor */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#70E000]" />
              <div>
                <div className="text-xs font-bold text-white">Live Pricing &amp; Plan Editor</div>
                <div className="text-[11px] text-[#8A8F98]">
                  Updates Desktop App Subscription &amp; Pricing modal in real time via Firestore
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSavePricing()}
              className="px-3.5 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save &amp; Broadcast Pricing</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['free', 'pro', 'team'] as const).map((tierKey) => (
              <div key={tierKey} className="p-4 rounded-xl bg-[#030305] border border-white/[0.08] space-y-2.5">
                <div className="text-[11px] font-mono uppercase text-[#70E000] font-bold">{tierKey} Plan</div>
                <input
                  type="text"
                  value={pricing[tierKey].name}
                  onChange={(e) =>
                    setPricing((prev) => ({
                      ...prev,
                      [tierKey]: { ...prev[tierKey], name: e.target.value },
                    }))
                  }
                  placeholder="Plan Name"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0A0F] border border-white/[0.08] text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={pricing[tierKey].priceLabel}
                  onChange={(e) =>
                    setPricing((prev) => ({
                      ...prev,
                      [tierKey]: { ...prev[tierKey], priceLabel: e.target.value },
                    }))
                  }
                  placeholder="Price Label (e.g. $12/mo)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0A0F] border border-white/[0.08] text-xs font-mono text-white outline-none"
                />
                <textarea
                  rows={3}
                  value={pricing[tierKey].features.join('\n')}
                  onChange={(e) =>
                    setPricing((prev) => ({
                      ...prev,
                      [tierKey]: {
                        ...prev[tierKey],
                        features: e.target.value.split('\n').filter((x) => x.trim().length > 0),
                      },
                    }))
                  }
                  placeholder="One feature per line"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0A0A0F] border border-white/[0.08] text-[11px] text-[#EDEDED] outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
