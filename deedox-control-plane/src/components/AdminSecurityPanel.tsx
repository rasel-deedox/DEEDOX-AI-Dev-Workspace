'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, User, Save, Loader2, ShieldCheck } from 'lucide-react';
import { useToast } from './ToastProvider';

export function AdminSecurityPanel() {
  const { showToast } = useToast();
  const [adminId, setAdminId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [updatedMeta, setUpdatedMeta] = useState<{
    updatedAt?: string;
    updatedBy?: string;
    isCustom?: boolean;
  }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/credentials', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.adminId) setAdminId(data.adminId);
        setUpdatedMeta({
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy,
          isCustom: data.isCustom,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/auth/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newAdminId: adminId.trim() || undefined,
          newPassword: newPassword.trim() || undefined,
          newPin: newPin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update credentials', 'error');
        return;
      }
      setNewPassword('');
      setNewPin('');
      setUpdatedMeta({
        updatedAt: data.updatedAt,
        updatedBy: data.updatedBy,
        isCustom: true,
      });
      showToast('Admin ID, Password & PIN updated in Edge KV');
    } catch {
      showToast('Failed to save admin credentials', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#70E000]/10 border border-[#70E000]/30 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-[#70E000]" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">
              Admin Security & Credentials
            </h2>
            <p className="text-[11px] font-mono text-[#8A8F98]">
              Change Admin ID, Password & Master PIN directly (stored SHA-256 hashed in DEEDOX_KV)
            </p>
          </div>
        </div>
        {updatedMeta.isCustom && updatedMeta.updatedAt && (
          <span className="text-[10px] font-mono text-[#70E000] px-2.5 py-1 rounded-lg bg-[#70E000]/10 border border-[#70E000]/30">
            Synced to Edge KV
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            Admin ID (min 3 chars)
          </label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              placeholder="deedox-admin"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            New Password (min 8 chars, optional)
          </label>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            New Master PIN (min 6 chars, optional)
          </label>
          <div className="relative">
            <KeyRound className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
            />
          </div>
        </div>

        <div className="md:col-span-3 flex items-center justify-between pt-1">
          <span className="text-[11px] font-mono text-[#8A8F98]">
            {updatedMeta.updatedBy && updatedMeta.updatedBy !== 'system-default'
              ? `Last updated by ${updatedMeta.updatedBy}`
              : 'Using active secure credentials'}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 disabled:opacity-50 transition-all flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Security Credentials</span>
          </button>
        </div>
      </form>
    </div>
  );
}
