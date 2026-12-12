import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  type Firestore,
} from 'firebase/firestore';
import type { AdCampaign, GlobalFlags, OrderRecord, PricingPlansConfig, PromoCodeRecord, UserAccount } from './types';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
};

export function isFirebaseClientConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseClientConfigured()) return null;
  try {
    if (!appInstance) {
      appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    }
    return appInstance;
  } catch {
    return null;
  }
}

export function getFirebaseClientAuth(): Auth | null {
  const app = ensureFirebaseApp();
  if (!app) return null;
  if (!authInstance) authInstance = getAuth(app);
  return authInstance;
}

export function getFirebaseClientDb(): Firestore | null {
  const app = ensureFirebaseApp();
  if (!app) return null;
  if (!dbInstance) dbInstance = getFirestore(app);
  return dbInstance;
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
  const db = getFirebaseClientDb();
  if (!db) {
    onError?.('firebase-not-configured');
    return () => {};
  }
  return onSnapshot(
    collection(db, 'users'),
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
    (err) => {
      onError?.(err?.code || err?.message || 'firestore-read-error');
    }
  );
}

export function subscribeToLiveOrdersCount(
  onCount: (count: number) => void,
  onError?: (errCode: string) => void
): () => void {
  const db = getFirebaseClientDb();
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'orders'),
    (snap) => onCount(snap.size),
    (err) => onError?.(err?.code || err?.message || 'orders-read-error')
  );
}

export function subscribeToLiveOrders(
  onOrders: (orders: OrderRecord[]) => void,
  onError?: (errCode: string) => void
): () => void {
  const db = getFirebaseClientDb();
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'orders'),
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
}

export async function approveOrRejectOrder(
  orderId: string,
  uid: string,
  planPurchased: string,
  action: 'approve' | 'reject'
): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) throw new Error('Firebase Firestore not initialized.');
  const nextStatus = action === 'approve' ? 'COMPLETED' : 'REJECTED';
  await setDoc(
    doc(db, 'orders', orderId),
    { status: nextStatus, updatedAt: new Date().toISOString() },
    { merge: true }
  );
  if (action === 'approve' && uid) {
    const nextPlan = planPurchased === 'team' ? 'team' : 'pro';
    await setDoc(
      doc(db, 'users', uid),
      { plan: nextPlan, subscriptionStatus: 'active', updatedAt: new Date().toISOString() },
      { merge: true }
    );
  }
}

export async function loadPricingPlansFromFirestore(): Promise<PricingPlansConfig | null> {
  const db = getFirebaseClientDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'system_config', 'pricing_plans'));
    return snap.exists() ? (snap.data() as PricingPlansConfig) : null;
  } catch {
    return null;
  }
}

export async function savePricingPlansToFirestore(plans: PricingPlansConfig): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) throw new Error('Firebase Firestore not initialized.');
  await setDoc(
    doc(db, 'system_config', 'pricing_plans'),
    { ...plans, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export function subscribeToLiveAdsAdmin(
  onAds: (ads: AdCampaign[]) => void
): () => void {
  const db = getFirebaseClientDb();
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'ads'),
    (snap) => {
      const list: AdCampaign[] = snap.docs.map((d) => ({
        ...(d.data() as AdCampaign),
        id: d.id,
      }));
      list.sort((a, b) => (a.priority || 99) - (b.priority || 99));
      onAds(list);
    },
    () => {}
  );
}

export async function saveAdToFirestore(ad: AdCampaign): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) return;
  await setDoc(doc(db, 'ads', ad.id), ad, { merge: true });
}

export async function deleteAdFromFirestore(id: string): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) return;
  await deleteDoc(doc(db, 'ads', id));
}

export function subscribeToPromoCodes(
  onCodes: (codes: PromoCodeRecord[]) => void
): () => void {
  const db = getFirebaseClientDb();
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'promo_codes'),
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
}

export async function savePromoCodeToFirestore(promo: PromoCodeRecord): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) throw new Error('Firebase Firestore not initialized.');
  const normalized = promo.code.trim().toUpperCase();
  await setDoc(
    doc(db, 'promo_codes', normalized),
    {
      ...promo,
      code: normalized,
      createdAt: promo.createdAt || new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function deletePromoCodeFromFirestore(code: string): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) throw new Error('Firebase Firestore not initialized.');
  await deleteDoc(doc(db, 'promo_codes', code.trim().toUpperCase()));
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
  const db = getFirebaseClientDb();
  if (!db) throw new Error('Firebase Firestore not initialized.');
  await setDoc(
    doc(db, 'users', uid),
    {
      ...patch,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export function subscribeToGlobalFlagsAdmin(
  onFlags: (flags: Partial<GlobalFlags>) => void
): () => void {
  const db = getFirebaseClientDb();
  if (!db) return () => {};
  return onSnapshot(
    doc(db, 'system_config', 'global_flags'),
    (snap) => {
      if (snap.exists()) {
        onFlags(snap.data() as Partial<GlobalFlags>);
      }
    },
    () => {}
  );
}

export async function syncGlobalFlagsToFirestore(flags: Partial<GlobalFlags>): Promise<void> {
  const db = getFirebaseClientDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, 'system_config', 'global_flags'),
      {
        ...flags,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Ignore if admin is PIN-only without Firebase auth token
  }
}

export async function signInAdminWithGoogle(): Promise<{ email: string; name: string }> {
  const auth = getFirebaseClientAuth();
  if (!auth) {
    throw new Error('Firebase client keys are not configured. Use Master Admin PIN.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return {
    email: (result.user.email || '').toLowerCase(),
    name: result.user.displayName || 'Admin',
  };
}

export async function signOutFirebaseClient(): Promise<void> {
  const auth = getFirebaseClientAuth();
  if (auth) {
    try {
      await signOut(auth);
    } catch {
      // Ignore
    }
  }
}
