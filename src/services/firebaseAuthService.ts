import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { AuthUserProfile, SimulatedTier } from '../contexts/MonetizationContext';
import { withExponentialRetry } from './firestoreSync';

export const GOOGLE_WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ||
  '272069557271-9lkgmanhk2g0psf0c5ujrqedemc1d0q4.apps.googleusercontent.com';

export const CONTROL_PLANE_URL =
  import.meta.env.VITE_CONTROL_PLANE_URL ||
  'https://deedox-control-plane.deedox-lab.workers.dev';

export async function triggerWelcomeEmail(
  uid: string,
  email: string,
  displayName: string
): Promise<void> {
  try {
    await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'welcome',
        uid,
        email,
        displayName,
      }),
    });
  } catch {
    // Non-blocking welcome email dispatch
  }
}

export async function sendBrandedOtpEmail(
  emailInput: string,
  displayName?: string
): Promise<{ delivered: boolean; transport: string; setupNote?: string }> {
  const email = emailInput.trim().toLowerCase();
  const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'otp',
      email,
      displayName: displayName || email.split('@')[0],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to send verification code.');
  }
  return {
    delivered: Boolean(data.delivered),
    transport: String(data.transport || 'unknown'),
    setupNote: data.setupNote,
  };
}

export async function verifyBrandedOtpCode(
  emailInput: string,
  otpCode: string,
  displayName?: string
): Promise<AuthUserProfile> {
  const email = emailInput.trim().toLowerCase();
  const res = await fetch(`${CONTROL_PLANE_URL}/api/v1/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      otpCode: otpCode.trim(),
      displayName: displayName || email.split('@')[0],
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.verified) {
    throw new Error(data?.error || 'Invalid or expired verification code.');
  }

  const resolvedUid = String(data.uid || `otp_${email.replace(/[^a-z0-9]/g, '_')}`);
  const resolvedName = String(data.displayName || email.split('@')[0] || 'Builder');
  const services = getFirebaseServices();
  if (services && navigator.onLine) {
    try {
      return await syncUserDocInFirestore(
        services.db,
        resolvedUid,
        email,
        resolvedName,
        '',
        true,
        'free'
      );
    } catch {
      // Fallback to verified OTP profile if Firestore rules require Firebase Auth UID
    }
  }

  return {
    uid: resolvedUid,
    email,
    displayName: resolvedName,
    photoURL: '',
    plan: 'free',
    status: 'active',
    subscriptionStatus: 'none',
    passkeyToken: `pk_${resolvedUid.slice(0, 8)}_${Date.now().toString(36)}`,
    syncMode: 'online',
    updatedAt: new Date().toISOString(),
  };
}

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
  emailVerified = true,
  defaultPlan: SimulatedTier = 'free'
): Promise<AuthUserProfile> {
  const ref = doc(db, 'users', uid);
  const snap = await withExponentialRetry(() => getDoc(ref));
  const now = new Date().toISOString();
  const platformName =
    typeof navigator !== 'undefined' && navigator.platform ? navigator.platform : 'win32';

  if (snap.exists()) {
    const data = snap.data();
    const plan: SimulatedTier =
      data.plan === 'pro' || data.plan === 'team' ? data.plan : 'free';
    const status = data.status === 'banned' ? 'banned' : 'active';
    await withExponentialRetry(() =>
      setDoc(
        ref,
        {
          email: data.email || email,
          displayName: data.displayName || displayName,
          photoURL: data.photoURL || photoURL || '',
          lastLoginAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          updatedAt: now,
          emailVerified,
          isOnline: true,
          appVersion: '1.0.0',
          platform: platformName,
        },
        { merge: true }
      )
    );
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

  await withExponentialRetry(() =>
    setDoc(ref, {
      uid: newProfile.uid,
      email: newProfile.email,
      displayName: newProfile.displayName,
      photoURL: newProfile.photoURL,
      plan: newProfile.plan,
      status: 'active',
      usedMinutesToday: 0,
      emailVerified,
      subscriptionStatus: newProfile.subscriptionStatus,
      passkeyToken: newProfile.passkeyToken,
      isOnline: true,
      appVersion: '1.0.0',
      platform: platformName,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      updatedAt: now,
      source: 'desktop-app',
    })
  );
  void triggerWelcomeEmail(newProfile.uid, newProfile.email, newProfile.displayName);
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
    // Ignore offline errors
  }
}

export async function createOrderRecord(order: {
  orderId: string;
  uid: string;
  email: string;
  displayName: string;
  planPurchased: string;
  amount: string;
  originalPrice?: string;
  promoCodeUsed?: string;
  discountPercent?: number;
  finalAmount?: number;
  paymentMethod: string;
  status?: 'COMPLETED' | 'PENDING_APPROVAL';
}): Promise<void> {
  const payload = {
    ...order,
    status: order.status || 'COMPLETED',
    createdAt: new Date().toISOString(),
  };

  const services = getFirebaseServices();
  if (services && navigator.onLine) {
    try {
      await setDoc(doc(services.db, 'orders', order.orderId), payload);
    } catch {
      // Ignore offline errors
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
  if (!services || !uid || uid.startsWith('local-')) {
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
      // Ignore listener errors
    }
  );
}

export async function signInWithGoogleAccount(): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase configuration is missing.');
  }

  // System Browser Loopback OAuth (Chrome Google Account Chooser with prompt=select_account)
  if (window.electronAPI?.googleOAuthLogin) {
    const oauthRes = await window.electronAPI.googleOAuthLogin({
      clientId: GOOGLE_WEB_CLIENT_ID,
    });
    if (!oauthRes?.success || !oauthRes.idToken) {
      throw new Error(oauthRes?.error || 'Google sign-in was cancelled or failed.');
    }
    const credential = GoogleAuthProvider.credential(oauthRes.idToken);
    const cred = await signInWithCredential(services.auth, credential);
    const email = cred.user.email || 'builder@gmail.com';
    const displayName = cred.user.displayName || email.split('@')[0];
    return syncUserDocInFirestore(
      services.db,
      cred.user.uid,
      email,
      displayName,
      cred.user.photoURL || '',
      true,
      'free'
    );
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(services.auth, provider);
  const email = cred.user.email || 'builder@gmail.com';
  const displayName = cred.user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(
    services.db,
    cred.user.uid,
    email,
    displayName,
    cred.user.photoURL || '',
    true,
    'free'
  );
}

export async function signUpWithEmailAndVerification(
  emailInput: string,
  password: string
): Promise<{ pendingVerification: true; email: string }> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase configuration is missing.');
  }
  const email = emailInput.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(services.auth, email, password);
  await sendEmailVerification(cred.user);
  return { pendingVerification: true, email };
}

export async function resendVerificationEmail(): Promise<void> {
  const services = getFirebaseServices();
  if (!services?.auth.currentUser) {
    throw new Error('No pending email sign-up session found.');
  }
  await sendEmailVerification(services.auth.currentUser);
}

export async function checkEmailVerifiedAndSync(): Promise<AuthUserProfile> {
  const services = getFirebaseServices();
  const user = services?.auth.currentUser;
  if (!services || !user) {
    throw new Error('No active sign-up session. Please sign in again.');
  }
  await user.reload();
  if (!user.emailVerified) {
    throw new Error('Email is not verified yet. Please click the verification link in your inbox.');
  }
  const email = user.email || '';
  const displayName = user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(
    services.db,
    user.uid,
    email,
    displayName,
    user.photoURL || '',
    true,
    'free'
  );
}

export async function signInWithJudgeDemo(tier: 'pro' | 'free'): Promise<AuthUserProfile> {
  const isPro = tier === 'pro';
  const uid = isPro ? 'judge-demo-pro-2026' : 'judge-demo-free-2026';
  const email = isPro ? 'judge.pro@deedox.site' : 'judge.free@deedox.site';
  const displayName = isPro ? 'Hackathon Judge (PRO)' : 'Hackathon Judge (FREE)';
  const now = new Date().toISOString();

  const profile: AuthUserProfile = {
    uid,
    email,
    displayName,
    photoURL: '',
    plan: tier,
    status: 'active',
    subscriptionStatus: isPro ? 'active' : 'none',
    isJudgeDemo: true,
    passkeyToken: `pk_judge_${tier}_2026`,
    syncMode: navigator.onLine ? 'online' : 'offline',
    updatedAt: now,
  };

  try {
    await fetch(`${CONTROL_PLANE_URL}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: `demo-${tier}-${Date.now()}`,
        uid,
        email,
        displayName,
        planPurchased: tier,
        amount: isPro ? '$12.00' : '$0.00',
        paymentMethod: 'Judge Demo Account',
      }),
    });
  } catch {
    // Offline fallback is fine
  }

  return profile;
}

export async function signInWithEmailPassword(
  emailInput: string,
  password: string
): Promise<AuthUserProfile> {
  const email = emailInput.trim().toLowerCase();
  if (email === 'judge.pro@deedox.site' && password === 'DeedoxPro2026!') {
    return signInWithJudgeDemo('pro');
  }
  if (email === 'judge.free@deedox.site' && password === 'DeedoxFree2026!') {
    return signInWithJudgeDemo('free');
  }
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase configuration is missing.');
  }
  const cred = await signInWithEmailAndPassword(services.auth, email, password);
  if (!cred.user.emailVerified) {
    await sendEmailVerification(cred.user);
    throw new Error('EMAIL_NOT_VERIFIED');
  }
  const displayName = cred.user.displayName || email.split('@')[0];
  return syncUserDocInFirestore(
    services.db,
    cred.user.uid,
    email,
    displayName,
    cred.user.photoURL || '',
    true,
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
