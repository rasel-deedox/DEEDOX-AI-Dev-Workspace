import React, { useState } from 'react';
import {
  Check,
  Crown,
  Tag,
  ShieldCheck,
  Loader2,
  X,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import {
  incrementPromoCodeUsage,
  validatePromoCodeInFirestore,
} from '../services/firestoreSync';
import { createOrderRecord, updateFirestorePlan } from '../services/firebaseAuthService';

interface SubscriptionPageProps {
  currentTheme?: string;
  onClose?: () => void;
}

export const SubscriptionPage: React.FC<SubscriptionPageProps> = ({
  currentTheme = 'nova-dark',
  onClose,
}) => {
  const {
    simulatedTier,
    setSimulatedTier,
    pricingPlans,
    autoApprovePurchases,
    authUser,
    openAuthModal,
    billingReason,
  } = useMonetization();

  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'team'>('pro');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [promoInput, setPromoInput] = useState('');
  const [promoApplying, setPromoApplying] = useState(false);
  const [promoMessage, setPromoMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPercent: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<'completed' | 'pending_approval' | null>(null);

  const isLight = currentTheme === 'soft-light';

  const baseMonthly =
    selectedPlan === 'team'
      ? pricingPlans.team.monthlyAmount || 29
      : pricingPlans.pro.monthlyAmount || 12;
  const originalAmount = billingCycle === 'yearly' ? baseMonthly * 10 : baseMonthly;
  const discountPercent = appliedPromo ? appliedPromo.discountPercent : 0;
  const finalAmount = Math.max(0, Number((originalAmount * (1 - discountPercent / 100)).toFixed(2)));
  const isFreeViaPromo = finalAmount === 0;

  const handleApplyPromo = async () => {
    setPromoMessage(null);
    setPromoApplying(true);
    try {
      const res = await validatePromoCodeInFirestore(promoInput, selectedPlan);
      if (res.valid) {
        setAppliedPromo({ code: res.code, discountPercent: res.discountPercent });
        setPromoMessage({
          ok: true,
          text:
            res.discountPercent === 100
              ? `Code ${res.code} applied (100% OFF - Instant Free Activation)`
              : `Code ${res.code} applied (${res.discountPercent}% OFF)`,
        });
      } else {
        setAppliedPromo(null);
        setPromoMessage({ ok: false, text: res.reason || 'Invalid promo code.' });
      }
    } finally {
      setPromoApplying(false);
    }
  };

  const handleCompleteSubscription = async () => {
    if (!authUser) {
      openAuthModal('Sign in with your Gmail account to complete your subscription.');
      return;
    }

    setSubmitting(true);
    try {
      const shouldAutoApprove = autoApprovePurchases || isFreeViaPromo;
      const orderId = `DDX-${Date.now()}`;
      const amountLabel = isFreeViaPromo
        ? '$0.00 / FREE'
        : `$${finalAmount.toFixed(2)}/${billingCycle === 'yearly' ? 'yr' : 'mo'}`;

      if (appliedPromo?.code) {
        await incrementPromoCodeUsage(appliedPromo.code);
      }

      if (shouldAutoApprove) {
        setSimulatedTier(selectedPlan);
        await updateFirestorePlan(authUser.uid, selectedPlan);
      }

      await createOrderRecord({
        orderId,
        uid: authUser.uid,
        email: authUser.email,
        displayName: authUser.displayName,
        planPurchased: selectedPlan,
        amount: amountLabel,
        originalPrice: `$${originalAmount.toFixed(2)}`,
        promoCodeUsed: appliedPromo?.code || '',
        discountPercent,
        finalAmount,
        paymentMethod: isFreeViaPromo ? 'Promo 100% Free' : 'DEEDOX Checkout',
        status: shouldAutoApprove ? 'COMPLETED' : 'PENDING_APPROVAL',
      });

      setOrderResult(shouldAutoApprove ? 'completed' : 'pending_approval');
    } finally {
      setSubmitting(false);
    }
  };

  if (orderResult === 'completed') {
    return (
      <div className="p-6 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-full border border-[#F59E0B]/45 bg-[#F59E0B]/[0.14] text-[#F59E0B] flex items-center justify-center">
          <Crown className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F59E0B]/[0.14] text-[#F59E0B] border border-[#F59E0B]/45">
            {selectedPlan.toUpperCase()} ACTIVE
          </div>
          <h3 className="text-xl font-bold">Welcome to DEEDOX {selectedPlan.toUpperCase()}</h3>
          <p className="text-xs text-[#8A8F98]">
            Your Golden {selectedPlan.toUpperCase()} workspace privileges are now active across all devices.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200"
          >
            Continue to Workspace
          </button>
        )}
      </div>
    );
  }

  if (orderResult === 'pending_approval') {
    return (
      <div className="p-6 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-400 flex items-center justify-center">
          <Clock className="w-6 h-6" />
        </div>
        <div className="space-y-2 max-w-md mx-auto">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
            Payment Verification in Progress
          </div>
          <h3 className="text-lg font-bold">Subscription Request Submitted</h3>
          <p className="text-xs text-[#8A8F98] leading-relaxed">
            Payment Verification in Progress. Your subscription request has been sent to the admin team. Once confirmed, your Golden PRO access will activate automatically.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl border border-white/15 text-xs font-semibold hover:bg-white/10"
          >
            Return to Workspace
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`flex items-start justify-between gap-4 pb-4 border-b ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F59E0B]/[0.14] text-[#F59E0B] border border-[#F59E0B]/45 mb-2">
            <Crown className="w-3 h-3" />
            <span>DEEDOX Plans &amp; Subscriptions</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">Upgrade Your Sovereign AI Workspace</h2>
          {billingReason && <p className="text-xs text-[#9CA3AF] mt-1">{billingReason}</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className={`inline-flex rounded-xl p-1 border ${isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-[#0C0C11] border-white/[0.08]'}`}>
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                billingCycle === 'monthly' ? 'bg-white text-zinc-950' : 'text-[#8A8F98]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                billingCycle === 'yearly' ? 'bg-white text-zinc-950' : 'text-[#8A8F98]'
              }`}
            >
              Yearly (2 mo free)
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg ${isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'}`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Step 1: 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Free Card */}
        <div className={`rounded-xl border p-4 flex flex-col justify-between ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C11] border-white/[0.08]'}`}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">{pricingPlans.free.name}</span>
              {simulatedTier === 'free' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-white">Current</span>
              )}
            </div>
            <div className="text-2xl font-extrabold mb-3">{pricingPlans.free.priceLabel}</div>
            <ul className="space-y-1.5 text-xs text-[#9CA3AF]">
              {pricingPlans.free.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pro Card (Golden Accent) */}
        <button
          type="button"
          onClick={() => setSelectedPlan('pro')}
          className={`text-left rounded-xl border p-4 flex flex-col justify-between transition-all ${
            selectedPlan === 'pro'
              ? 'border-[#F59E0B]/60 bg-[#F59E0B]/[0.06]'
              : isLight
              ? 'border-zinc-200 bg-white'
              : 'border-white/[0.08] bg-[#0C0C11]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{pricingPlans.pro.name}</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#F59E0B]/[0.14] text-[#F59E0B] border border-[#F59E0B]/45">
                PRO
              </span>
            </div>
            <div className="text-2xl font-extrabold mb-3">
              {billingCycle === 'yearly' ? `$${(pricingPlans.pro.monthlyAmount || 12) * 10}/yr` : pricingPlans.pro.priceLabel}
            </div>
            <ul className="space-y-1.5 text-xs text-[#D4D4D8]">
              {pricingPlans.pro.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </button>

        {/* Team Card */}
        <button
          type="button"
          onClick={() => setSelectedPlan('team')}
          className={`text-left rounded-xl border p-4 flex flex-col justify-between transition-all ${
            selectedPlan === 'team'
              ? 'border-indigo-400/60 bg-indigo-500/[0.08]'
              : isLight
              ? 'border-zinc-200 bg-white'
              : 'border-white/[0.08] bg-[#0C0C11]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">{pricingPlans.team.name}</span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/35">
                TEAM
              </span>
            </div>
            <div className="text-2xl font-extrabold mb-3">
              {billingCycle === 'yearly' ? `$${(pricingPlans.team.monthlyAmount || 29) * 10}/yr` : pricingPlans.team.priceLabel}
            </div>
            <ul className="space-y-1.5 text-xs text-[#D4D4D8]">
              {pricingPlans.team.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </button>
      </div>

      {/* Step 2 & 3: Promo Code + Order Summary */}
      <div className={`rounded-xl border p-4 space-y-3 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C11] border-white/[0.08]'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
            <Tag className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              placeholder="Enter Promo Code (e.g. HACK50, DEEDOX100)"
              className={`flex-1 px-3 py-2 rounded-lg border text-xs font-mono uppercase outline-none ${
                isLight ? 'bg-white border-zinc-300 text-zinc-900' : 'bg-[#07070A] border-white/10 text-white'
              }`}
            />
            <button
              type="button"
              disabled={promoApplying || !promoInput.trim()}
              onClick={() => void handleApplyPromo()}
              className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold disabled:opacity-40"
            >
              {promoApplying ? 'Checking...' : 'Apply'}
            </button>
          </div>

          <div className="text-right">
            <div className="text-[11px] text-[#8A8F98]">
              Payable Total {discountPercent > 0 && <span className="line-through ml-1">${originalAmount.toFixed(2)}</span>}
            </div>
            <div className="text-lg font-extrabold font-mono text-[#F59E0B]">
              {isFreeViaPromo ? '$0.00 / FREE' : `$${finalAmount.toFixed(2)}`}
            </div>
          </div>
        </div>

        {promoMessage && (
          <div className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
            promoMessage.ok
              ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
              : 'border-red-500/30 bg-red-500/10 text-red-400'
          }`}>
            {promoMessage.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>
              {authUser
                ? `Billing to ${authUser.email}`
                : 'Gmail sign-in required before completing subscription'}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleCompleteSubscription()}
            className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 inline-flex items-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <span>{isFreeViaPromo ? 'Activate Free Subscription' : 'Continue & Complete Subscription'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
