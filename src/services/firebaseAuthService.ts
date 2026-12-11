import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import type { AuthUserProfile, SimulatedTier } from '../contexts/MonetizationContext';

export const JUDGE_DEMO_ACCOUNTS = {
  pro: {
    email: 'judge.pro@deedox.site',
    password: 'DeedoxPro2026!',
    displayName: 'Hackathon Judge (PRO)',
    plan: 'pro' as SimulatedTier,
    uid: 'judge-demo-pro-2026',
  },
  free: {
    email: 'judge.free@deedox.site',
    password: 'DeedoxFree2026!',
    displayName: 'Hackathon Judge (FREE)',
    plan: 'free' as SimulatedTier,
    uid: 'judge-demo-free-2026',
  },
};

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured()) return null;
  try {
    if (!appInstance) {
      appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    }
    if (!authInstance) authInstance = getAuth(appInstance);
    if (!dbInstance) dbInstance = getFirestore(appInstance);
    return { app: appInstance, auth: authInstance, db: dbInstance };
  } catch {
    return null;
  }
}

async function syncUserDocInFirestore(
  db: Firestore,
  uid: string,
  email: string,
  displayName: string,
  defaultPlan: SimulatedTier = 'free'
): Promise<AuthUserProfile> {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    const plan: SimulatedTier =
      data.plan === 'pro' || data.plan === 'team' ? data.plan : 'free';
    return {
      uid,
      email: data.email || email,
      displayName: data.displayName || displayName,
      plan,
      subscriptionStatus: plan === 'free' ? 'none' : 'active',
      syncMode: 'online',
      updatedAt: data.updatedAt || new Date().toISOString(),
    };
  }
    const newProfile: AuthUserProfile = {
    uid,
    email,
    displayName,
    plan: defaultPlan,
    subscriptionStatus: defaultPlan === 'free' ? 'none' : 'active',
    passkeyToken: `pk_${uid.slice(0, 8)}_${Date.now().toString(36)}`,
    syncMode: 'online',
    updatedAt: new Date().toISOString(),
  };
  await setDoc(ref, {
    uid: newProfile.uid,
    email: newProfile.email,
    displayName: newProfile.displayName,
    plan: newProfile.plan,
    subscriptionStatus: newProfile.subscriptionStatus,
    passkeyToken: newProfile.passkeyToken,
    updatedAt: newProfile.updatedAt,
  });
  return newProfile;
}

export async function updateFirestorePlan(uid: string, plan: SimulatedTier): Promise<void> {
  const services = getFirebaseServices();
  if (!services || !navigator.onLine) return;
  try {
    const ref = doc(services.db, 'users', uid);
    await setDoc(
      ref,
      {
        plan,
        subscriptionStatus: plan === 'free' ? 'none' : 'active',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Graceful offline fallback
  }
}

export async function signInWithGoogleAccount(fallbackGmail?: string): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  const isHttpOrigin =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:');

  if (services && isHttpOrigin && !fallbackGmail) {
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(services.auth, provider);
      const email = cred.user.email || 'builder@gmail.com';
      const displayName = cred.user.displayName || email.split('@')[0];
      return await syncUserDocInFirestore(services.db, cred.user.uid, email, displayName, 'free');
    } catch {
      // Fall through to Electron-safe Gmail sync if popup is blocked or unsupported
    }
  }

  const email = (fallbackGmail || 'builder@gmail.com').trim().toLowerCase();
  const uid = `google-${btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)}`;
  const displayName = email.split('@')[0];

  if (services && navigator.onLine) {
    try {
      return await syncUserDocInFirestore(services.db, uid, email, displayName, 'free');
    } catch {
      // Fall back to local cache if Firestore rules reject
    }
  }

  return {
    uid,
    email,
    displayName,
    plan: 'free',
    subscriptionStatus: 'none',
    passkeyToken: `pk_${uid.slice(0, 8)}_${Date.now().toString(36)}`,
    syncMode: 'offline',
    updatedAt: new Date().toISOString(),
  };
}

export async function signInWithEmailPassword(
  emailInput: string,
  password: string,
  isSignUp = false
): Promise<AuthUserProfile> {
  const email = emailInput.trim().toLowerCase();

  // Check built-in Hackathon Judge Demo accounts first (works both online & offline)
  if (email === JUDGE_DEMO_ACCOUNTS.pro.email && password === JUDGE_DEMO_ACCOUNTS.pro.password) {
    return {
      uid: JUDGE_DEMO_ACCOUNTS.pro.uid,
      email: JUDGE_DEMO_ACCOUNTS.pro.email,
      displayName: JUDGE_DEMO_ACCOUNTS.pro.displayName,
      plan: 'pro',
      subscriptionStatus: 'active',
      isJudgeDemo: true,
      syncMode: navigator.onLine && isFirebaseConfigured() ? 'online' : 'offline',
      updatedAt: new Date().toISOString(),
    };
  }
  if (email === JUDGE_DEMO_ACCOUNTS.free.email && password === JUDGE_DEMO_ACCOUNTS.free.password) {
    return {
      uid: JUDGE_DEMO_ACCOUNTS.free.uid,
      email: JUDGE_DEMO_ACCOUNTS.free.email,
      displayName: JUDGE_DEMO_ACCOUNTS.free.displayName,
      plan: 'free',
      subscriptionStatus: 'none',
      isJudgeDemo: true,
      syncMode: navigator.onLine && isFirebaseConfigured() ? 'online' : 'offline',
      updatedAt: new Date().toISOString(),
    };
  }

  const services = getFirebaseServices();
  if (!services || !navigator.onLine) {
    // Offline / Local credential fallback
    if (!email.includes('@') || password.length < 6) {
      throw new Error('Enter a valid email and at least 6 characters.');
    }
    return {
      uid: `local-${btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`,
      email,
      displayName: email.split('@')[0],
      plan: 'free',
      subscriptionStatus: 'none',
      syncMode: 'offline',
      updatedAt: new Date().toISOString(),
    };
  }

  const cred = isSignUp
    ? await createUserWithEmailAndPassword(services.auth, email, password)
    : await signInWithEmailAndPassword(services.auth, email, password);

  const displayName = cred.user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(services.db, cred.user.uid, email, displayName, 'free');
}

export async function signOutAccount(): Promise<void> {
  const services = getFirebaseServices();
  if (services) {
    try {
      await firebaseSignOut(services.auth);
    } catch {
      // Ignore signout errors
    }
  }
}
