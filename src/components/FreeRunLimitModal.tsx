import React from 'react';
import { X, Crown, AlertTriangle, Layers } from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';

interface FreeRunLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onManageActiveRuns: () => void;
  currentTheme?: string;
}

export const FreeRunLimitModal: React.FC<FreeRunLimitModalProps> = ({
  isOpen,
  onClose,
  onManageActiveRuns,
  currentTheme = 'nova-dark',
}) => {
  const { projectRunCount, maxFreeRuns, openCheckoutModal } = useMonetization();

  if (!isOpen) return null;

  const isLight = currentTheme === 'soft-light';

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#050505] border-white/[0.08] text-[#EDEDED]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl border border-[#F5A623]/30 bg-[#F5A623]/10 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-[#F5A623]" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Free Plan Limit Reached ({projectRunCount}/{maxFreeRuns} Runs)</h3>
              <p className="text-[11px] text-[#8A8F98]">Upgrade to Pro for unlimited project launches</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg ${isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-[#8A8F98]'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`mt-4 text-xs leading-relaxed ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`}>
          You have reached the Free Plan cap of {maxFreeRuns} project runs. Upgrade to DEEDOX Pro ($12/mo) to unlock unlimited project launches, ad-free workspace, and full Marketplace access.
        </p>

        <div className="mt-5 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              openCheckoutModal({
                itemType: 'pro',
                itemTitle: 'DEEDOX Pro Builder',
                priceLabel: '$12/mo',
              });
            }}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
              isLight ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-white text-zinc-950 hover:bg-zinc-200'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-[#F5A623]" />
            <span>Upgrade to Pro (Unlimited Runs)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onManageActiveRuns();
            }}
            className={`py-2.5 px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
              isLight ? 'border-zinc-200 hover:bg-zinc-100 text-zinc-800' : 'border-white/[0.08] hover:bg-white/[0.06] text-[#EDEDED]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Manage Active Runs</span>
          </button>
        </div>
      </div>
    </div>
  );
};
