'use client';

import React, { useEffect, useState } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { useToast } from '@/components/ToastProvider';
import type { QuotaRules, TierQuotaRule } from '@/lib/types';
import { Clock, Save, Play } from 'lucide-react';

export default function QuotasPage() {
  const { showToast } = useToast();
  const [rules, setRules] = useState<QuotaRules>({
    free: { dailyBaseMinutes: 180, cooldownMinutes: 30, postCooldownBonusMinutes: 60 },
    pro: { dailyBaseMinutes: 480, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
    team: { dailyBaseMinutes: 720, cooldownMinutes: 0, postCooldownBonusMinutes: 0 },
  });

  const [simTier, setSimTier] = useState<'free' | 'pro'>('free');
  const [simUsedMins, setSimUsedMins] = useState(175);

  useEffect(() => {
    fetch('/api/admin/quotas', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.quotaRules) setRules(d.quotaRules);
      })
      .catch(() => {});
  }, []);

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
      </div>
    </AdminGuard>
  );
}
