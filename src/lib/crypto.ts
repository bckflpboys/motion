import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const VERSION_PREFIX = 'enc:v1';

let cachedKey: Buffer | null = null;

function getMasterKey(): Buffer {
  if (cachedKey) return cachedKey;
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || raw.trim().length < 32) {
    throw new Error('ENCRYPTION_KEY is missing or too short in environment variables.');
  }
  const trimmed = raw.trim();
  // Support 64-char hex (32 bytes) directly, or derive deterministic 32-byte key via SHA-256
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    cachedKey = Buffer.from(trimmed, 'hex');
  } else {
    cachedKey = crypto.createHash('sha256').update(trimmed).digest();
  }
  return cachedKey;
}

/**
 * Encrypts sensitive string data at rest using AES-256-GCM with a unique random 96-bit IV
 * and 128-bit authentication tag.
 */
export function encryptText(plaintext: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION_PREFIX}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts AES-256-GCM encrypted fields and verifies authenticity tag against tampering.
 */
export function decryptText(ciphertext: string | null | undefined): string {
  if (!ciphertext) return '';
  if (!ciphertext.startsWith(`${VERSION_PREFIX}:`)) {
    // Graceful fallback if legacy unencrypted value encountered
    return ciphertext;
  }
  const parts = ciphertext.split(':');
  if (parts.length !== 5) {
    throw new Error('Malformed encrypted payload.');
  }
  const [, , ivB64, tagB64, dataB64] = parts;
  const key = getMasterKey();
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');

  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString('utf8');
}

export function encryptJson<T>(obj: T): string {
  return encryptText(JSON.stringify(obj));
}

export function decryptJson<T>(ciphertext: string | null | undefined, fallback: T): T {
  if (!ciphertext) return fallback;
  try {
    const raw = decryptText(ciphertext);
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Deterministic keyed HMAC-SHA256 blind index for exact lookups (e.g. email)
 * without storing plaintext emails in searchable MongoDB indexes.
 */
export function hmacEmailLookup(email: string): string {
  const normalized = email.trim().toLowerCase();
  const key = getMasterKey();
  return crypto.createHmac('sha256', key).update(`email:${normalized}`).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return email;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'•'.repeat(Math.max(2, user.length - visible.length))}@${domain}`;
}

