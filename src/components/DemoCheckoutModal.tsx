import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Wallet,
  ShieldCheck,
  Crown,
  Loader2,
  Lock,
} from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import { createOrderRecord, updateFirestorePlan } from '../services/firebaseAuthService';

interface DemoCheckoutModalProps {
  currentTheme?: string;
}

type PaymentMethod = 'card' | 'bkash' | 'paypal';

export const DemoCheckoutModal: React.FC<DemoCheckoutModalProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const {
    checkoutState,
    closeCheckoutModal,
    setSimulatedTier,
    unlockBundle,
    authUser,
    closeBillingModal,
    autoApprovePurchases,
  } = useMonetization();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('888');
  const [bkashNumber, setBkashNumber] = useState('01700-000000');
  const [bkashPin, setBkashPin] = useState('1234');
  const [stage, setStage] = useState<'form' | 'processing' | 'success' | 'pending_approval'>('form');

  if (!checkoutState.isOpen) return null;

  const isLight = currentTheme === 'soft-light';

  const baseMonthly =
    checkoutState.itemType === 'team' ? 29 : checkoutState.itemType === 'bundle' ? 9 : 12;
  const displayPrice =
    checkoutState.itemType === 'bundle'
      ? checkoutState.priceLabel || '$9.00'
      : billingCycle === 'yearly'
      ? `$${Math.round(baseMonthly * 10)}.00/yr`
      : `$${baseMonthly}.00/mo`;

  const handleUseDemoVisa = () => {
    setPaymentMethod('card');
    setCardNumber('4242 •••• •••• 4242');
    setCardExpiry('12/28');
    setCardCvc('888');
  };

  const handlePayNow = () => {
    setStage('processing');
    setTimeout(async () => {
      const isAutoApproved = autoApprovePurchases;
      if (isAutoApproved) {
        if (checkoutState.itemType === 'bundle' && checkoutState.bundleId) {
          unlockBundle(checkoutState.bundleId);
        } else {
          const nextTier = checkoutState.itemType === 'team' ? 'team' : 'pro';
          setSimulatedTier(nextTier);
          if (authUser?.uid) {
            await updateFirestorePlan(authUser.uid, nextTier);
          }
        }
      }
      if (authUser?.uid) {
        await createOrderRecord({
          orderId: `DDX-${Date.now()}`,
          uid: authUser.uid,
          email: authUser.email,
          displayName: authUser.displayName,
          planPurchased: checkoutState.itemType === 'bundle' ? checkoutState.itemTitle : checkoutState.itemType,
          amount: displayPrice,
          paymentMethod,
          status: isAutoApproved ? 'COMPLETED' : 'PENDING_APPROVAL',
        });
      }
      setStage(isAutoApproved ? 'success' : 'pending_approval');
    }, 1200);
  };

  const handleCompleteAndClose = () => {
    setStage('form');
    closeCheckoutModal();
    closeBillingModal();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#050505] border-white/[0.08] text-[#EDEDED]'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/[0.08] bg-[#0A0A0D]'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#F5A623]" />
            <span className="text-sm font-bold tracking-tight">DEEDOX Sandbox Checkout</span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                isLight
                  ? 'bg-zinc-100 border-zinc-200 text-zinc-600'
                  : 'bg-white/[0.05] border-white/[0.08] text-[#8A8F98]'
              }`}
            >
              Demo Gateway
            </span>
          </div>
          <button
            type="button"
            onClick={handleCompleteAndClose}
            className={`p-1.5 rounded-lg transition-colors ${
              isLight ? 'hover:bg-zinc-200 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {stage === 'pending_approval' ? (
          <div className="p-8 text-center space-y-5">
            <div className={`mx-auto w-14 h-14 rounded-full border flex items-center justify-center ${
              isLight ? 'border-amber-600 bg-amber-50 text-amber-700' : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
            }`}>
              <Loader2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 mb-1">
                Order Submitted - Awaiting Admin Approval
              </div>
              <h3 className="text-xl font-bold">
                {checkoutState.itemTitle} Request Sent
              </h3>
              <p className="text-xs text-[#8A8F98] mt-1">
                Your workspace will unlock Pro automatically as soon as an administrator approves this order.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCompleteAndClose}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold ${
                isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
              }`}
            >
              Return to Workspace
            </button>
          </div>
        ) : stage === 'success' ? (
          <div className="p-8 text-center space-y-5">
            <div className={`mx-auto w-14 h-14 rounded-full border flex items-center justify-center ${
              isLight ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-[#F5A623]/40 bg-[#F5A623]/10 text-[#F5A623]'
            }`}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#F5A623] mb-1">
                Congratulations
              </div>
              <h3 className="text-xl font-bold">
                {checkoutState.itemTitle} Purchased
              </h3>
              <p className="text-xs text-[#8A8F98] mt-1">
                Receipt <span className="font-mono text-[#EDEDED]">#DDX-2026-8492</span> · Activated instantaneously
              </p>
            </div>

            <div
              className={`max-w-md mx-auto p-4 rounded-xl border text-left text-xs space-y-2 ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0C0C0F] border-white/[0.08]'
              }`}
            >
              <div className="flex justify-between">
                <span className="text-[#8A8F98]">Item</span>
                <span className="font-semibold">{checkoutState.itemTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A8F98]">Payment Method</span>
                <span className="font-mono uppercase">{paymentMethod === 'bkash' ? 'bKash / Nagad' : paymentMethod === 'paypal' ? 'PayPal / Crypto' : 'Visa •••• 4242'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A8F98]">Amount Paid</span>
                <span className="font-mono font-semibold">{displayPrice}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8A8F98]">Status</span>
                <span className="font-semibold text-[#F5A623]">Unlocked &amp; Active</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCompleteAndClose}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all ${
                isLight
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                  : 'bg-white text-zinc-950 hover:bg-zinc-200'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-[#F5A623]" />
              <span>Continue to Workspace</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Column: Order Summary */}
            <div
              className={`md:col-span-5 p-6 border-b md:border-b-0 md:border-r space-y-5 ${
                isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#0A0A0D] border-white/[0.08]'
              }`}
            >
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#8A8F98]">
                  Order Summary
                </div>
                <h3 className="text-lg font-bold mt-1">{checkoutState.itemTitle}</h3>
                <p className="text-xs text-[#8A8F98] mt-1">
                  Instant entitlement activation across local cache and cloud sync.
                </p>
              </div>

              {checkoutState.itemType !== 'bundle' && (
                <div
                  className={`grid grid-cols-2 p-1 rounded-xl border ${
                    isLight ? 'bg-white border-zinc-200' : 'bg-[#050505] border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      billingCycle === 'monthly'
                        ? isLight
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-950'
                        : 'text-[#8A8F98]'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      billingCycle === 'yearly'
                        ? isLight
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-950'
                        : 'text-[#8A8F98]'
                    }`}
                  >
                    Yearly (2 Mo Free)
                  </button>
                </div>
              )}

              <div
                className={`pt-4 border-t space-y-2 text-xs ${
                  isLight ? 'border-zinc-200' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex justify-between">
                  <span className="text-[#8A8F98]">Plan / Bundle</span>
                  <span className="font-mono">{displayPrice}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8A8F98]">Sandbox Tax</span>
                  <span className="font-mono">$0.00</span>
                </div>
                <div
                  className={`flex justify-between pt-2 border-t text-sm font-bold ${
                    isLight ? 'border-zinc-200' : 'border-white/[0.08]'
                  }`}
                >
                  <span>Total Due</span>
                  <span className="font-mono">{displayPrice}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#8A8F98]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Encrypted sandbox demo flow. No real charge occurs.</span>
              </div>
            </div>

            {/* Right Column: Payment Gateway Selector */}
            <div className="md:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Select Payment Method</span>
                <button
                  type="button"
                  onClick={handleUseDemoVisa}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-[#F5A623]/30 bg-[#F5A623]/10 text-[#F5A623] hover:bg-[#F5A623]/20 transition-all"
                >
                  Use Demo Visa Card
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    paymentMethod === 'card'
                      ? isLight
                        ? 'border-zinc-900 bg-zinc-100 text-zinc-900'
                        : 'border-white/40 bg-white/[0.08] text-white'
                      : isLight
                      ? 'border-zinc-200 text-zinc-600'
                      : 'border-white/[0.08] text-[#8A8F98]'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Visa / Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bkash')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    paymentMethod === 'bkash'
                      ? isLight
                        ? 'border-zinc-900 bg-zinc-100 text-zinc-900'
                        : 'border-white/40 bg-white/[0.08] text-white'
                      : isLight
                      ? 'border-zinc-200 text-zinc-600'
                      : 'border-white/[0.08] text-[#8A8F98]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>bKash / Nagad</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paypal')}
                  className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                    paymentMethod === 'paypal'
                      ? isLight
                        ? 'border-zinc-900 bg-zinc-100 text-zinc-900'
                        : 'border-white/40 bg-white/[0.08] text-white'
                      : isLight
                      ? 'border-zinc-200 text-zinc-600'
                      : 'border-white/[0.08] text-[#8A8F98]'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  <span>PayPal / Crypto</span>
                </button>
              </div>

              {paymentMethod === 'card' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] text-[#8A8F98] block mb-1">Card Number</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                        isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                      }`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-[#8A8F98] block mb-1">Expiry</label>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                          isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#8A8F98] block mb-1">CVC</label>
                      <input
                        type="text"
                        value={cardCvc}
                        onChange={(e) => setCardCvc(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                          isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === 'bkash' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] text-[#8A8F98] block mb-1">Sandbox Wallet Number (bKash / Nagad)</label>
                    <input
                      type="text"
                      value={bkashNumber}
                      onChange={(e) => setBkashNumber(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                        isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#8A8F98] block mb-1">Demo PIN</label>
                    <input
                      type="password"
                      value={bkashPin}
                      onChange={(e) => setBkashPin(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${
                        isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-900' : 'bg-[#0C0C0F] border-white/[0.08] text-white'
                      }`}
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'paypal' && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-700' : 'bg-[#0C0C0F] border-white/[0.08] text-[#A0A0A5]'
                  }`}
                >
                  Express Sandbox Checkout ready for PayPal or USDC instant verification. Click below to authorize.
                </div>
              )}

              <button
                type="button"
                disabled={stage === 'processing'}
                onClick={handlePayNow}
                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  isLight
                    ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                    : 'bg-white text-zinc-950 hover:bg-zinc-200'
                }`}
              >
                {stage === 'processing' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Sandbox Transaction...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Pay &amp; Activate Now ({displayPrice})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
