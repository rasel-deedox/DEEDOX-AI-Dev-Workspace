import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  LogOut,
  Wifi,
  WifiOff,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import {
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
    authPromptReason,
    closeAuthModal,
    authUser,
    setAuthUser,
    simulatedTier,
  } = useMonetization();

  const [authTab, setAuthTab] = useState<'google' | 'otp'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(true);
  const [otpStep, setOtpStep] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const isLight = currentTheme === 'soft-light';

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

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.includes('@') || password.length < 6) {
      setError('Enter a valid email and at least 6 characters.');
      return;
    }

    if (!otpStep) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      setGeneratedOtp(code);
      setOtpInput('');
      setOtpStep(true);
      return;
    }

    if (otpInput.trim() !== generatedOtp) {
      setError('Invalid 6-digit OTP code. Please check and try again.');
      return;
    }

    setLoading(true);
    try {
      const profile = await signInWithEmailPassword(email, password, isSignUp);
      setAuthUser(profile);
      setOtpStep(false);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setAuthUser(null);
    setOtpStep(false);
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
            <User className="w-4 h-4 text-[#70E000]" />
            <h2 className="text-sm font-bold">DEEDOX Account &amp; Sync</h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className={`p-1 rounded-lg ${isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {authPromptReason && !authUser && (
          <div className="mt-3 p-3 rounded-xl border border-[#70E000]/30 bg-[#70E000]/10 flex items-start gap-2 text-xs text-[#EDEDED]">
            <AlertCircle className="w-4 h-4 text-[#70E000] shrink-0 mt-0.5" />
            <span>{authPromptReason}</span>
          </div>
        )}

        {authUser ? (
          <div className="mt-4 space-y-4">
            <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {authUser.photoURL ? (
                    <img src={authUser.photoURL} alt={authUser.displayName} className="w-8 h-8 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#70E000]/15 border border-[#70E000]/30 flex items-center justify-center text-xs font-bold text-[#70E000] shrink-0">
                      {authUser.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{authUser.displayName}</div>
                    <div className="text-[11px] text-[#8A8F98] truncate">{authUser.email}</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase shrink-0 ${
                  simulatedTier === 'pro' || simulatedTier === 'team'
                    ? 'bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30'
                    : isLight
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-950'
                }`}>
                  {simulatedTier.toUpperCase()}
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[10px] text-[#8A8F98]">
                <span className="flex items-center gap-1.5">
                  {authUser.syncMode === 'online' ? (
                    <Wifi className="w-3 h-3 text-[#70E000]" />
                  ) : (
                    <WifiOff className="w-3 h-3 text-[#8A8F98]" />
                  )}
                  <span>
                    {authUser.syncMode === 'online' ? 'Online | Firebase Synced' : 'Offline | Local Cache'}
                  </span>
                </span>
                <span className="flex items-center gap-1 font-mono text-[#70E000]">
                  <KeyRound className="w-3 h-3" />
                  <span>Session Active</span>
                </span>
              </div>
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
            {/* Auth Method Switcher */}
            <div className={`grid grid-cols-2 p-1 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'}`}>
              <button
                type="button"
                onClick={() => { setAuthTab('google'); setError(null); }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  authTab === 'google'
                    ? isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    : 'text-[#8A8F98]'
                }`}
              >
                Google (Gmail)
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('otp'); setError(null); }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  authTab === 'otp'
                    ? isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    : 'text-[#8A8F98]'
                }`}
              >
                Email + OTP
              </button>
            </div>

            {authTab === 'google' ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleLogin}
                  className={`w-full py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2.5 transition-all ${
                    isLight
                      ? 'bg-white border-zinc-300 text-zinc-900 hover:bg-zinc-50'
                      : 'bg-white text-zinc-950 hover:bg-zinc-100 border-white'
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>{loading ? 'Connecting to Google...' : 'Continue with Google (Gmail)'}</span>
                </button>
                <p className="text-[11px] text-center text-[#8A8F98]">
                  Opens secure Google authentication window and syncs your DEEDOX workspace entitlement.
                </p>
              </div>
            ) : (
              <form onSubmit={handleEmailSubmit} className="space-y-2.5">
                {!otpStep ? (
                  <>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Gmail / Email address"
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
                  </>
                ) : (
                  <div className={`p-3 rounded-xl border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'}`}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Enter 6-Digit Verification OTP</span>
                      <span className="font-mono text-[#70E000]">Code: {generatedOtp}</span>
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="6-digit OTP"
                      className={`w-full px-3 py-2 rounded-lg border text-xs font-mono tracking-widest outline-none ${
                        isLight ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#050505] border-white/[0.08] text-white'
                      }`}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${
                    isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:bg-zinc-200'
                  }`}
                >
                  {loading
                    ? 'Verifying...'
                    : otpStep
                    ? 'Verify OTP & Sign In'
                    : isSignUp
                    ? 'Send OTP & Create Account'
                    : 'Send OTP & Sign In'}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep(false);
                      setIsSignUp(!isSignUp);
                    }}
                    className="text-[11px] text-[#8A8F98] hover:underline"
                  >
                    {isSignUp ? 'Already have an account? Sign In' : 'New user? Create Free Account'}
                  </button>
                </div>
              </form>
            )}

            {error && (
              <div className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-2.5 py-1.5">
                {error}
              </div>
            )}

            <div className={`pt-3 border-t flex items-center justify-between text-[11px] text-[#8A8F98] ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
              <span>{isFirebaseConfigured() ? 'Firebase Auth Ready' : 'Offline Mode'}</span>
              <button
                type="button"
                onClick={closeAuthModal}
                className="font-medium hover:underline text-[#EDEDED]"
              >
                Continue as Guest (Demo Mode)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
