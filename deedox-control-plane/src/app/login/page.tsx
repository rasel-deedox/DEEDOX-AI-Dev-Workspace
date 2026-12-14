'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  Loader2,
  ShieldAlert,
  User,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { signInAdminWithGoogle, isFirebaseClientConfigured } from '@/lib/firebaseClient';

export default function LoginPage() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<'credentials' | 'pin'>('credentials');
  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsForbidden(false);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'credentials', adminId, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        return;
      }
      router.push('/');
    } catch {
      setError('Failed to verify Admin ID & Password');
    } finally {
      setLoading(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsForbidden(false);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'pin', pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        return;
      }
      router.push('/');
    } catch {
      setError('Failed to verify PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsForbidden(false);
    setLoading(true);
    try {
      const { email } = await signInAdminWithGoogle();
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'google', email }),
      });
      const data = await res.json();
      if (res.status === 403) {
        setIsForbidden(true);
        setError(data.error || '403 Unauthorized');
        return;
      }
      if (!res.ok) {
        setError(data.error || 'Sign-in failed');
        return;
      }
      router.push('/');
    } catch (err: any) {
      setError(err?.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030305] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-7 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#70E000]/15 border border-[#70E000]/35 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#70E000]" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">DEEDOX Control Plane</h1>
            <p className="text-xs font-mono text-[#8A8F98]">Super-Admin Authentication Gate</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#030305] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setAuthTab('credentials');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              authTab === 'credentials'
                ? 'bg-[#70E000] text-[#030305]'
                : 'text-[#8A8F98] hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>ID & Password</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('pin');
              setError(null);
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              authTab === 'pin'
                ? 'bg-[#70E000] text-[#030305]'
                : 'text-[#8A8F98] hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Master PIN</span>
          </button>
        </div>

        {isForbidden && (
          <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 flex items-start gap-2.5 text-xs text-red-300">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <div>
              <div className="font-bold">403 Unauthorized</div>
              <div className="text-[11px] opacity-90 mt-0.5">{error}</div>
            </div>
          </div>
        )}

        {authTab === 'credentials' ? (
          <form onSubmit={handleCredentialsSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
                Admin ID
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter Admin ID"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Admin Password"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8F98] hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {error && !isForbidden && (
              <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !adminId || !password}
              className="w-full py-2.5 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Sign In with Admin ID</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
                Master Admin PIN
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter Master Admin PIN"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none focus:border-[#70E000]/50"
                />
              </div>
            </div>

            {error && !isForbidden && (
              <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !pin}
              className="w-full py-2.5 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Unlock with Master PIN</span>
            </button>
          </form>
        )}

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/[0.08]" />
          <span className="px-3 text-[10px] font-mono text-[#8A8F98] uppercase">Or</span>
          <div className="flex-grow border-t border-white/[0.08]" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-xs font-semibold text-[#EDEDED] transition-all flex items-center justify-center gap-2"
        >
          <Mail className="w-3.5 h-3.5 text-[#6B3CFF]" />
          <span>
            {isFirebaseClientConfigured()
              ? 'Sign In with Whitelisted Gmail'
              : 'Gmail Sign-In (Configure Firebase .env)'}
          </span>
        </button>
      </div>
    </div>
  );
}
