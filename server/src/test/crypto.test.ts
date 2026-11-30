import test from 'node:test';
import assert from 'node:assert';
import crypto from 'crypto';
import {
  hashPassword,
  comparePassword,
  verifyRazorpaySignature,
  generateHmacSha256,
  encryptSecret,
  decryptSecret,
  rotateSecret,
  hashToken,
  generateSessionToken,
  ENCRYPTION_KEY_V1,
} from '../utils/crypto';

test('Crypto: Password hashing and comparison', async () => {
  const plaintext = 'Admin@2026!';
  const hash = await hashPassword(plaintext);

  assert.ok(hash.startsWith('$2'), 'Hash should be valid bcrypt format');
  assert.notStrictEqual(hash, plaintext, 'Hash must not match plaintext');

  const match = await comparePassword(plaintext, hash);
  assert.strictEqual(match, true, 'Correct password must verify');

  const wrongMatch = await comparePassword('WrongPassword123!', hash);
  assert.strictEqual(wrongMatch, false, 'Incorrect password must fail');

  // Verify backward compatibility with SHA-256 legacy hash
  const legacyPlain = 'LegacySecret123!';
  const legacySha256 = crypto.createHash('sha256').update(legacyPlain).digest('hex');
  const legacyMatch = await comparePassword(legacyPlain, legacySha256);
  assert.strictEqual(legacyMatch, true, 'Legacy SHA-256 hash must verify cleanly');
});

test('Crypto: Secure Session & Reset Token Hashing', () => {
  const rawToken = generateSessionToken();
  assert.strictEqual(rawToken.length, 64, 'Token must be 64-char hex (32 bytes entropy)');

  const hashed = hashToken(rawToken);
  assert.strictEqual(hashed.length, 64, 'Hashed token must be 64-char SHA-256');
  assert.notStrictEqual(rawToken, hashed, 'Stored hash must differ from raw token');

  // Deterministic lookup
  assert.strictEqual(hashToken(rawToken), hashed);
});

test('Crypto: Hardened AES-256-GCM Vault & Key Rotation', () => {
  const secret = 'rzp_live_super_secret_credentials_99182';

  // 1. Versioned Encryption
  const encrypted = encryptSecret(secret);
  assert.ok(encrypted.startsWith('v1:'), 'Ciphertext must start with version header v1:');
  const parts = encrypted.split(':');
  assert.strictEqual(parts.length, 4, 'Must contain 4 parts: version, iv, tag, ciphertext');
  assert.strictEqual(parts[1].length, 24, 'IV must be 12 bytes (24 hex characters)');
  assert.strictEqual(parts[2].length, 32, 'Auth tag must be 16 bytes (32 hex characters)');

  // 2. Nonce Uniqueness: Encrypting the same string twice produces unique ciphertexts
  const encryptedAgain = encryptSecret(secret);
  assert.notStrictEqual(encrypted, encryptedAgain, 'Every encryption must use a unique random nonce');

  // 3. Successful Decryption
  const decrypted = decryptSecret(encrypted);
  assert.strictEqual(decrypted, secret, 'Decrypted secret must match original plaintext');

  // 4. Backward Compatibility: 3-part legacy decryption
  const legacyIv = crypto.randomBytes(12);
  const legacyCipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY_V1, legacyIv);
  let legacyEnc = legacyCipher.update(secret, 'utf8', 'hex');
  legacyEnc += legacyCipher.final('hex');
  const legacyTag = legacyCipher.getAuthTag().toString('hex');
  const legacyPayload = `${legacyIv.toString('hex')}:${legacyTag}:${legacyEnc}`;
  
  const decryptedLegacy = decryptSecret(legacyPayload);
  assert.strictEqual(decryptedLegacy, secret, 'Legacy 3-part payload must decrypt cleanly');

  // 5. Tampered Tag & Ciphertext Rejection
  const tamperedPayload = encrypted.replace(parts[2], '00000000000000000000000000000000');
  const tamperedResult = decryptSecret(tamperedPayload);
  assert.strictEqual(tamperedResult, '', 'Tampered authentication tag must reject and return empty string');

  // 6. Secret Key Rotation
  const newKey = crypto.createHash('sha256').update('rotated_master_key_v2_2027').digest();
  const rotated = rotateSecret(encrypted, ENCRYPTION_KEY_V1, newKey);
  assert.ok(rotated.startsWith('v1:'), 'Rotated payload must have v1 format');
  const decryptedRotated = decryptSecret(rotated, newKey);
  assert.strictEqual(decryptedRotated, secret, 'Rotated payload must decrypt with new key');
});

test('Crypto: Razorpay HMAC-SHA256 signature verification', () => {
  const secret = 'whsec_test_mock_secret_key_12345678';
  const payload = JSON.stringify({
    entity: 'event',
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_test_12345',
          amount: 99900,
          currency: 'INR',
          status: 'captured',
        },
      },
    },
  });

  const validSignature = generateHmacSha256(payload, secret);
  assert.ok(validSignature.length === 64, 'Signature should be 64-char hex');

  const isValid = verifyRazorpaySignature(payload, validSignature, secret);
  assert.strictEqual(isValid, true, 'Valid signature must return true');

  const isInvalid = verifyRazorpaySignature(payload, 'invalid_signature_hex_000000000000000000000000000000000000000000000000', secret);
  assert.strictEqual(isInvalid, false, 'Invalid signature must return false');

  const wrongSecret = verifyRazorpaySignature(payload, validSignature, 'wrong_secret_key');
  assert.strictEqual(wrongSecret, false, 'Wrong secret must return false');
});
