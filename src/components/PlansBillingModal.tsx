import React, { useState } from 'react';
import { X, Check, Zap, ShieldCheck, Crown, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';

interface PlansBillingModalProps {
  currentTheme?: string;
}

export const PlansBillingModal: React.FC<PlansBillingModalProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const {
    isBillingModalOpen,
    billingReason,
    closeBillingModal,
    simulatedTier,
    setSimulatedTier,
  } = useMonetization();
  const [showEconomics, setShowEconomics] = useState(false);

  if (!isBillingModalOpen) return null;

  const isLight = currentTheme === 'soft-light';

  const handleSimulatePro = () => {
    setSimulatedTier('pro');
    closeBillingModal();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-4xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#0d0d10]/95 border-white/10 text-[#EDEDED]'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30 mb-2">
              <Crown className="w-3 h-3" />
              <span>DEEDOX Plans &amp; Simulated Billing</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              Upgrade Your Sovereign AI Workspace
            </h2>
            {billingReason && (
              <p className="text-xs text-[#A3E635] mt-1 font-medium">{billingReason}</p>
            )}
          </div>
          <button
            type="button"
            onClick={closeBillingModal}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#8A8F98] hover:text-white transition-colors"
            aria-label="Close Plans Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Tier Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5">
          {/* Free Tier */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between ${
              simulatedTier === 'free'
                ? 'border-[#6B3CFF]/60 bg-[#6B3CFF]/[0.06]'
                : isLight
                ? 'border-zinc-200 bg-zinc-50'
                : 'border-white/[0.08] bg-[#121215]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">Free</span>
                {simulatedTier === 'free' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10">Active</span>
                )}
              </div>
              <div className="text-2xl font-extrabold mb-3">
                $0<span className="text-xs font-normal text-[#8A8F98]">/mo</span>
              </div>
              <ul className="space-y-2 text-xs text-[#A0A0A5]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>Local launcher &amp; xterm.js terminal</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>Offline Ollama local inference</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>Up to 15 Marketplace items</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#8A8F98] shrink-0 mt-0.5" />
                  <span>Contextual developer ads</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setSimulatedTier('free')}
              className="mt-4 w-full py-2 rounded-lg text-xs font-semibold border border-white/10 hover:bg-white/5 transition-colors"
            >
              {simulatedTier === 'free' ? 'Current Plan' : 'Switch to Free'}
            </button>
          </div>

          {/* Pro Builder Tier */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between relative ${
              simulatedTier === 'pro'
                ? 'border-[#70E000] bg-[#70E000]/[0.06]'
                : 'border-[#70E000]/50 bg-[#121218]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#70E000]">Pro Builder</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#70E000]/20 text-[#70E000]">
                  Recommended
                </span>
              </div>
              <div className="text-2xl font-extrabold mb-3">
                $12<span className="text-xs font-normal text-[#8A8F98]">/mo</span>
              </div>
              <ul className="space-y-2 text-xs text-[#EDEDED]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>100% Ad-Free workspace</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>Unlimited 7-Persona AI Roundtable</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>Full 424+ aitmpl.com Marketplace catalog</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#70E000] shrink-0 mt-0.5" />
                  <span>AST Self-Healing Fixer &amp; cloud proxy routing</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={handleSimulatePro}
              className="mt-4 w-full py-2.5 rounded-lg text-xs font-extrabold bg-[#70E000] text-[#050505] hover:bg-[#A3E635] transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-[#70E000]/20"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{simulatedTier === 'pro' ? 'Pro Active (Simulated)' : 'Simulate Pro Activation'}</span>
            </button>
          </div>

          {/* Team Tier */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between ${
              simulatedTier === 'team'
                ? 'border-[#6B3CFF] bg-[#6B3CFF]/[0.08]'
                : isLight
                ? 'border-zinc-200 bg-zinc-50'
                : 'border-white/[0.08] bg-[#121215]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#a78bfa]">Team</span>
                {simulatedTier === 'team' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6B3CFF]/25 text-[#c4b5fd]">Active</span>
                )}
              </div>
              <div className="text-2xl font-extrabold mb-3">
                $29<span className="text-xs font-normal text-[#8A8F98]">/seat/mo</span>
              </div>
              <ul className="space-y-2 text-xs text-[#A0A0A5]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#a78bfa] shrink-0 mt-0.5" />
                  <span>Everything in Pro Builder</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#a78bfa] shrink-0 mt-0.5" />
                  <span>Shared team MCP &amp; skill registries</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#a78bfa] shrink-0 mt-0.5" />
                  <span>Custom agent persona sync</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#a78bfa] shrink-0 mt-0.5" />
                  <span>Enterprise RBAC &amp; audit trails</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => {
                setSimulatedTier('team');
                closeBillingModal();
              }}
              className="mt-4 w-full py-2 rounded-lg text-xs font-bold bg-[#6B3CFF] text-white hover:bg-[#7c52ff] transition-colors flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{simulatedTier === 'team' ? 'Team Active' : 'Simulate Team Tier'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Unit Economics & Revenue Projection Card */}
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowEconomics((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold hover:bg-white/[0.03] transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <TrendingUp className="w-3.5 h-3.5 text-[#70E000]" />
              <span>Unit Economics &amp; Revenue Projection (Investor Demo Summary)</span>
            </span>
            {showEconomics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showEconomics && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-t border-white/[0.06]">
              <div className="p-3 rounded-lg bg-black/25 border border-white/[0.05]">
                <div className="text-[10px] uppercase text-[#8A8F98] font-bold">Gross Margin (Pro)</div>
                <div className="text-lg font-extrabold text-[#70E000] mt-0.5">84%</div>
                <div className="text-[11px] text-[#8A8F98]">Local-first compute keeps server COGS under $1.90/user/mo.</div>
              </div>
              <div className="p-3 rounded-lg bg-black/25 border border-white/[0.05]">
                <div className="text-[10px] uppercase text-[#8A8F98] font-bold">Free Tier Monetization</div>
                <div className="text-lg font-extrabold text-[#c4b5fd] mt-0.5">$1.40 RPM</div>
                <div className="text-[11px] text-[#8A8F98]">Contextual developer tool sponsors cover free-tier distribution.</div>
              </div>
              <div className="p-3 rounded-lg bg-black/25 border border-white/[0.05]">
                <div className="text-[10px] uppercase text-[#8A8F98] font-bold">Year 1 Target ARR</div>
                <div className="text-lg font-extrabold text-white mt-0.5">$1.08M</div>
                <div className="text-[11px] text-[#8A8F98]">7,500 Pro/Team seats across 150K total active workspaces.</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
