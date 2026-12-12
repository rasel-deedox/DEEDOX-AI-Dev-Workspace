import React from 'react';
import { useMonetization } from '../contexts/MonetizationContext';
import { SubscriptionPage } from './SubscriptionPage';

interface PlansBillingModalProps {
  currentTheme?: string;
}

export const PlansBillingModal: React.FC<PlansBillingModalProps> = ({
  currentTheme = 'nova-dark',
}) => {
  const { isBillingModalOpen, closeBillingModal } = useMonetization();

  if (!isBillingModalOpen) return null;

  const isLight = currentTheme === 'soft-light';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div
        className={`w-full max-w-4xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#07070A]/95 border-white/[0.08] text-[#F4F4F6]'
        }`}
      >
        <SubscriptionPage currentTheme={currentTheme} onClose={closeBillingModal} />
      </div>
    </div>
  );
};
