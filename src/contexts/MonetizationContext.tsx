import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { subscribeToUserProfile } from '../services/firebaseAuthService';
import {
  attachAuthSessionSync,
  DEFAULT_PRICING_PLANS,
  flushPendingUserSyncs,
  subscribeToGlobalFlags,
  subscribeToPricingPlans,
  syncUserToFirestore,
  updatePresenceHeartbeat,
  type PricingPlansConfig,
  type SyncHealthState,
} from '../services/firestoreSync';
import {
  DEFAULT_AD_SETTINGS,
  subscribeToAdDisplaySettings,
  subscribeToUnifiedAds,
  type AdDisplaySettings,
  type UnifiedAdCampaign,
} from '../services/adEngine';

export type SimulatedTier = 'free' | 'pro' | 'team';

export const IS_WEB_DEMO =
  import.meta.env.VITE_WEB_DEMO === 'true' ||
  (typeof window !== 'undefined' &&
    !(window as any).electronAPI &&
    window.location.pathname.includes('/app-demo'));
if (IS_WEB_DEMO && typeof window !== 'undefined') {
  (window as any).__DEEDOX_DEMO_REV__ = '20261215-r2';
}

export interface CustomSponsorAd {
  enabled: boolean;
  brand: string;
  headline: string;
  body: string;
  url: string;
  cta: string;
  imageUrl: string;
}

export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  plan: SimulatedTier;
  status?: 'active' | 'banned';
  subscriptionStatus: 'active' | 'none';
  isJudgeDemo?: boolean;
  passkeyToken?: string;
  syncMode: 'online' | 'offline';
  updatedAt: string;
}

export interface CheckoutTarget {
  isOpen: boolean;
  itemType: 'pro' | 'team' | 'bundle';
  itemTitle: string;
  priceLabel: string;
  bundleId?: string;
}

interface StoredMonetizationState {
  isMonetizationEnabled: boolean;
  isDemoAdsEnabled: boolean;
  simulatedTier: SimulatedTier;
  customAd: CustomSponsorAd;
  projectRunCount: number;
  unlockedBundleIds: string[];
  authUser: AuthUserProfile | null;
}

export interface MonetizationContextValue extends StoredMonetizationState {
  isEnforcementEnabled: boolean;
  maxFreeRuns: number;
  canLaunchProject: boolean;
  isBanned: boolean;
  setMonetizationEnabled: (enabled: boolean) => void;
  setDemoAdsEnabled: (enabled: boolean) => void;
  setSimulatedTier: (tier: SimulatedTier) => void;
  setCustomAd: (ad: Partial<CustomSponsorAd>) => void;
  incrementProjectRun: () => void;
  resetProjectRuns: () => void;
  unlockBundle: (bundleId: string) => void;
  isBundleUnlocked: (bundleId: string) => boolean;
  setAuthUser: (user: AuthUserProfile | null) => void;
  isBillingModalOpen: boolean;
  billingReason: string | null;
  openBillingModal: (reason?: string) => void;
  closeBillingModal: () => void;
  isAuthModalOpen: boolean;
  authPromptReason: string | null;
  openAuthModal: (reason?: string) => void;
  closeAuthModal: () => void;
  checkoutState: CheckoutTarget;
  openCheckoutModal: (target: Omit<CheckoutTarget, 'isOpen'>) => void;
  closeCheckoutModal: () => void;
  shouldShowAds: boolean;
  isProUnlocked: boolean;
  demoFeaturesEnabled: boolean;
  demoAiEnabled: boolean;
  autoApprovePurchases: boolean;
  pricingPlans: PricingPlansConfig;
  liveAds: UnifiedAdCampaign[];
  adSettings: AdDisplaySettings;
  syncHealth: SyncHealthState;
  forceSyncNow: () => Promise<void>;
}

const STORAGE_KEY = 'deedox_monetization_state_v1';
const MAX_FREE_RUNS = 5;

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
  projectRunCount: 0,
  unlockedBundleIds: [],
  authUser: null,
};

const DEFAULT_CHECKOUT_STATE: CheckoutTarget = {
  isOpen: false,
  itemType: 'pro',
  itemTitle: 'DEEDOX Pro Builder',
  priceLabel: '$12/mo',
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
        projectRunCount: typeof parsed.projectRunCount === 'number' ? Math.max(0, parsed.projectRunCount) : 0,
        unlockedBundleIds: Array.isArray(parsed.unlockedBundleIds) ? parsed.unlockedBundleIds : [],
        authUser: parsed.authUser || null,
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [billingReason, setBillingReason] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.authUser?.uid || parsed?.authUser?.passkeyToken) return false;
      }
      return !localStorage.getItem('deedox_auth_prompt_dismissed');
    } catch {
      return false;
    }
  });
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [checkoutState, setCheckoutState] = useState<CheckoutTarget>(DEFAULT_CHECKOUT_STATE);
  const [demoFeaturesEnabled, setDemoFeaturesEnabled] = useState<boolean>(true);
  const [demoAiEnabled, setDemoAiEnabled] = useState<boolean>(true);
  const [autoApprovePurchases, setAutoApprovePurchases] = useState<boolean>(true);
  const [pricingPlans, setPricingPlans] = useState<PricingPlansConfig>(DEFAULT_PRICING_PLANS);
  const [liveAds, setLiveAds] = useState<UnifiedAdCampaign[]>([]);
  const [adSettings, setAdSettings] = useState<AdDisplaySettings>(DEFAULT_AD_SETTINGS);
  const [syncHealth, setSyncHealth] = useState<SyncHealthState>({
    connected: false,
    lastSyncedAt: null,
    lastError: null,
  });
  const [pendingCheckoutTarget, setPendingCheckoutTarget] = useState<Omit<CheckoutTarget, 'isOpen'> | null>(null);

  // Hydrate from Electron entitlement-cache.json on mount
  useEffect(() => {
    const hydrateFromDisk = async () => {
      try {
        const cached = await (window as any).electronAPI?.readEntitlementCache?.();
        if (cached && cached.uid) {
          setState((prev) => ({
            ...prev,
            authUser: prev.authUser || cached,
            simulatedTier: prev.authUser ? prev.simulatedTier : (cached.plan || prev.simulatedTier),
          }));
        }
      } catch {
        // Ignore IPC fallback errors
      }
    };
    hydrateFromDisk();
  }, []);

  // Phase 2 & 4: Real-time Firestore onSnapshot listener, session sync, 60s heartbeat, and global flags
  useEffect(() => {
    const configEndpoint = IS_WEB_DEMO
      ? 'https://deedox-ai-gateway.deedox-lab.workers.dev/v1/public-config'
      : 'https://deedox-control-plane.deedox-lab.workers.dev/api/v1/client-config';

    fetch(configEndpoint, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg?.flags) {
          if (typeof cfg.flags.demoFeaturesEnabled === 'boolean') {
            setDemoFeaturesEnabled(cfg.flags.demoFeaturesEnabled);
          }
          if (typeof cfg.flags.demoAiEnabled === 'boolean') {
            setDemoAiEnabled(cfg.flags.demoAiEnabled);
          }
          if (typeof cfg.flags.autoApprovePurchases === 'boolean') {
            setAutoApprovePurchases(cfg.flags.autoApprovePurchases);
          }
          if (typeof cfg.flags.contextualAdsEnabled === 'boolean') {
            setState((prev) => ({ ...prev, isDemoAdsEnabled: cfg.flags.contextualAdsEnabled }));
          }
          if (typeof cfg.flags.monetizationEnforcement === 'boolean') {
            setState((prev) => ({ ...prev, isMonetizationEnabled: cfg.flags.monetizationEnforcement }));
          }
        }
      })
      .catch(() => {});

    if (IS_WEB_DEMO) {
      return;
    }

    const unsubAuth = attachAuthSessionSync((syncedProfile) => {
      setSyncHealth({ connected: true, lastSyncedAt: new Date().toISOString(), lastError: null });
      setState((prev) => ({
        ...prev,
        authUser: syncedProfile,
        simulatedTier: syncedProfile.plan,
      }));
    });

    const unsubFlags = subscribeToGlobalFlags(
      (flags) => {
        setSyncHealth((prev) => ({ ...prev, connected: true, lastSyncedAt: new Date().toISOString() }));
        if (typeof flags.demoFeaturesEnabled === 'boolean') {
          setDemoFeaturesEnabled(flags.demoFeaturesEnabled);
        }
        if (typeof (flags as any).demoAiEnabled === 'boolean') {
          setDemoAiEnabled((flags as any).demoAiEnabled);
        }
        if (typeof flags.autoApprovePurchases === 'boolean') {
          setAutoApprovePurchases(flags.autoApprovePurchases);
        }
        if (typeof flags.defaultAiModel === 'string' && flags.defaultAiModel.trim()) {
          (window as any).electronAPI?.saveSettings?.({ openRouterModel: flags.defaultAiModel.trim() }).catch(() => {});
        }
        setState((prev) => ({
          ...prev,
          isMonetizationEnabled:
            typeof flags.monetizationEnforcement === 'boolean'
              ? flags.monetizationEnforcement
              : prev.isMonetizationEnabled,
          isDemoAdsEnabled:
            typeof flags.contextualAdsEnabled === 'boolean'
              ? flags.contextualAdsEnabled
              : prev.isDemoAdsEnabled,
        }));
      },
      (errCode) => {
        setSyncHealth((prev) => ({ ...prev, lastError: errCode }));
      }
    );

    const unsubPricing = subscribeToPricingPlans((plans) => {
      setPricingPlans(plans);
    });

    const unsubAds = subscribeToUnifiedAds((ads) => {
      setLiveAds(ads);
    });

    const unsubAdSettings = subscribeToAdDisplaySettings((s) => {
      setAdSettings(s);
    });

    const handleOnline = () => {
      void flushPendingUserSyncs();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      unsubAuth();
      unsubFlags();
      unsubPricing();
      unsubAds();
      unsubAdSettings();
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    const uid = state.authUser?.uid;
    const email = state.authUser?.email || '';
    const displayName = state.authUser?.displayName;
    const photoURL = state.authUser?.photoURL;
    if (!uid) return;

    void syncUserToFirestore({ uid, email, displayName, photoURL }).then((res) => {
      if (res.ok) {
        setSyncHealth({ connected: true, lastSyncedAt: new Date().toISOString(), lastError: null });
      } else if (res.error && !res.error.includes('Non-Firebase')) {
        setSyncHealth((prev) => ({ ...prev, connected: false, lastError: res.error || null }));
      }
    });

    const unsubscribe = subscribeToUserProfile(uid, (patch) => {
      setSyncHealth({ connected: true, lastSyncedAt: new Date().toISOString(), lastError: null });
      setState((prev) => {
        if (!prev.authUser || prev.authUser.uid !== uid) return prev;
        const nextPlan = patch.plan || prev.authUser.plan;
        const nextStatus = patch.status || prev.authUser.status || 'active';
        if (
          nextPlan === prev.authUser.plan &&
          nextStatus === (prev.authUser.status || 'active') &&
          nextPlan === prev.simulatedTier
        ) {
          return prev;
        }
        const nextUser: AuthUserProfile = {
          ...prev.authUser,
          plan: nextPlan,
          status: nextStatus,
          subscriptionStatus: nextPlan === 'free' ? 'none' : 'active',
          updatedAt: new Date().toISOString(),
        };
        (window as any).electronAPI?.writeEntitlementCache?.(nextUser).catch(() => {});
        return {
          ...prev,
          authUser: nextUser,
          simulatedTier: nextPlan,
        };
      });
    });

    const heartbeatTimer = window.setInterval(() => {
      void updatePresenceHeartbeat(uid, true);
    }, 60000);

    const handleBeforeUnload = () => {
      void updatePresenceHeartbeat(uid, false);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubscribe();
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [state.authUser?.uid]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  const setMonetizationEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      isMonetizationEnabled: enabled,
      isDemoAdsEnabled: enabled ? true : prev.isDemoAdsEnabled,
    }));
  }, []);

  const setDemoAdsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, isDemoAdsEnabled: enabled }));
  }, []);

  const setSimulatedTier = useCallback((tier: SimulatedTier) => {
    setState((prev) => {
      const nextAuthUser = prev.authUser
        ? {
            ...prev.authUser,
            plan: tier,
            subscriptionStatus: tier === 'free' ? ('none' as const) : ('active' as const),
            updatedAt: new Date().toISOString(),
          }
        : null;
      if (nextAuthUser) {
        (window as any).electronAPI?.writeEntitlementCache?.(nextAuthUser).catch(() => {});
      }
      return { ...prev, simulatedTier: tier, authUser: nextAuthUser };
    });
  }, []);

  const setCustomAd = useCallback((ad: Partial<CustomSponsorAd>) => {
    setState((prev) => ({ ...prev, customAd: { ...prev.customAd, ...ad } }));
  }, []);

  const incrementProjectRun = useCallback(() => {
    setState((prev) => ({ ...prev, projectRunCount: prev.projectRunCount + 1 }));
  }, []);

  const resetProjectRuns = useCallback(() => {
    setState((prev) => ({ ...prev, projectRunCount: 0 }));
  }, []);

  const unlockBundle = useCallback((bundleId: string) => {
    setState((prev) => {
      if (prev.unlockedBundleIds.includes(bundleId)) return prev;
      return { ...prev, unlockedBundleIds: [...prev.unlockedBundleIds, bundleId] };
    });
  }, []);

  const isBundleUnlocked = useCallback(
    (bundleId: string) => {
      return state.unlockedBundleIds.includes(bundleId);
    },
    [state.unlockedBundleIds]
  );

  const setAuthUser = useCallback((user: AuthUserProfile | null) => {
    setState((prev) => ({
      ...prev,
      authUser: user,
      simulatedTier: user ? user.plan : 'free',
    }));
    if (user) {
      (window as any).electronAPI?.writeEntitlementCache?.(user).catch(() => {});
      setPendingCheckoutTarget((pending) => {
        if (pending) {
          setCheckoutState({ ...pending, isOpen: true });
        }
        return null;
      });
    } else {
      (window as any).electronAPI?.writeEntitlementCache?.(null).catch(() => {});
    }
  }, []);

  const openBillingModal = useCallback((reason?: string) => {
    if (IS_WEB_DEMO) return;
    setBillingReason(reason || null);
    setIsBillingModalOpen(true);
  }, []);

  const closeBillingModal = useCallback(() => {
    setIsBillingModalOpen(false);
    setBillingReason(null);
  }, []);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthPromptReason(reason || null);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    try {
      localStorage.setItem('deedox_auth_prompt_dismissed', '1');
    } catch {}
    setAuthPromptReason(null);
    setPendingCheckoutTarget(null);
    setIsAuthModalOpen(false);
  }, []);

  // Phase 3: Mandatory Gmail/OTP Login before Checkout
  const openCheckoutModal = useCallback(
    (target: Omit<CheckoutTarget, 'isOpen'>) => {
      if (IS_WEB_DEMO) return;
      if (!state.authUser) {
        setPendingCheckoutTarget(target);
        setAuthPromptReason('Sign in with your Gmail account to purchase and activate Pro.');
        setIsAuthModalOpen(true);
        return;
      }
      setCheckoutState({ ...target, isOpen: true });
    },
    [state.authUser]
  );

  const closeCheckoutModal = useCallback(() => {
    setCheckoutState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const forceSyncNow = useCallback(async () => {
    if (!state.authUser) return;
    const res = await syncUserToFirestore({
      uid: state.authUser.uid,
      email: state.authUser.email,
      displayName: state.authUser.displayName,
      photoURL: state.authUser.photoURL,
    });
    if (res.ok && res.profile) {
      setSyncHealth({ connected: true, lastSyncedAt: new Date().toISOString(), lastError: null });
      setState((prev) => ({
        ...prev,
        authUser: res.profile!,
        simulatedTier: res.profile!.plan,
      }));
    } else {
      setSyncHealth((prev) => ({ ...prev, connected: false, lastError: res.error || 'Sync failed' }));
    }
  }, [state.authUser]);

  const isPaidUser = state.simulatedTier === 'pro' || state.simulatedTier === 'team';
  const shouldShowAds =
    !IS_WEB_DEMO &&
    adSettings.globalAdsEnabled &&
    (state.isDemoAdsEnabled || liveAds.length > 0) &&
    (!adSettings.hideForProUsers || !isPaidUser);

  const isProUnlocked =
    IS_WEB_DEMO || !state.isMonetizationEnabled || state.simulatedTier === 'pro' || state.simulatedTier === 'team';

  const canLaunchProject =
    IS_WEB_DEMO || !state.isMonetizationEnabled || state.simulatedTier !== 'free' || state.projectRunCount < MAX_FREE_RUNS;

  const isBanned = state.authUser?.status === 'banned';

  return (
    <MonetizationContext.Provider
      value={{
        ...state,
        isEnforcementEnabled: state.isMonetizationEnabled,
        maxFreeRuns: MAX_FREE_RUNS,
        canLaunchProject,
        isBanned,
        setMonetizationEnabled,
        setDemoAdsEnabled,
        setSimulatedTier,
        setCustomAd,
        incrementProjectRun,
        resetProjectRuns,
        unlockBundle,
        isBundleUnlocked,
        setAuthUser,
        isBillingModalOpen,
        billingReason,
        openBillingModal,
        closeBillingModal,
        isAuthModalOpen,
        authPromptReason,
        openAuthModal,
        closeAuthModal,
        checkoutState,
        openCheckoutModal,
        closeCheckoutModal,
        shouldShowAds,
        isProUnlocked,
        demoFeaturesEnabled,
        demoAiEnabled,
        autoApprovePurchases,
        pricingPlans,
        liveAds,
        adSettings,
        syncHealth,
        forceSyncNow,
      }}
    >
      {children}
    </MonetizationContext.Provider>
  );
};

export const MonetizationAndAuthProvider = MonetizationProvider;

export function useMonetization(): MonetizationContextValue {
  const ctx = useContext(MonetizationContext);
  if (!ctx) {
    throw new Error('useMonetization must be used within a MonetizationProvider');
  }
  return ctx;
}

export const useMonetizationAndAuth = useMonetization;
