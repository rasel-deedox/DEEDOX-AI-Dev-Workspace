import crypto from 'crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface StoredAdminCredentials {
  adminId: string;
  passwordHash: string;
  pinHash: string;
  salt: string;
  updatedAt: string;
  updatedBy: string;
}

interface KvNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

const KV_KEY = 'ADMIN_CREDENTIALS_V1';
const DEFAULT_ADMIN_ID = process.env.ADMIN_USERNAME || 'deedox-admin';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Deedox@Admin2026!';
const DEFAULT_MASTER_PIN = process.env.ADMIN_MASTER_PIN || '202600';

let memoryCredentials: StoredAdminCredentials | null = null;

export function hashSecret(secret: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${secret}`).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function getKvBinding(): Promise<KvNamespaceLike | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, unknown> | undefined;
    const kv = env?.DEEDOX_KV as KvNamespaceLike | undefined;
    if (kv && typeof kv.get === 'function' && typeof kv.put === 'function') {
      return kv;
    }
  } catch {
    // Not running in Cloudflare context (local Next dev)
  }
  return null;
}

export async function getStoredAdminCredentials(): Promise<{
  creds: StoredAdminCredentials;
  isCustom: boolean;
}> {
  const kv = await getKvBinding();
  if (kv) {
    try {
      const raw = (await kv.get(KV_KEY, 'json')) as Partial<StoredAdminCredentials> | null;
      if (raw && raw.adminId && raw.passwordHash && raw.pinHash && raw.salt) {
        const creds = raw as StoredAdminCredentials;
        memoryCredentials = creds;
        return { creds, isCustom: true };
      }
    } catch {
      // Fallback to memory/defaults
    }
  }

  if (memoryCredentials) {
    return { creds: memoryCredentials, isCustom: true };
  }

  const fallbackSalt = 'deedox-default-salt-2026';
  return {
    creds: {
      adminId: DEFAULT_ADMIN_ID,
      passwordHash: hashSecret(DEFAULT_ADMIN_PASSWORD, fallbackSalt),
      pinHash: hashSecret(DEFAULT_MASTER_PIN, fallbackSalt),
      salt: fallbackSalt,
      updatedAt: new Date(0).toISOString(),
      updatedBy: 'system-default',
    },
    isCustom: false,
  };
}

export async function verifyAdminIdAndPassword(
  adminId: string,
  password: string
): Promise<boolean> {
  const { creds } = await getStoredAdminCredentials();
  const normalizedInputId = adminId.trim().toLowerCase();
  const normalizedStoredId = creds.adminId.trim().toLowerCase();
  if (!normalizedInputId || normalizedInputId !== normalizedStoredId) {
    return false;
  }
  const candidateHash = hashSecret(password, creds.salt);
  return safeEqual(candidateHash, creds.passwordHash);
}

export async function verifyMasterPin(pin: string): Promise<boolean> {
  const trimmed = pin.trim();
  if (!trimmed) return false;
  const { creds } = await getStoredAdminCredentials();
  const candidateHash = hashSecret(trimmed, creds.salt);
  return safeEqual(candidateHash, creds.pinHash);
}

export async function updateAdminCredentials(params: {
  newAdminId?: string;
  newPassword?: string;
  newPin?: string;
  updatedBy: string;
}): Promise<StoredAdminCredentials> {
  const { creds: current } = await getStoredAdminCredentials();
  const newSalt = crypto.randomBytes(16).toString('hex');

  const nextAdminId = (params.newAdminId || '').trim() || current.adminId;
  const nextPasswordHash =
    params.newPassword && params.newPassword.length > 0
      ? hashSecret(params.newPassword, newSalt)
      : current.passwordHash;
  const nextPinHash =
    params.newPin && params.newPin.length > 0
      ? hashSecret(params.newPin, newSalt)
      : current.pinHash;

  // Preserve existing hashes with old salt if only one secret changed
  const finalCreds: StoredAdminCredentials = {
    adminId: nextAdminId,
    passwordHash:
      params.newPassword && params.newPassword.length > 0
        ? nextPasswordHash
        : current.passwordHash,
    pinHash:
      params.newPin && params.newPin.length > 0
        ? nextPinHash
        : current.pinHash,
    salt:
      params.newPassword && params.newPin
        ? newSalt
        : params.newPassword || params.newPin
          ? current.salt
          : current.salt,
    updatedAt: new Date().toISOString(),
    updatedBy: params.updatedBy,
  };

  // If only password OR only pin changed, hash with current.salt so the other secret keeps verifying cleanly
  if (params.newPassword && !params.newPin) {
    finalCreds.passwordHash = hashSecret(params.newPassword, current.salt);
    finalCreds.salt = current.salt;
  } else if (params.newPin && !params.newPassword) {
    finalCreds.pinHash = hashSecret(params.newPin, current.salt);
    finalCreds.salt = current.salt;
  }

  memoryCredentials = finalCreds;
  const kv = await getKvBinding();
  if (kv) {
    await kv.put(KV_KEY, JSON.stringify(finalCreds));
  }
  return finalCreds;
}
