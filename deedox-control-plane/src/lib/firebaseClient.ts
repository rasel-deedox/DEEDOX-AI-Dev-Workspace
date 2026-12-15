import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type {
  AdCampaign,
  AdDisplaySettings,
  GlobalFlags,
  OrderRecord,
  PricingPlansConfig,
  PromoCodeRecord,
  UserAccount,
} from './types';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAPO3XhdWboed5RXvE2rUfdSk676d70nZQ',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'deedox-ai-workspace.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'deedox-ai-workspace',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:272069557271:web:584be90e63301ce74df052',
};

export function isFirebaseClientConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

async function loadFirebaseModules() {
  const [appMod, authMod, fsMod] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  return { appMod, authMod, fsMod };
}

async function ensureFirebaseApp(): Promise<{
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore');
} | null> {
  if (typeof window === 'undefined' || !isFirebaseClientConfigured()) return null;
  try {
    const { appMod, authMod, fsMod } = await loadFirebaseModules();
    if (!appInstance) {
      appInstance =
        appMod.getApps().length > 0 ? appMod.getApps()[0] : appMod.initializeApp(firebaseConfig);
    }
    if (!authInstance) authInstance = authMod.getAuth(appInstance);
    if (!dbInstance) dbInstance = fsMod.getFirestore(appInstance);
    return { app: appInstance, auth: authInstance, db: dbInstance, authMod, fsMod };
  } catch {
    return null;
  }
}

function toIsoString(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as any).toDate === 'function') {
    return (val as any).toDate().toISOString();
  }
  return '';
}

export interface LiveUserAccount extends UserAccount {
  photoURL?: string;
  isOnline?: boolean;
  lastLoginAt?: string;
  appVersion?: string;
  platform?: string;
}

export function subscribeToLiveUsers(
  onUsers: (users: LiveUserAccount[]) => void,
  onError?: (errCode: string) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) {
      if (!ctx) onError?.('firebase-not-configured');
      return;
    }
    const { db, fsMod } = ctx;
    unsub = fsMod.onSnapshot(
      fsMod.collection(db, 'users'),
      (snap) => {
        const list: LiveUserAccount[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: data.uid || d.id,
            email: data.email || '',
            displayName: data.displayName || (data.email ? String(data.email).split('@')[0] : 'Builder'),
            photoURL: data.photoURL || '',
            plan: data.plan === 'pro' || data.plan === 'team' ? data.plan : 'free',
            status: data.status === 'banned' ? 'banned' : 'active',
            usedMinutesToday: typeof data.usedMinutesToday === 'number' ? data.usedMinutesToday : 0,
            isOnline: Boolean(data.isOnline),
            lastLoginAt: toIsoString(data.lastLoginAt) || toIsoString(data.updatedAt),
            lastSeenAt: toIsoString(data.lastSeenAt) || toIsoString(data.updatedAt),
            appVersion: data.appVersion || '',
            platform: data.platform || '',
          };
        });
        list.sort((a, b) => {
          const ta = new Date(a.lastLoginAt || a.lastSeenAt || 0).getTime();
          const tb = new Date(b.lastLoginAt || b.lastSeenAt || 0).getTime();
          return tb - ta;
        });
        onUsers(list);
      },
      (err) => onError?.(err?.code || err?.message || 'firestore-read-error')
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeToLiveOrdersCount(
  onCount: (count: number) => void,
  onError?: (errCode: string) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) return;
    unsub = ctx.fsMod.onSnapshot(
      ctx.fsMod.collection(ctx.db, 'orders'),
      (snap) => onCount(snap.size),
      (err) => onError?.(err?.code || err?.message || 'orders-read-error')
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeToLiveOrders(
  onOrders: (orders: OrderRecord[]) => void,
  onError?: (errCode: string) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) return;
    unsub = ctx.fsMod.onSnapshot(
      ctx.fsMod.collection(ctx.db, 'orders'),
      (snap) => {
        const list: OrderRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            orderId: data.orderId || d.id,
            uid: data.uid || '',
            email: data.email || '',
            displayName: data.displayName || '',
            planPurchased: data.planPurchased || 'pro',
            amount: data.amount || '$12.00',
            paymentMethod: data.paymentMethod || 'card',
            status:
              data.status === 'PENDING_APPROVAL' || data.status === 'REJECTED'
                ? data.status
                : 'COMPLETED',
            createdAt: toIsoString(data.createdAt) || '',
          };
        });
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        onOrders(list);
      },
      (err) => onError?.(err?.code || err?.message || 'orders-read-error')
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function approveOrRejectOrder(
  orderId: string,
  uid: string,
  planPurchased: string,
  action: 'approve' | 'reject'
): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase Firestore not initialized.');
  const { db, fsMod } = ctx;
  const nextStatus = action === 'approve' ? 'COMPLETED' : 'REJECTED';
  await fsMod.setDoc(
    fsMod.doc(db, 'orders', orderId),
    { status: nextStatus, updatedAt: new Date().toISOString() },
    { merge: true }
  );
  if (action === 'approve' && uid) {
    const nextPlan = planPurchased === 'team' ? 'team' : 'pro';
    await fsMod.setDoc(
      fsMod.doc(db, 'users', uid),
      { plan: nextPlan, subscriptionStatus: 'active', updatedAt: new Date().toISOString() },
      { merge: true }
    );
  }
}

export async function loadPricingPlansFromFirestore(): Promise<PricingPlansConfig | null> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) return null;
  try {
    const snap = await ctx.fsMod.getDoc(ctx.fsMod.doc(ctx.db, 'system_config', 'pricing_plans'));
    return snap.exists() ? (snap.data() as PricingPlansConfig) : null;
  } catch {
    return null;
  }
}

export async function savePricingPlansToFirestore(plans: PricingPlansConfig): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase Firestore not initialized.');
  await ctx.fsMod.setDoc(
    ctx.fsMod.doc(ctx.db, 'system_config', 'pricing_plans'),
    { ...plans, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export function subscribeToLiveAdsAdmin(
  onAds: (ads: AdCampaign[]) => void,
  onStatus?: (connected: boolean, err?: string) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) {
      if (!ctx) onStatus?.(false, 'Firebase not configured');
      return;
    }
    const { db, fsMod } = ctx;
    unsub = fsMod.onSnapshot(
      fsMod.collection(db, 'ads'),
      (snap) => {
        const list: AdCampaign[] = snap.docs.map((d) => {
          const data = d.data() as Partial<AdCampaign>;
          const placements = Array.isArray(data.placements)
            ? data.placements
            : data.placement
            ? [data.placement as any]
            : data.zone
            ? [data.zone]
            : ['desktop_sidebar'];
          return {
            id: d.id,
            title: data.title || 'Sponsored',
            body: data.description || data.body || '',
            description: data.description || data.body || '',
            imageUrl: data.thumbnailUrl || data.imageUrl || '',
            thumbnailUrl: data.thumbnailUrl || data.imageUrl || '',
            badgeText: data.badgeText || 'SPONSORED',
            format: data.format || 'text_card',
            ctaLabel: data.ctaText || data.ctaLabel || 'Explore Now',
            ctaText: data.ctaText || data.ctaLabel || 'Explore Now',
            targetUrl: data.targetUrl || 'https://deedoxstudio.com',
            zone: (data.placement || data.zone || placements[0] || 'desktop_sidebar') as any,
            placement: data.placement || data.zone || placements[0] || 'desktop_sidebar',
            placements,
            priority: Number(data.priority || 1),
            active: data.active !== false,
            impressions: Number(data.impressions || 0),
            clicks: Number(data.clicks || 0),
            updatedAt: toIsoString(data.updatedAt) || new Date().toISOString(),
          };
        });
        list.sort((a, b) => (a.priority || 99) - (b.priority || 99));
        onStatus?.(true);
        onAds(list);
      },
      (err) => onStatus?.(false, err?.code || err?.message)
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAdToFirestore(ad: AdCampaign): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase not initialized');
  const placements = ad.placements && ad.placements.length > 0 ? ad.placements : [ad.zone || 'desktop_sidebar'];
  const normalized: AdCampaign = {
    ...ad,
    description: ad.description || ad.body || '',
    body: ad.body || ad.description || '',
    thumbnailUrl: ad.thumbnailUrl || ad.imageUrl || '',
    imageUrl: ad.imageUrl || ad.thumbnailUrl || '',
    badgeText: ad.badgeText || 'SPONSORED',
    ctaText: ad.ctaText || ad.ctaLabel || 'Explore Now',
    ctaLabel: ad.ctaLabel || ad.ctaText || 'Explore Now',
    placement: placements[0],
    zone: placements[0],
    placements,
    updatedAt: new Date().toISOString(),
  };
  await ctx.fsMod.setDoc(ctx.fsMod.doc(ctx.db, 'ads', normalized.id), normalized, { merge: true });
}

export function subscribeToAdSettingsAdmin(
  onSettings: (settings: AdDisplaySettings) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) return;
    unsub = ctx.fsMod.onSnapshot(
      ctx.fsMod.doc(ctx.db, 'system_config', 'ad_settings'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as Partial<AdDisplaySettings>;
        onSettings({
          globalAdsEnabled: d.globalAdsEnabled !== false,
          hideForProUsers: d.hideForProUsers !== false,
          maxAdsPerPage: Number(d.maxAdsPerPage || 2),
          scrollAdLimit: Number(d.scrollAdLimit || 5),
          autoRotateSeconds: Number(d.autoRotateSeconds ?? 6),
          updatedAt: toIsoString(d.updatedAt),
        });
      },
      () => {}
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function saveAdSettingsToFirestore(settings: AdDisplaySettings): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase not initialized');
  await ctx.fsMod.setDoc(
    ctx.fsMod.doc(ctx.db, 'system_config', 'ad_settings'),
    { ...settings, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function deleteAdFromFirestore(id: string): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) return;
  await ctx.fsMod.deleteDoc(ctx.fsMod.doc(ctx.db, 'ads', id));
}

export function subscribeToPromoCodes(onCodes: (codes: PromoCodeRecord[]) => void): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) return;
    unsub = ctx.fsMod.onSnapshot(
      ctx.fsMod.collection(ctx.db, 'promo_codes'),
      (snap) => {
        const list: PromoCodeRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            code: String(data.code || d.id).toUpperCase(),
            discountPercent: Number(data.discountPercent || 0),
            maxUses: Number(data.maxUses || 100),
            usedCount: Number(data.usedCount || 0),
            active: data.active !== false,
            applicablePlan:
              data.applicablePlan === 'pro' || data.applicablePlan === 'team'
                ? data.applicablePlan
                : 'all',
            createdAt: toIsoString(data.createdAt),
          };
        });
        onCodes(list);
      },
      () => {}
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function savePromoCodeToFirestore(promo: PromoCodeRecord): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase Firestore not initialized.');
  const normalized = promo.code.trim().toUpperCase();
  await ctx.fsMod.setDoc(
    ctx.fsMod.doc(ctx.db, 'promo_codes', normalized),
    {
      ...promo,
      code: normalized,
      createdAt: promo.createdAt || new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function deletePromoCodeFromFirestore(code: string): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase Firestore not initialized.');
  await ctx.fsMod.deleteDoc(ctx.fsMod.doc(ctx.db, 'promo_codes', code.trim().toUpperCase()));
}

export async function updateFirestoreUser(
  uid: string,
  patch: Partial<{
    plan: 'free' | 'pro' | 'team';
    status: 'active' | 'banned';
    usedMinutesToday: number;
    subscriptionStatus: 'active' | 'none';
  }>
): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) throw new Error('Firebase Firestore not initialized.');
  await ctx.fsMod.setDoc(
    ctx.fsMod.doc(ctx.db, 'users', uid),
    { ...patch, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export function subscribeToGlobalFlagsAdmin(
  onFlags: (flags: Partial<GlobalFlags>) => void
): () => void {
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void ensureFirebaseApp().then((ctx) => {
    if (cancelled || !ctx) return;
    unsub = ctx.fsMod.onSnapshot(
      ctx.fsMod.doc(ctx.db, 'system_config', 'global_flags'),
      (snap) => {
        if (snap.exists()) onFlags(snap.data() as Partial<GlobalFlags>);
      },
      () => {}
    );
  });
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function syncGlobalFlagsToFirestore(flags: Partial<GlobalFlags>): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) return;
  try {
    await ctx.fsMod.setDoc(
      ctx.fsMod.doc(ctx.db, 'system_config', 'global_flags'),
      { ...flags, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {}
}

export async function signInAdminWithGoogle(): Promise<{ email: string; name: string }> {
  const ctx = await ensureFirebaseApp();
  if (!ctx) {
    throw new Error('Firebase client keys are not configured. Use Master Admin PIN.');
  }
  const provider = new ctx.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await ctx.authMod.signInWithPopup(ctx.auth, provider);
  return {
    email: (result.user.email || '').toLowerCase(),
    name: result.user.displayName || 'Admin',
  };
}

export async function signOutFirebaseClient(): Promise<void> {
  const ctx = await ensureFirebaseApp();
  if (ctx) {
    try {
      await ctx.authMod.signOut(ctx.auth);
    } catch {}
  }
}
