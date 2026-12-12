import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export interface OtpRecord {
  email: string;
  otpHash: string;
  expiresAt: string;
  verified: boolean;
  displayName?: string;
  createdAt: string;
}

interface LocalOtpFile {
  otps: Record<string, OtpRecord>;
  welcomeSent: Record<string, boolean>;
}

const memoryOtps = new Map<string, OtpRecord>();
const memoryWelcomeSent = new Map<string, boolean>();
const OTP_FILE_PATH = path.join(process.cwd(), 'data', 'otp-store.json');

let adminApp: App | null = null;
let adminDb: Firestore | null = null;

function getAdminFirestore(): Firestore | null {
  if (adminDb) return adminDb;
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!rawJson) return null;
  try {
    if (!adminApp) {
      const parsed = JSON.parse(rawJson);
      adminApp =
        getApps().length > 0
          ? getApps()[0]
          : initializeApp({ credential: cert(parsed) });
    }
    adminDb = getFirestore(adminApp);
    return adminDb;
  } catch {
    return null;
  }
}

function readLocalOtpFile(): LocalOtpFile {
  try {
    if (!fs.existsSync(OTP_FILE_PATH)) {
      return { otps: {}, welcomeSent: {} };
    }
    const raw = fs.readFileSync(OTP_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalOtpFile>;
    return {
      otps: parsed.otps || {},
      welcomeSent: parsed.welcomeSent || {},
    };
  } catch {
    return { otps: {}, welcomeSent: {} };
  }
}

function writeLocalOtpFile(data: LocalOtpFile): void {
  try {
    const dir = path.dirname(OTP_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(OTP_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Vercel serverless filesystem can be read-only; in-memory store handles runtime.
  }
}

export function hashOtp(email: string, otpCode: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = otpCode.trim();
  return crypto
    .createHash('sha256')
    .update(`${normalizedEmail}:${normalizedCode}:deedox-otp-v1`)
    .digest('hex');
}

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function saveOtpRecord(record: OtpRecord): Promise<void> {
  const key = record.email.trim().toLowerCase();
  memoryOtps.set(key, record);

  const fileData = readLocalOtpFile();
  fileData.otps[key] = record;
  writeLocalOtpFile(fileData);

  const db = getAdminFirestore();
  if (db) {
    await db.collection('email_otps').doc(key).set(record, { merge: true });
  }
}

export async function getOtpRecord(email: string): Promise<OtpRecord | null> {
  const key = email.trim().toLowerCase();
  const db = getAdminFirestore();
  if (db) {
    try {
      const snap = await db.collection('email_otps').doc(key).get();
      if (snap.exists) {
        return snap.data() as OtpRecord;
      }
    } catch {
      // Fall through to local/memory cache
    }
  }
  const mem = memoryOtps.get(key);
  if (mem) return mem;
  const fileData = readLocalOtpFile();
  return fileData.otps[key] || null;
}

export async function markOtpVerified(email: string): Promise<void> {
  const key = email.trim().toLowerCase();
  const existing = await getOtpRecord(key);
  if (existing) {
    const updated: OtpRecord = { ...existing, verified: true };
    await saveOtpRecord(updated);
  }
}

export async function hasWelcomeEmailBeenSent(uid?: string, email?: string): Promise<boolean> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail && memoryWelcomeSent.get(normalizedEmail)) {
    return true;
  }

  const db = getAdminFirestore();
  if (db && uid) {
    try {
      const snap = await db.collection('users').doc(uid).get();
      if (snap.exists && snap.data()?.welcomeEmailSent === true) {
        return true;
      }
    } catch {
      // Fall through to local check
    }
  }

  if (normalizedEmail) {
    const fileData = readLocalOtpFile();
    if (fileData.welcomeSent[normalizedEmail]) {
      return true;
    }
  }
  return false;
}

export async function markWelcomeEmailSent(uid?: string, email?: string): Promise<void> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail) {
    memoryWelcomeSent.set(normalizedEmail, true);
    const fileData = readLocalOtpFile();
    fileData.welcomeSent[normalizedEmail] = true;
    writeLocalOtpFile(fileData);
  }

  const db = getAdminFirestore();
  if (db && uid) {
    try {
      await db.collection('users').doc(uid).set(
        {
          welcomeEmailSent: true,
          welcomeEmailSentAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Ignore if Firestore rules/credentials unavailable
    }
  }
}
