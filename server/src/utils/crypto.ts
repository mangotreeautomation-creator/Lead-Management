import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_SALT_ROUNDS = 12; // Production work factor

/**
 * Hash a plaintext password using bcrypt
 */
export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_SALT_ROUNDS);
}

/**
 * Compare plaintext password with hashed password with backward compatibility and timing-safe checks
 */
export async function comparePassword(plaintext: string, hash: string): Promise<boolean> {
  if (!plaintext || !hash) return false;
  // If bcrypt hash ($2a$ or $2b$)
  if (hash.startsWith('$2')) {
    return bcrypt.compare(plaintext, hash);
  }
  // Support legacy SHA-256 with timing-safe comparison
  if (hash.length === 64) {
    const computed = crypto.createHash('sha256').update(plaintext).digest('hex');
    const compBuf = Buffer.from(computed, 'utf-8');
    const hashBuf = Buffer.from(hash, 'utf-8');
    if (compBuf.length !== hashBuf.length) return false;
    return crypto.timingSafeEqual(compBuf, hashBuf);
  }
  return false;
}

/**
 * Generate a cryptographically secure random session token
 */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash a session token using SHA-256 for secure database storage
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Verify Razorpay HMAC-SHA256 signature using constant-time equality check
 */
export function verifyRazorpaySignature(
  rawBody: string | Buffer,
  signature: string,
  secret: string
): boolean {
  if (!signature || !secret) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8'))
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature, 'utf-8');
  const signatureBuffer = Buffer.from(signature, 'utf-8');

  if (expectedBuffer.length !== signatureBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
}

/**
 * Generate HMAC-SHA256 signature (used in testing and webhook synthesis)
 */
export function generateHmacSha256(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Hardened AES-256-GCM Secret Vault with Versioning & Multi-Length Nonce Support
 */
const VAULT_MASTER_SECRET = process.env.ENCRYPTION_MASTER_KEY || process.env.COOKIE_SECRET || 'leadpulse_encryption_secret_key_2026_production_vault';
export const ENCRYPTION_KEY_V1 = crypto.createHash('sha256').update(VAULT_MASTER_SECRET).digest();

/**
 * Encrypt a secret using AES-256-GCM with standard 12-byte nonce (NIST SP 800-38D) and v1 header
 */
export function encryptSecret(plainText: string, key: Buffer = ENCRYPTION_KEY_V1): string {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  // Format: v1:iv:tag:ciphertext
  return `v1:${iv.toString('hex')}:${tag}:${encrypted}`;
}

/**
 * Decrypt a secret with backward-compatible support for v1 (4 parts) and legacy (3 parts, 12 or 16-byte IV)
 */
export function decryptSecret(encryptedPayload: string, key: Buffer = ENCRYPTION_KEY_V1): string {
  if (!encryptedPayload) return '';
  try {
    const parts = encryptedPayload.split(':');
    let ivHex: string;
    let tagHex: string;
    let ciphertext: string;

    if (parts.length === 4 && parts[0] === 'v1') {
      [, ivHex, tagHex, ciphertext] = parts;
    } else if (parts.length === 3) {
      [ivHex, tagHex, ciphertext] = parts;
    } else {
      return '';
    }

    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');

    // Strict validation: GCM auth tag must be 16 bytes (128 bits)
    if (tag.length !== 16) {
      return '';
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    return '';
  }
}

/**
 * Rotate an encrypted secret from old key to new key
 */
export function rotateSecret(encryptedPayload: string, oldKey: Buffer, newKey: Buffer): string {
  const decrypted = decryptSecret(encryptedPayload, oldKey);
  if (!decrypted) {
    throw new Error('Failed to decrypt secret with old key for rotation');
  }
  return encryptSecret(decrypted, newKey);
}

/**
 * Sign a stateless HMAC-SHA256 verified token (v2) so serverless cold starts authenticate with 0 DB round trips
 */
export function signStatelessToken(payload: Record<string, any>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `lp2.${encoded}.${sig}`;
}

/**
 * Verify a stateless lp2 token using constant-time HMAC comparison and expiration check
 */
export function verifyStatelessToken<T = any>(token: string, secret: string): T | null {
  if (!token || !token.startsWith('lp2.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (parsed && typeof parsed.exp === 'number' && parsed.exp > Date.now()) {
      return parsed as T;
    }
    return null;
  } catch {
    return null;
  }
}
