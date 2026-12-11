import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  Crown,
  User,
  LogOut,
  Wifi,
  WifiOff,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import {
  JUDGE_DEMO_ACCOUNTS,
  signInWithEmailPassword,
  signInWithGoogleAccount,
  signOutAccount,
  isFirebaseConfigured,
} from '../services/firebaseAuthService';

interface AuthAccountModalProps {
  currentTheme?: string;
}

export const AuthAccountModal: React.FC<AuthAccountModalProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authUser,
    setAuthUser,
    simulatedTier,
  } = useMonetization();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const isLight = currentTheme === 'soft-light';

  const handleJudgeLogin = async (tier: 'pro' | 'free') => {
    setError(null);
    setLoading(true);
    try {
      const acct = JUDGE_DEMO_ACCOUNTS[tier];
      const profile = await signInWithEmailPassword(acct.email, acct.password);
      setAuthUser(profile);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const profile = await signInWithEmailPassword(email, password, isSignUp);
      setAuthUser(profile);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const profile = await signInWithGoogleAccount();
      setAuthUser(profile);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setAuthUser(null);
    closeAuthModal();
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#050505]/95 border-white/[0.08] text-[#EDEDED]'
        }`}
      >
        <div className={`flex items-center justify-between pb-3 border-b ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#8A8F98]" />
            <h2 className="text-sm font-bold">DEEDOX Account &amp; Entitlement Sync</h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className={`p-1 rounded-lg ${isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {authUser ? (
          <div className="mt-4 space-y-4">
            <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'}`}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold">{authUser.displayName}</div>
                  <div className="text-[11px] text-[#8A8F98]">{authUser.email}</div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  simulatedTier === 'pro' || simulatedTier === 'team'
                    ? 'bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/30'
                    : isLight
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-950'
                }`}>
                  {simulatedTier.toUpperCase()}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-[10px] text-[#8A8F98]">
                {authUser.syncMode === 'online' ? (
                  <Wifi className="w-3 h-3 text-[#EDEDED]" />
                ) : (
                  <WifiOff className="w-3 h-3 text-[#8A8F98]" />
                )}
                <span>
                  {authUser.syncMode === 'online' ? 'Online | Synced via Firebase' : 'Offline | Local Entitlement Cache'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleJudgeLogin('free')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                  isLight ? 'border-zinc-200 hover:bg-zinc-100 text-zinc-800' : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[#EDEDED]'
                }`}
              >
                Switch to Judge FREE
              </button>
              <button
                type="button"
                onClick={() => handleJudgeLogin('pro')}
                className="px-3 py-2 rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 text-[#F5A623] text-xs font-semibold hover:bg-[#F5A623]/20 transition-all"
              >
                Switch to Judge PRO
              </button>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className={`w-full py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                isLight ? 'border-zinc-200 hover:bg-zinc-100 text-zinc-700' : 'border-white/[0.08] hover:bg-white/[0.06] text-[#A0A0A5]'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Hackathon Judge 1-Click Demo Accounts */}
            <div className={`p-3 rounded-xl border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'}`}>
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8A8F98]">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Hackathon Judge Demo Accounts
                </span>
                <span>Zero Gmail Required</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleJudgeLogin('pro')}
                  className="p-2.5 rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/10 text-left hover:bg-[#F5A623]/20 transition-all"
                >
                  <div className="flex items-center gap-1 text-xs font-bold text-[#F5A623]">
                    <Crown className="w-3 h-3" />
                    <span>Judge PRO</span>
                  </div>
                  <div className="text-[10px] text-[#8A8F98] truncate mt-0.5">judge.pro@deedox.site</div>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleJudgeLogin('free')}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    isLight ? 'bg-white border-zinc-200 hover:bg-zinc-100' : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-1 text-xs font-bold">
                    <CheckCircle2 className="w-3 h-3 text-[#8A8F98]" />
                    <span>Judge FREE</span>
                  </div>
                  <div className="text-[10px] text-[#8A8F98] truncate mt-0.5">judge.free@deedox.site</div>
                </button>
              </div>
            </div>

            {/* Email / Password Form */}
            <form onSubmit={handleEmailSubmit} className="space-y-2.5">
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                  }`}
                />
              </div>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                  }`}
                />
              </div>

              {error && (
                <div className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-2.5 py-1.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${
                  isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:bg-zinc-200'
                }`}
              >
                {loading ? 'Authenticating...' : isSignUp ? 'Create Account' : 'Sign In with Email'}
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] text-[#8A8F98]">
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="hover:underline"
              >
                {isSignUp ? 'Already have an account? Sign In' : 'New user? Create Free Account'}
              </button>
              <span className="font-mono text-[10px]">
                {isFirebaseConfigured() ? 'Firebase Spark' : 'Local Fallback'}
              </span>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className={`w-full py-2 rounded-xl border text-xs font-semibold transition-all ${
                isLight ? 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100 text-zinc-800' : 'bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08] text-[#EDEDED]'
              }`}
            >
              Continue with Google (Gmail)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
