import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithCredential,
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
  onSnapshot,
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
  photoURL?: string,
  defaultPlan: SimulatedTier = 'free'
): Promise<AuthUserProfile> {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  const now = new Date().toISOString();

  if (snap.exists()) {
    const data = snap.data();
    const plan: SimulatedTier =
      data.plan === 'pro' || data.plan === 'team' ? data.plan : 'free';
    const status = data.status === 'banned' ? 'banned' : 'active';
    await setDoc(ref, { lastSeenAt: now, updatedAt: now }, { merge: true });
    return {
      uid,
      email: data.email || email,
      displayName: data.displayName || displayName,
      photoURL: data.photoURL || photoURL || '',
      plan,
      status,
      subscriptionStatus: plan === 'free' ? 'none' : 'active',
      passkeyToken: data.passkeyToken || `pk_${uid.slice(0, 8)}_${Date.now().toString(36)}`,
      syncMode: 'online',
      updatedAt: now,
    };
  }

  const newProfile: AuthUserProfile = {
    uid,
    email,
    displayName,
    photoURL: photoURL || '',
    plan: defaultPlan,
    status: 'active',
    subscriptionStatus: defaultPlan === 'free' ? 'none' : 'active',
    passkeyToken: `pk_${uid.slice(0, 8)}_${Date.now().toString(36)}`,
    syncMode: 'online',
    updatedAt: now,
  };

  await setDoc(ref, {
    uid: newProfile.uid,
    email: newProfile.email,
    displayName: newProfile.displayName,
    photoURL: newProfile.photoURL,
    plan: newProfile.plan,
    status: 'active',
    subscriptionStatus: newProfile.subscriptionStatus,
    passkeyToken: newProfile.passkeyToken,
    createdAt: now,
    lastSeenAt: now,
    updatedAt: now,
    source: 'desktop-app',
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

export async function createOrderRecord(order: {
  orderId: string;
  uid: string;
  email: string;
  displayName: string;
  planPurchased: string;
  amount: string;
  paymentMethod: string;
}): Promise<void> {
  const payload = {
    ...order,
    status: 'COMPLETED',
    createdAt: new Date().toISOString(),
  };

  const services = getFirebaseServices();
  if (services && navigator.onLine) {
    try {
      await setDoc(doc(services.db, 'orders', order.orderId), payload);
    } catch {
      // Ignore Firestore write errors in offline/demo mode
    }
  }

  try {
    await fetch('https://deedox-control-plane.vercel.app/api/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Ignore network errors
  }
}

export function subscribeToUserProfile(
  uid: string,
  onUpdate: (patch: { plan?: SimulatedTier; status?: 'active' | 'banned' }) => void
): () => void {
  const services = getFirebaseServices();
  if (!services || !uid || uid.startsWith('local-') || uid.startsWith('judge-')) {
    return () => {};
  }
  const ref = doc(services.db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const plan: SimulatedTier | undefined =
        data.plan === 'pro' || data.plan === 'team' || data.plan === 'free'
          ? data.plan
          : undefined;
      const status: 'active' | 'banned' | undefined =
        data.status === 'banned' ? 'banned' : data.status === 'active' ? 'active' : undefined;
      onUpdate({ plan, status });
    },
    () => {
      // Ignore snapshot permission/offline errors
    }
  );
}

export async function signInWithGoogleAccount(): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase configuration is missing.');
  }

  // Electron-Safe Loopback Child Window OAuth Flow
  if (window.electronAPI?.googleOAuthLogin) {
    const oauthRes = await window.electronAPI.googleOAuthLogin(firebaseConfig);
    if (!oauthRes?.success || !oauthRes.idToken) {
      throw new Error(oauthRes?.error || 'Google sign-in was cancelled or failed.');
    }
    const credential = GoogleAuthProvider.credential(oauthRes.idToken);
    const cred = await signInWithCredential(services.auth, credential);
    const email = cred.user.email || oauthRes.email || 'builder@gmail.com';
    const displayName = cred.user.displayName || oauthRes.displayName || email.split('@')[0];
    const photoURL = cred.user.photoURL || oauthRes.photoURL || '';
    return syncUserDocInFirestore(services.db, cred.user.uid, email, displayName, photoURL, 'free');
  }

  // Web browser fallback
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(services.auth, provider);
  const email = cred.user.email || 'builder@gmail.com';
  const displayName = cred.user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(
    services.db,
    cred.user.uid,
    email,
    displayName,
    cred.user.photoURL || '',
    'free'
  );
}

export async function signInWithEmailPassword(
  emailInput: string,
  password: string,
  isSignUp = false
): Promise<AuthUserProfile> {
  const email = emailInput.trim().toLowerCase();

  if (email === JUDGE_DEMO_ACCOUNTS.pro.email && password === JUDGE_DEMO_ACCOUNTS.pro.password) {
    return {
      uid: JUDGE_DEMO_ACCOUNTS.pro.uid,
      email: JUDGE_DEMO_ACCOUNTS.pro.email,
      displayName: JUDGE_DEMO_ACCOUNTS.pro.displayName,
      plan: 'pro',
      status: 'active',
      subscriptionStatus: 'active',
      isJudgeDemo: true,
      passkeyToken: `pk_judge_pro_${Date.now().toString(36)}`,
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
      status: 'active',
      subscriptionStatus: 'none',
      isJudgeDemo: true,
      passkeyToken: `pk_judge_free_${Date.now().toString(36)}`,
      syncMode: navigator.onLine && isFirebaseConfigured() ? 'online' : 'offline',
      updatedAt: new Date().toISOString(),
    };
  }

  const services = getFirebaseServices();
  if (!services || !navigator.onLine) {
    if (!email.includes('@') || password.length < 6) {
      throw new Error('Enter a valid email and at least 6 characters.');
    }
    const uid = `local-${btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`;
    return {
      uid,
      email,
      displayName: email.split('@')[0],
      plan: 'free',
      status: 'active',
      subscriptionStatus: 'none',
      passkeyToken: `pk_${uid}`,
      syncMode: 'offline',
      updatedAt: new Date().toISOString(),
    };
  }

  let cred;
  if (isSignUp) {
    try {
      cred = await createUserWithEmailAndPassword(services.auth, email, password);
    } catch (err: any) {
      if (err?.code === 'auth/email-already-in-use') {
        cred = await signInWithEmailAndPassword(services.auth, email, password);
      } else {
        throw err;
      }
    }
  } else {
    cred = await signInWithEmailAndPassword(services.auth, email, password);
  }

  const displayName = cred.user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(
    services.db,
    cred.user.uid,
    email,
    displayName,
    cred.user.photoURL || '',
    'free'
  );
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
