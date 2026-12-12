import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, type Auth } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  increment,
  onSnapshot,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { AuthUserProfile, SimulatedTier } from '../contexts/MonetizationContext';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export interface SyncHealthState {
  connected: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface GlobalFlagsSync {
  demoFeaturesEnabled?: boolean;
  monetizationEnforcement?: boolean;
  contextualAdsEnabled?: boolean;
  autoApprovePurchases?: boolean;
  maintenanceMode?: boolean;
  defaultAiModel?: string;
}

export interface PricingPlansConfig {
  free: { name: string; priceLabel: string; features: string[] };
  pro: { name: string; priceLabel: string; monthlyAmount: number; features: string[] };
  team: { name: string; priceLabel: string; monthlyAmount: number; features: string[] };
  updatedAt?: string;
}

export const DEFAULT_PRICING_PLANS: PricingPlansConfig = {
  free: {
    name: 'Free',
    priceLabel: '$0',
    features: [
      'Up to 5 project runs per session',
      'Local Ollama AI & BYOK encrypted vault',
      '15 starter Marketplace skills and MCPs',
      'Contextual DEEDOX sponsor slots',
    ],
  },
  pro: {
    name: 'Pro Builder',
    priceLabel: '$12/mo',
    monthlyAmount: 12,
    features: [
      'Unlimited project runs & Smart Terminal',
      '7-Persona AI Roundtable & Self-Healing AST',
      'Full 424+ Marketplace catalog unlocked',
      '100% Ad-Free workspace',
    ],
  },
  team: {
    name: 'Team',
    priceLabel: '$29/seat',
    monthlyAmount: 29,
    features: [
      'Everything in Pro Builder',
      'Shared team skill and MCP registries',
      'Custom agent persona sync & RBAC',
    ],
  },
};

export interface LiveAdCampaign {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  format: 'text_card' | 'image_banner';
  ctaLabel: string;
  targetUrl: string;
  zone: 'header' | 'footer' | 'sidebar' | 'marketplace' | 'roundtable';
  zones?: Array<'header' | 'footer' | 'sidebar' | 'marketplace' | 'roundtable'>;
  priority: number;
  active: boolean;
}

let appInst: FirebaseApp | null = null;
let authInst: Auth | null = null;
let dbInst: Firestore | null = null;

const pendingUserSyncQueue: Array<{
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}> = [];

export function getFirestoreSyncServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  try {
    if (!appInst) {
      appInst = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    }
    if (!authInst) authInst = getAuth(appInst);
    if (!dbInst) dbInst = getFirestore(appInst);
    return { app: appInst, auth: authInst, db: dbInst };
  } catch {
    return null;
  }
}

export async function withExponentialRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 350
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(3, attempt)));
      }
    }
  }
  throw lastErr;
}

export async function syncUserToFirestore(input: {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  emailVerified?: boolean;
}): Promise<{ ok: boolean; profile?: AuthUserProfile; error?: string }> {
  const services = getFirestoreSyncServices();
  if (!services) {
    return { ok: false, error: 'Firebase configuration missing.' };
  }
  if (!input.uid || input.uid.startsWith('local-') || input.uid.startsWith('otp_')) {
    return { ok: false, error: 'Non-Firebase local session.' };
  }

  try {
    const ref = doc(services.db, 'users', input.uid);
    const snap = await withExponentialRetry(() => getDoc(ref));
    const existing = snap.exists() ? snap.data() : null;
    const nowIso = new Date().toISOString();
    const resolvedEmail = (input.email || existing?.email || '').trim().toLowerCase();
    const resolvedName =
      input.displayName || existing?.displayName || resolvedEmail.split('@')[0] || 'Builder';
    const plan: SimulatedTier =
      existing?.plan === 'pro' || existing?.plan === 'team' ? existing.plan : 'free';
    const status: 'active' | 'banned' = existing?.status === 'banned' ? 'banned' : 'active';
    const platformName =
      typeof navigator !== 'undefined' && navigator.platform ? navigator.platform : 'win32';

    const payload: Record<string, unknown> = {
      uid: input.uid,
      email: resolvedEmail,
      displayName: resolvedName,
      photoURL: input.photoURL ?? existing?.photoURL ?? '',
      emailVerified: input.emailVerified ?? existing?.emailVerified ?? true,
      lastLoginAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      appVersion: '1.0.0',
      platform: platformName,
      isOnline: true,
      updatedAt: nowIso,
      source: 'desktop-app',
    };

    if (!existing || !existing.plan) {
      payload.plan = 'free';
      payload.subscriptionStatus = 'none';
    }
    if (!existing || !existing.status) {
      payload.status = 'active';
    }
    if (!existing || existing.createdAt === undefined) {
      payload.createdAt = serverTimestamp();
    }
    if (!existing || existing.usedMinutesToday === undefined) {
      payload.usedMinutesToday = 0;
    }

    await withExponentialRetry(() => setDoc(ref, payload, { merge: true }));

    return {
      ok: true,
      profile: {
        uid: input.uid,
        email: resolvedEmail,
        displayName: resolvedName,
        photoURL: String(payload.photoURL || ''),
        plan,
        status,
        subscriptionStatus: plan === 'free' ? 'none' : 'active',
        passkeyToken:
          existing?.passkeyToken || `pk_${input.uid.slice(0, 8)}_${Date.now().toString(36)}`,
        syncMode: 'online',
        updatedAt: nowIso,
      },
    };
  } catch (err: any) {
    const code = err?.code || err?.message || 'firestore-sync-error';
    console.error('[DEEDOX FirestoreSync] syncUserToFirestore failed:', code, err);
    if (!pendingUserSyncQueue.some((q) => q.uid === input.uid)) {
      pendingUserSyncQueue.push({
        uid: input.uid,
        email: input.email,
        displayName: input.displayName || '',
        photoURL: input.photoURL,
      });
    }
    return { ok: false, error: String(code) };
  }
}

export async function flushPendingUserSyncs(): Promise<void> {
  if (pendingUserSyncQueue.length === 0 || !navigator.onLine) return;
  const batch = pendingUserSyncQueue.splice(0, pendingUserSyncQueue.length);
  for (const item of batch) {
    await syncUserToFirestore(item);
  }
}

export async function updatePresenceHeartbeat(uid: string, isOnline: boolean): Promise<void> {
  const services = getFirestoreSyncServices();
  if (!services || !uid || uid.startsWith('local-') || uid.startsWith('otp_')) return;
  try {
    await setDoc(
      doc(services.db, 'users', uid),
      {
        lastSeenAt: serverTimestamp(),
        isOnline,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err: any) {
    console.warn('[DEEDOX FirestoreSync] Heartbeat error:', err?.code || err?.message);
  }
}

export function subscribeToGlobalFlags(
  onUpdate: (flags: GlobalFlagsSync) => void,
  onError?: (errCode: string) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  const ref = doc(services.db, 'system_config', 'global_flags');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as GlobalFlagsSync;
      onUpdate(data);
    },
    (err) => {
      if (onError) onError(err?.code || err?.message || 'flags-listener-error');
    }
  );
}

export function subscribeToPricingPlans(
  onUpdate: (plans: PricingPlansConfig) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  return onSnapshot(
    doc(services.db, 'system_config', 'pricing_plans'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Partial<PricingPlansConfig>;
      onUpdate({
        free: d.free || DEFAULT_PRICING_PLANS.free,
        pro: d.pro || DEFAULT_PRICING_PLANS.pro,
        team: d.team || DEFAULT_PRICING_PLANS.team,
        updatedAt: d.updatedAt,
      });
    },
    () => {}
  );
}

export function subscribeToLiveAds(
  onAds: (ads: LiveAdCampaign[]) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  return onSnapshot(
    collection(services.db, 'ads'),
    (snap) => {
      const list: LiveAdCampaign[] = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAdCampaign, 'id'>) }))
        .filter((a) => a.active !== false)
        .sort((a, b) => (a.priority || 99) - (b.priority || 99));
      onAds(list);
    },
    () => {}
  );
}

export async function validatePromoCodeInFirestore(
  rawCode: string,
  targetPlan: 'pro' | 'team'
): Promise<{ valid: boolean; discountPercent: number; code: string; reason?: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discountPercent: 0, code: '', reason: 'Enter a promo code.' };
  }
  const services = getFirestoreSyncServices();
  if (!services) {
    return { valid: false, discountPercent: 0, code, reason: 'Firebase is not configured.' };
  }
  try {
    const snap = await getDoc(doc(services.db, 'promo_codes', code));
    if (!snap.exists()) {
      return { valid: false, discountPercent: 0, code, reason: 'Promo code not found.' };
    }
    const data = snap.data();
    if (data.active === false) {
      return { valid: false, discountPercent: 0, code, reason: 'Promo code is paused.' };
    }
    const used = Number(data.usedCount || 0);
    const max = Number(data.maxUses || 0);
    if (max > 0 && used >= max) {
      return { valid: false, discountPercent: 0, code, reason: 'Promo code usage limit reached.' };
    }
    const applicable = data.applicablePlan || 'all';
    if (applicable !== 'all' && applicable !== targetPlan) {
      return { valid: false, discountPercent: 0, code, reason: `Valid only for ${applicable.toUpperCase()} plan.` };
    }
    return {
      valid: true,
      discountPercent: Math.min(100, Math.max(0, Number(data.discountPercent || 0))),
      code,
    };
  } catch (err: any) {
    return { valid: false, discountPercent: 0, code, reason: err?.message || 'Could not validate promo code.' };
  }
}

export async function incrementPromoCodeUsage(code: string): Promise<void> {
  const services = getFirestoreSyncServices();
  const normalized = code.trim().toUpperCase();
  if (!services || !normalized) return;
  try {
    await setDoc(
      doc(services.db, 'promo_codes', normalized),
      { usedCount: increment(1) },
      { merge: true }
    );
  } catch {
    // Non-blocking if rules restrict increment
  }
}

export async function saveOnboardingProfile(
  uid: string,
  onboardingProfile: { primaryFocus: string; aiPreference: string; mainGoal: string }
): Promise<void> {
  const services = getFirestoreSyncServices();
  if (!services || !uid || uid.startsWith('local-')) return;
  try {
    await setDoc(
      doc(services.db, 'users', uid),
      { onboardingProfile, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {}
}

export function attachAuthSessionSync(
  onSyncedProfile: (profile: AuthUserProfile) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  return onAuthStateChanged(services.auth, async (user) => {
    if (!user) return;
    const res = await syncUserToFirestore({
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || undefined,
      photoURL: user.photoURL || undefined,
      emailVerified: user.emailVerified,
    });
    if (res.ok && res.profile) {
      onSyncedProfile(res.profile);
    }
  });
}
