import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type SimulatedTier = 'free' | 'pro' | 'team';

export interface CustomSponsorAd {
  enabled: boolean;
  brand: string;
  headline: string;
  body: string;
  url: string;
  cta: string;
  imageUrl: string;
}

interface StoredMonetizationState {
  isMonetizationEnabled: boolean;
  isDemoAdsEnabled: boolean;
  simulatedTier: SimulatedTier;
  customAd: CustomSponsorAd;
}

interface MonetizationContextValue extends StoredMonetizationState {
  setMonetizationEnabled: (enabled: boolean) => void;
  setDemoAdsEnabled: (enabled: boolean) => void;
  setSimulatedTier: (tier: SimulatedTier) => void;
  setCustomAd: (ad: Partial<CustomSponsorAd>) => void;
  isBillingModalOpen: boolean;
  billingReason: string | null;
  openBillingModal: (reason?: string) => void;
  closeBillingModal: () => void;
  shouldShowAds: boolean;
  isProUnlocked: boolean;
}

const STORAGE_KEY = 'deedox_monetization_state_v1';

const DEFAULT_CUSTOM_AD: CustomSponsorAd = {
  enabled: false,
  brand: 'DEEDOX Studio',
  headline: 'Custom AI Workflows & Web Platforms',
  body: 'Build production Next.js apps and multi-agent pipelines with DEEDOX Studio.',
  url: 'https://deedoxstudio.com',
  cta: 'deedoxstudio.com',
  imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_launcher.png',
};

const DEFAULT_STATE: StoredMonetizationState = {
  isMonetizationEnabled: false,
  isDemoAdsEnabled: false,
  simulatedTier: 'free',
  customAd: DEFAULT_CUSTOM_AD,
};

const MonetizationContext = createContext<MonetizationContextValue | null>(null);

export const MonetizationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StoredMonetizationState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_STATE;
      const parsed = JSON.parse(raw);
      return {
        isMonetizationEnabled: Boolean(parsed.isMonetizationEnabled),
        isDemoAdsEnabled: Boolean(parsed.isDemoAdsEnabled),
        simulatedTier: parsed.simulatedTier === 'pro' || parsed.simulatedTier === 'team' ? parsed.simulatedTier : 'free',
        customAd: parsed.customAd ? { ...DEFAULT_CUSTOM_AD, ...parsed.customAd } : DEFAULT_CUSTOM_AD,
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [billingReason, setBillingReason] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  const setMonetizationEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, isMonetizationEnabled: enabled }));
  }, []);

  const setDemoAdsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, isDemoAdsEnabled: enabled }));
  }, []);

  const setSimulatedTier = useCallback((tier: SimulatedTier) => {
    setState((prev) => ({ ...prev, simulatedTier: tier }));
  }, []);

  const setCustomAd = useCallback((ad: Partial<CustomSponsorAd>) => {
    setState((prev) => ({ ...prev, customAd: { ...prev.customAd, ...ad } }));
  }, []);

  const openBillingModal = useCallback((reason?: string) => {
    setBillingReason(reason || null);
    setIsBillingModalOpen(true);
  }, []);

  const closeBillingModal = useCallback(() => {
    setIsBillingModalOpen(false);
    setBillingReason(null);
  }, []);

  const shouldShowAds =
    state.isMonetizationEnabled && state.isDemoAdsEnabled && state.simulatedTier === 'free';

  const isProUnlocked =
    !state.isMonetizationEnabled || state.simulatedTier === 'pro' || state.simulatedTier === 'team';

  return (
    <MonetizationContext.Provider
      value={{
        ...state,
        setMonetizationEnabled,
        setDemoAdsEnabled,
        setSimulatedTier,
        setCustomAd,
        isBillingModalOpen,
        billingReason,
        openBillingModal,
        closeBillingModal,
        shouldShowAds,
        isProUnlocked,
      }}
    >
      {children}
    </MonetizationContext.Provider>
  );
};

export function useMonetization(): MonetizationContextValue {
  const ctx = useContext(MonetizationContext);
  if (!ctx) {
    throw new Error('useMonetization must be used within a MonetizationProvider');
  }
  return ctx;
}
