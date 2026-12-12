'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { OrderRecord, QuotaRules } from '@/lib/types';
import {
  subscribeToLiveUsers,
  subscribeToLiveOrders,
  approveOrRejectOrder,
  updateFirestoreUser,
  signInAdminWithGoogle,
  type LiveUserAccount,
} from '@/lib/firebaseClient';
import { Search, RotateCcw, Ban, CheckCircle2, RefreshCw, Wifi, ShieldAlert } from 'lucide-react';

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<LiveUserAccount[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [quotaRules, setQuotaRules] = useState<QuotaRules | null>(null);
  const [query, setQuery] = useState('');
  const [firestoreLive, setFirestoreLive] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadFallbackUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setQuotaRules(data.quotaRules || null);
        if (!firestoreLive) {
          setUsers(data.users || []);
        }
      }
    } catch {
      // Ignore fallback fetch errors
    }
  }, [firestoreLive]);

  useEffect(() => {
    void loadFallbackUsers();
  }, [loadFallbackUsers]);

  useEffect(() => {
    const unsub = subscribeToLiveUsers(
      (liveList) => {
        setUsers(liveList);
        setFirestoreLive(true);
        setFirestoreError(null);
      },
      (errCode) => {
        setFirestoreLive(false);
        setFirestoreError(errCode);
      }
    );
    const unsubOrders = subscribeToLiveOrders((list) => setOrders(list));
    return () => {
      unsub();
      unsubOrders();
    };
  }, [refreshTick]);

  const handleOrderDecision = async (order: OrderRecord, action: 'approve' | 'reject') => {
    try {
      await approveOrRejectOrder(order.orderId, order.uid, order.planPurchased, action);
      showToast(action === 'approve' ? 'Order approved & Pro activated' : 'Order rejected');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update order', 'error');
    }
  };

  const handleConnectGoogleAdmin = async () => {
    try {
      await signInAdminWithGoogle();
      setRefreshTick((t) => t + 1);
      showToast('Connected to Live Firestore');
    } catch (err: any) {
      showToast(err?.message || 'Google Admin sign-in failed', 'error');
    }
  };

  const handleAction = async (payload: {
    action: 'set_plan' | 'reset_timer' | 'toggle_ban' | 'reset_judge_demos';
    uid?: string;
    plan?: 'free' | 'pro' | 'team';
    currentStatus?: 'active' | 'banned';
  }) => {
    let firestoreUpdated = false;
    try {
      if (firestoreLive) {
        if (payload.action === 'reset_judge_demos') {
          await Promise.all([
            updateFirestoreUser('judge-demo-pro-2026', {
              plan: 'pro',
              status: 'active',
              usedMinutesToday: 0,
              subscriptionStatus: 'active',
            }),
            updateFirestoreUser('judge-demo-free-2026', {
              plan: 'free',
              status: 'active',
              usedMinutesToday: 0,
              subscriptionStatus: 'none',
            }),
          ]);
          firestoreUpdated = true;
        } else if (payload.uid) {
          if (payload.action === 'set_plan' && payload.plan) {
            await updateFirestoreUser(payload.uid, {
              plan: payload.plan,
              subscriptionStatus: payload.plan === 'free' ? 'none' : 'active',
            });
            firestoreUpdated = true;
          } else if (payload.action === 'reset_timer') {
            await updateFirestoreUser(payload.uid, { usedMinutesToday: 0 });
            firestoreUpdated = true;
          } else if (payload.action === 'toggle_ban') {
            const nextStatus = payload.currentStatus === 'banned' ? 'active' : 'banned';
            await updateFirestoreUser(payload.uid, { status: nextStatus });
            firestoreUpdated = true;
          }
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Firestore update failed', 'error');
    }

    try {
      await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Non-blocking local mirror
    }

    if (firestoreUpdated) {
      showToast('Updated in Firestore');
    } else {
      await loadFallbackUsers();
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
              Live Firestore user stream, instant tier overrides, online status, and ban controls
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono inline-flex items-center gap-2 ${
                firestoreLive
                  ? 'bg-[#70E000]/10 border-[#70E000]/30 text-[#70E000]'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>
                {firestoreLive
                  ? `Firebase Live | ${users.length} Users Synced`
                  : `Local Fallback${firestoreError ? ` (${firestoreError})` : ''}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="px-3 py-2 rounded-xl border border-white/[0.08] bg-[#0A0A0F] text-xs text-[#EDEDED] hover:bg-white/[0.06] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Live Data</span>
            </button>
            <button
              type="button"
              onClick={() => handleAction({ action: 'reset_judge_demos' })}
              className="px-3.5 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Judge Demo Accounts</span>
            </button>
          </div>
        </div>

        {!firestoreLive && (
          <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Live Firestore requires an authorized Google Admin session (`rasel@deedox.site`, `deedoxteam@gmail.com`, `deedox.lab@gmail.com`, or `galaxy.ox.ck@gmail.com`).
              </span>
            </div>
            <button
              type="button"
              onClick={handleConnectGoogleAdmin}
              className="px-3.5 py-1.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-100 shrink-0"
            >
              Connect Google Admin for Live Firestore
            </button>
          </div>
        )}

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
                  <th className="px-4 py-3">Presence &amp; Last Login</th>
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
                        <div className="flex items-center gap-2.5">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt={user.displayName}
                              className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#70E000]/15 border border-[#70E000]/30 flex items-center justify-center text-xs font-bold text-[#70E000] shrink-0">
                              {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{user.displayName}</div>
                            <div className="text-[11px] font-mono text-[#8A8F98] truncate">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              user.isOnline ? 'bg-[#70E000] animate-pulse' : 'bg-zinc-600'
                            }`}
                          />
                          <span className={user.isOnline ? 'text-[#70E000]' : 'text-[#8A8F98]'}>
                            {user.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-[#686870] mt-0.5">
                          Login: {formatTimestamp(user.lastLoginAt)}
                        </div>
                        <div className="text-[10px] font-mono text-[#686870]">
                          Seen: {formatTimestamp(user.lastSeenAt)}
                        </div>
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
                            onClick={() =>
                              handleAction({
                                action: 'toggle_ban',
                                uid: user.uid,
                                currentStatus: user.status,
                              })
                            }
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

        {/* Orders & Approvals Queue */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-white">Orders &amp; Approvals Queue</div>
              <div className="text-[11px] text-[#8A8F98]">
                Approve pending purchases to unlock Pro in the Desktop App in real time
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#70E000]">{orders.length} orders</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[10px] font-mono uppercase text-[#8A8F98]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Plan / Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#8A8F98]">
                      No orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.orderId} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-[#EDEDED]">
                        <div>{order.orderId}</div>
                        <div className="text-[10px] text-[#8A8F98]">{formatTimestamp(order.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{order.displayName || 'Builder'}</div>
                        <div className="text-[11px] font-mono text-[#8A8F98]">{order.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#EDEDED]">
                        {order.planPurchased.toUpperCase()} ({order.amount})
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          status={
                            order.status === 'COMPLETED'
                              ? 'ACTIVE'
                              : order.status === 'PENDING_APPROVAL'
                              ? 'COOLDOWN'
                              : 'BANNED'
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {order.status === 'PENDING_APPROVAL' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOrderDecision(order, 'approve')}
                              className="px-2.5 py-1 rounded-lg bg-[#70E000] text-[#030305] text-[10px] font-bold hover:brightness-110"
                            >
                              Approve &amp; Activate Pro
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleOrderDecision(order, 'reject')}
                              className="px-2.5 py-1 rounded-lg border border-red-500/30 text-red-400 text-[10px] font-semibold hover:bg-red-500/10"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono text-[#8A8F98]">{order.status}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
