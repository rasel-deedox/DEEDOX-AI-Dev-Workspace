import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  LogOut,
  Wifi,
  WifiOff,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  FolderSearch,
  Terminal,
  Users,
} from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import { GoogleIcon } from './GoogleIcon';
import {
  signInWithGoogleAccount,
  signUpWithEmailAndVerification,
  signInWithEmailPassword,
  checkEmailVerifiedAndSync,
  resendVerificationEmail,
  sendBrandedOtpEmail,
  verifyBrandedOtpCode,
  signInWithJudgeDemo,
  signOutAccount,
} from '../services/firebaseAuthService';

interface AuthOnboardingModalProps {
  currentTheme?: string;
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const {
    isAuthModalOpen,
    authPromptReason,
    closeAuthModal,
    authUser,
    setAuthUser,
    simulatedTier,
    demoFeaturesEnabled,
  } = useMonetization();

  const [step, setStep] = useState<'welcome' | 'auth'>('auth');
  const [authTab, setAuthTab] = useState<'google' | 'otp' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpEmailSentTo, setOtpEmailSentTo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [verifyPendingEmail, setVerifyPendingEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    setError(null);
    setInfoMsg(null);
    if (authPromptReason || authUser) {
      setStep('auth');
      return;
    }
    try {
      const seen = localStorage.getItem('deedox_welcome_seen');
      setStep(seen ? 'auth' : 'welcome');
    } catch {
      setStep('auth');
    }
  }, [isAuthModalOpen, authPromptReason, authUser]);

  if (!isAuthModalOpen) return null;

  const isLight = currentTheme === 'soft-light';

  const handleGetStarted = () => {
    try {
      localStorage.setItem('deedox_welcome_seen', '1');
    } catch {}
    setStep('auth');
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const profile = await signInWithGoogleAccount();
      setAuthUser(profile);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@')) {
      setError('Enter a valid Gmail or email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (emailMode === 'signup' && password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      if (emailMode === 'signup') {
        const res = await signUpWithEmailAndVerification(trimmedEmail, password);
        setVerifyPendingEmail(res.email);
        setInfoMsg('Verification email sent. Check your inbox and click the link.');
      } else {
        const profile = await signInWithEmailPassword(trimmedEmail, password);
        setAuthUser(profile);
        closeAuthModal();
      }
    } catch (err: any) {
      if (err?.message === 'EMAIL_NOT_VERIFIED') {
        setVerifyPendingEmail(trimmedEmail);
        setInfoMsg('Please verify your email address before continuing.');
      } else {
        setError(err?.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setError(null);
    setLoading(true);
    try {
      const profile = await checkEmailVerifiedAndSync();
      setAuthUser(profile);
      setVerifyPendingEmail(null);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Verification check failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setLoading(true);
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email resent. Check your inbox or spam folder.');
    } catch (err: any) {
      setError(err?.message || 'Failed to resend verification email');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail.includes('@')) {
      setError('Enter a valid Gmail or email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendBrandedOtpEmail(trimmedEmail);
      setOtpEmailSentTo(trimmedEmail);
      setOtpCode('');
      setInfoMsg(
        res.delivered
          ? `6-digit verification code sent to ${trimmedEmail}.`
          : 'Verification code generated (configure SMTP/Resend on Control Plane for inbox delivery).'
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpEmailSentTo) return;
    setError(null);
    setInfoMsg(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Enter the 6-digit numeric code from your email.');
      return;
    }
    setLoading(true);
    try {
      const profile = await verifyBrandedOtpCode(otpEmailSentTo, otpCode.trim());
      setAuthUser(profile);
      setOtpEmailSentTo(null);
      setOtpCode('');
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleJudgeDemoLogin = async (tier: 'pro' | 'free') => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const profile = await signInWithJudgeDemo(tier);
      setAuthUser(profile);
      closeAuthModal();
    } catch (err: any) {
      setError(err?.message || 'Judge demo sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogOut = async () => {
    await signOutAccount();
    setAuthUser(null);
    setVerifyPendingEmail(null);
  };

  const handleSwitchAccount = async () => {
    await signOutAccount();
    setAuthUser(null);
    setVerifyPendingEmail(null);
    setAuthTab('google');
    setStep('auth');
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#050505] border-white/[0.08] text-[#EDEDED]'
        }`}
      >
        <div
          className={`flex items-center justify-between pb-3 border-b ${
            isLight ? 'border-zinc-200' : 'border-white/[0.08]'
          }`}
        >
          <span className="text-sm font-bold tracking-tight">
            {step === 'welcome' ? 'DEEDOX AI Dev Workspace' : 'Account & Authentication'}
          </span>
          <button
            type="button"
            onClick={closeAuthModal}
            className={`p-1 rounded-lg ${
              isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'
            }`}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 'welcome' && !authUser ? (
          <div className="mt-5 space-y-5">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Local-First AI Workspace
              </h2>
              <p className="text-xs text-[#8A8F98] mt-1">
                Everything runs locally on your Windows desktop with synchronized workspace controls.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className={`p-3 rounded-xl border flex items-center gap-3 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
                <FolderSearch className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Local Drive AutoScan</div>
                  <div className="text-[11px] text-[#8A8F98]">Discover Git repositories across your drives in seconds.</div>
                </div>
              </div>
              <div className={`p-3 rounded-xl border flex items-center gap-3 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
                <Terminal className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Smart Terminal + Live Preview</div>
                  <div className="text-[11px] text-[#8A8F98]">Stream logs, detect ports, and fix runtime errors in one click.</div>
                </div>
              </div>
              <div className={`p-3 rounded-xl border flex items-center gap-3 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
                <Users className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">7-Persona AI Roundtable</div>
                  <div className="text-[11px] text-[#8A8F98]">Collaborate with specialized engineering agents locally.</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGetStarted}
              className={`w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
                isLight
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                  : 'bg-white text-zinc-950 hover:brightness-110'
              }`}
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : authUser ? (
          <div className="mt-4 space-y-4">
            <div className={`p-3.5 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {authUser.photoURL ? (
                    <img src={authUser.photoURL} alt={authUser.displayName} className="w-8 h-8 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-400 shrink-0">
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
                    ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                    : isLight
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-950'
                }`}>
                  {simulatedTier.toUpperCase()}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-[#8A8F98]">
                {authUser.syncMode === 'online' ? (
                  <Wifi className="w-3 h-3 text-indigo-400" />
                ) : (
                  <WifiOff className="w-3 h-3 text-[#8A8F98]" />
                )}
                <span>{authUser.syncMode === 'online' ? 'Online | Firebase Synced' : 'Offline | Local Cache'}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSwitchAccount}
                className={`py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  isLight ? 'border-zinc-200 hover:bg-zinc-100 text-zinc-800' : 'border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] text-white'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Switch Account</span>
              </button>
              <button
                type="button"
                onClick={handleLogOut}
                className={`py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  isLight ? 'border-zinc-200 hover:bg-zinc-100 text-zinc-700' : 'border-white/[0.08] hover:bg-white/[0.06] text-[#A0A0A5]'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {authPromptReason && (
              <div className="p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 flex items-start gap-2 text-xs text-[#EDEDED]">
                <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>{authPromptReason}</span>
              </div>
            )}

            {/* Auth Option Switcher */}
            <div className={`grid grid-cols-3 p-1 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
              <button
                type="button"
                onClick={() => { setAuthTab('google'); setError(null); setInfoMsg(null); }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  authTab === 'google'
                    ? isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    : 'text-[#8A8F98]'
                }`}
              >
                Google
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('otp'); setError(null); setInfoMsg(null); }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  authTab === 'otp'
                    ? isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    : 'text-[#8A8F98]'
                }`}
              >
                Email OTP
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('email'); setError(null); setInfoMsg(null); }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  authTab === 'email'
                    ? isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    : 'text-[#8A8F98]'
                }`}
              >
                Password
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
                  <GoogleIcon size={18} />
                  <span>{loading ? 'Waiting for Chrome Google Sign-In...' : 'Continue with Google'}</span>
                </button>
                <p className="text-[11px] text-center text-[#8A8F98]">
                  Opens your system browser with Google Account Chooser to pick or switch Gmail accounts.
                </p>
              </div>
            ) : authTab === 'otp' ? (
              otpEmailSentTo ? (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className={`p-3 rounded-xl border text-[11px] ${isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-600' : 'bg-[#0A0A0F] border-white/[0.08] text-[#8A8F98]'}`}>
                    Enter the 6-digit code sent to <span className="font-mono text-indigo-400">{otpEmailSentTo}</span>.
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className={`w-full py-2.5 px-3 rounded-xl border text-center font-mono text-lg tracking-[0.4em] outline-none ${
                      isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0A0A0F] border-indigo-500/50 text-indigo-300'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${
                      isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:brightness-110'
                    }`}
                  >
                    {loading ? 'Verifying Code...' : 'Verify & Sign In'}
                  </button>
                  <div className="flex justify-between text-[11px] text-[#8A8F98]">
                    <button
                      type="button"
                      onClick={(e) => { void handleSendOtp(e as unknown as React.FormEvent); }}
                      className="hover:underline"
                    >
                      Resend Code
                    </button>
                    <button
                      type="button"
                      onClick={() => { setOtpEmailSentTo(null); setOtpCode(''); setInfoMsg(null); }}
                      className="hover:underline"
                    >
                      Change Email
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSendOtp} className="space-y-2.5">
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your Gmail address"
                      className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                        isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0A0A0F] border-white/[0.08] text-white'
                      }`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${
                      isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:brightness-110'
                    }`}
                  >
                    {loading ? 'Sending Code...' : 'Send Verification Code'}
                  </button>
                  <p className="text-[11px] text-center text-[#8A8F98]">
                    We will email a 6-digit DEEDOX verification code to your inbox.
                  </p>
                </form>
              )
            ) : verifyPendingEmail ? (
              <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
                <div className="text-xs font-bold">Verify Your Email</div>
                <p className="text-[11px] text-[#8A8F98] leading-relaxed">
                  A verification link was sent to <span className="text-white font-mono">{verifyPendingEmail}</span>. Click the link in your inbox, then press Continue below.
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckVerified}
                  className={`w-full py-2 rounded-xl text-xs font-bold ${
                    isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                  }`}
                >
                  {loading ? 'Checking verification...' : 'I Have Verified, Continue'}
                </button>
                <div className="flex justify-between text-[11px] text-[#8A8F98]">
                  <button type="button" onClick={handleResend} className="hover:underline">
                    Resend Verification
                  </button>
                  <button type="button" onClick={() => setVerifyPendingEmail(null)} className="hover:underline">
                    Use different email
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEmailSubmit} className="space-y-2.5">
                <div className="flex gap-3 text-[11px] pb-1">
                  <button
                    type="button"
                    onClick={() => { setEmailMode('signup'); setError(null); }}
                    className={`font-semibold ${emailMode === 'signup' ? 'text-indigo-400' : 'text-[#8A8F98]'}`}
                  >
                    Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEmailMode('signin'); setError(null); }}
                    className={`font-semibold ${emailMode === 'signin' ? 'text-indigo-400' : 'text-[#8A8F98]'}`}
                  >
                    Sign In
                  </button>
                </div>

                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (Gmail)"
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                      isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0A0A0F] border-white/[0.08] text-white'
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
                      isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0A0A0F] border-white/[0.08] text-white'
                    }`}
                  />
                </div>

                {emailMode === 'signup' && (
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm Password"
                      className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                        isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0A0A0F] border-white/[0.08] text-white'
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
                    ? 'Processing...'
                    : emailMode === 'signup'
                    ? 'Create Account & Send Verification'
                    : 'Sign In'}
                </button>
              </form>
            )}

            {infoMsg && (
              <div className="text-[11px] text-indigo-400 bg-indigo-500/10 border border-indigo-500/25 rounded-lg px-2.5 py-1.5">
                {infoMsg}
              </div>
            )}

            {error && (
              <div className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-2.5 py-1.5">
                {error}
              </div>
            )}

            {demoFeaturesEnabled && (
              <div className={`p-3 rounded-xl border space-y-2 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0F] border-white/[0.08]'}`}>
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#8A8F98]">
                  <span>Hackathon Judge Demo Accounts</span>
                  <span className="text-indigo-400">1-Click Access</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleJudgeDemoLogin('pro')}
                    className="px-2.5 py-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 text-indigo-300 text-[11px] font-bold hover:bg-indigo-500/20 text-left"
                  >
                    <div>Judge Demo (PRO)</div>
                    <div className="text-[9.5px] font-mono opacity-80 truncate">judge.pro@deedox.site</div>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleJudgeDemoLogin('free')}
                    className={`px-2.5 py-2 rounded-lg border text-[11px] font-bold text-left ${
                      isLight
                        ? 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
                        : 'border-white/10 bg-white/[0.04] text-[#EDEDED] hover:bg-white/[0.08]'
                    }`}
                  >
                    <div>Judge Demo (FREE)</div>
                    <div className="text-[9.5px] font-mono opacity-75 truncate">judge.free@deedox.site</div>
                  </button>
                </div>
              </div>
            )}

            <div className={`pt-3 border-t flex items-center justify-between text-[11px] text-[#8A8F98] ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
              <button
                type="button"
                onClick={closeAuthModal}
                className="font-medium hover:underline text-[#EDEDED] mx-auto"
              >
                Continue as Guest (Explore First)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
