'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { UserAccount, QuotaRules } from '@/lib/types';
import { Search, RotateCcw, Ban, CheckCircle2 } from 'lucide-react';

export default function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [quotaRules, setQuotaRules] = useState<QuotaRules | null>(null);
  const [query, setQuery] = useState('');

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/admin/users', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
      setQuotaRules(data.quotaRules || null);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleAction = async (payload: Record<string, any>) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadUsers();
      showToast('Saved & Synced');
    }
  };

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.plan.toLowerCase().includes(q)
    );
  });

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Users &amp; Subscription Plans</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Instant tier overrides, daily timer resets, account ban controls, and judge demo reset
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAction({ action: 'reset_judge_demos' })}
            className="px-3.5 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Judge Demo Accounts</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search email, name, or plan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0A0A0F] border border-white/[0.08] text-xs text-white outline-none"
          />
        </div>

        {/* Users Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[10px] font-mono uppercase text-[#8A8F98]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Used Today</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((user) => {
                  const limit = quotaRules?.[user.plan]?.dailyBaseMinutes ?? 180;
                  return (
                    <tr key={user.uid} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{user.displayName}</div>
                        <div className="text-[11px] font-mono text-[#8A8F98]">{user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={user.plan} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={user.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-[#EDEDED]">
                        {user.usedMinutesToday}m / {limit}m
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {(['free', 'pro', 'team'] as const).map((tier) => (
                            <button
                              key={tier}
                              type="button"
                              onClick={() => handleAction({ action: 'set_plan', uid: user.uid, plan: tier })}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-mono font-semibold uppercase ${
                                user.plan === tier
                                  ? 'bg-[#70E000]/15 border-[#70E000]/35 text-[#70E000]'
                                  : 'border-white/[0.08] text-[#8A8F98] hover:text-white'
                              }`}
                            >
                              {tier}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => handleAction({ action: 'reset_timer', uid: user.uid })}
                            className="px-2 py-1 rounded-lg border border-white/[0.08] text-[10px] text-[#EDEDED] hover:bg-white/[0.06]"
                          >
                            Reset Timer
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction({ action: 'toggle_ban', uid: user.uid })}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 ${
                              user.status === 'banned'
                                ? 'border-[#70E000]/35 text-[#70E000]'
                                : 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                            }`}
                          >
                            {user.status === 'banned' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Unban</span>
                              </>
                            ) : (
                              <>
                                <Ban className="w-3 h-3" />
                                <span>Ban</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
