/**
 * Crypto Core — Unit Tests
 * Coverage target: 100% (encryption module — no exceptions)
 */

import {
  generateSecureToken,
  generateSecureUrlToken,
  generateBlindIndex,
  signMetadata,
  verifyMetadataSignature,
  generateSignedMediaToken,
  verifySignedMediaToken,
  generateStorageAccessToken,
  verifyStorageAccessToken,
  generateCanaryFingerprint,
} from '../src/index';

const TEST_SIGNING_KEY = 'a'.repeat(64); // deterministic test key — never used in production
const TEST_VAULT_ID = 'vault-test-001';

describe('generateSecureToken', () => {
  it('returns a 64-char hex string', () => {
    const token = generateSecureToken();
    expect(token).toHaveLength(64);
    expect(token).toMatch(/^[0-9a-f]+$/);
  });

  it('generates unique tokens each call', () => {
    expect(generateSecureToken()).not.toBe(generateSecureToken());
  });
});

describe('generateSecureUrlToken', () => {
  it('returns a URL-safe base64 string', () => {
    const token = generateSecureUrlToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('generates unique tokens each call', () => {
    expect(generateSecureUrlToken()).not.toBe(generateSecureUrlToken());
  });
});

describe('generateBlindIndex', () => {
  it('returns consistent index for same inputs', () => {
    const a = generateBlindIndex('kathmandu', TEST_VAULT_ID, TEST_SIGNING_KEY);
    const b = generateBlindIndex('kathmandu', TEST_VAULT_ID, TEST_SIGNING_KEY);
    expect(a).toBe(b);
  });

  it('normalizes case — uppercase and lowercase produce same index', () => {
    const lower = generateBlindIndex('kathmandu', TEST_VAULT_ID, TEST_SIGNING_KEY);
    const upper = generateBlindIndex('KATHMANDU', TEST_VAULT_ID, TEST_SIGNING_KEY);
    expect(lower).toBe(upper);
  });

  it('different vaults produce different indexes for same value (cross-vault isolation)', () => {
    const vault1 = generateBlindIndex('kathmandu', 'vault-001', TEST_SIGNING_KEY);
    const vault2 = generateBlindIndex('kathmandu', 'vault-002', TEST_SIGNING_KEY);
    expect(vault1).not.toBe(vault2);
  });

  it('different values produce different indexes', () => {
    const a = generateBlindIndex('kathmandu', TEST_VAULT_ID, TEST_SIGNING_KEY);
    const b = generateBlindIndex('pokhara', TEST_VAULT_ID, TEST_SIGNING_KEY);
    expect(a).not.toBe(b);
  });

  it('different signing keys produce different indexes', () => {
    const a = generateBlindIndex('kathmandu', TEST_VAULT_ID, 'a'.repeat(64));
    const b = generateBlindIndex('kathmandu', TEST_VAULT_ID, 'b'.repeat(64));
    expect(a).not.toBe(b);
  });
});

describe('signMetadata / verifyMetadataSignature', () => {
  const payload = { memoryId: 'mem-001', vaultId: TEST_VAULT_ID, createdAt: '2025-01-01' };

  it('sign and verify round-trip succeeds', () => {
    const sig = signMetadata(payload, TEST_SIGNING_KEY);
    expect(verifyMetadataSignature(payload, sig, TEST_SIGNING_KEY)).toBe(true);
  });

  it('fails verification with tampered payload', () => {
    const sig = signMetadata(payload, TEST_SIGNING_KEY);
    const tampered = { ...payload, createdAt: '2020-01-01' };
    expect(verifyMetadataSignature(tampered, sig, TEST_SIGNING_KEY)).toBe(false);
  });

  it('fails verification with wrong key', () => {
    const sig = signMetadata(payload, TEST_SIGNING_KEY);
    expect(verifyMetadataSignature(payload, sig, 'b'.repeat(64))).toBe(false);
  });

  it('is deterministic — same payload produces same signature', () => {
    const sig1 = signMetadata(payload, TEST_SIGNING_KEY);
    const sig2 = signMetadata(payload, TEST_SIGNING_KEY);
    expect(sig1).toBe(sig2);
  });

  it('is order-independent — key ordering does not affect signature', () => {
    const sig1 = signMetadata({ a: 1, b: 2 }, TEST_SIGNING_KEY);
    const sig2 = signMetadata({ b: 2, a: 1 }, TEST_SIGNING_KEY);
    expect(sig1).toBe(sig2);
  });
});

describe('generateSignedMediaToken / verifySignedMediaToken', () => {
  const validPayload = {
    mediaId: 'media-001',
    vaultId: TEST_VAULT_ID,
    expiresAt: Date.now() + 3_600_000, // 1 hour from now
  };

  it('generates and verifies a valid token', () => {
    const token = generateSignedMediaToken(validPayload, TEST_SIGNING_KEY);
    const result = verifySignedMediaToken(token, TEST_SIGNING_KEY);
    expect(result).not.toBeNull();
    expect(result?.mediaId).toBe(validPayload.mediaId);
    expect(result?.vaultId).toBe(validPayload.vaultId);
  });

  it('returns null for expired token', () => {
    const expiredPayload = { ...validPayload, expiresAt: Date.now() - 1000 };
    const token = generateSignedMediaToken(expiredPayload, TEST_SIGNING_KEY);
    expect(verifySignedMediaToken(token, TEST_SIGNING_KEY)).toBeNull();
  });

  it('returns null for tampered payload', () => {
    const token = generateSignedMediaToken(validPayload, TEST_SIGNING_KEY);
    const [_payload, sig] = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ ...validPayload, mediaId: 'media-HACKED' })
    ).toString('base64url');
    expect(verifySignedMediaToken(`${tamperedPayload}.${sig}`, TEST_SIGNING_KEY)).toBeNull();
  });

  it('returns null for wrong signing key', () => {
    const token = generateSignedMediaToken(validPayload, TEST_SIGNING_KEY);
    expect(verifySignedMediaToken(token, 'b'.repeat(64))).toBeNull();
  });

  it('returns null for malformed token', () => {
    expect(verifySignedMediaToken('not-a-valid-token', TEST_SIGNING_KEY)).toBeNull();
    expect(verifySignedMediaToken('', TEST_SIGNING_KEY)).toBeNull();
    expect(verifySignedMediaToken('a.b.c.d', TEST_SIGNING_KEY)).toBeNull();
  });
});

describe('generateStorageAccessToken / verifyStorageAccessToken', () => {
  const KEY = 'vaults/v1/memories/m1/media/a1.webm';
  const future = () => Date.now() + 60_000;

  it('verifies a token issued for the same key', () => {
    const token = generateStorageAccessToken(KEY, future(), TEST_SIGNING_KEY);
    expect(verifyStorageAccessToken(KEY, token, TEST_SIGNING_KEY)).toBe(true);
  });

  it('rejects a token issued for a different key', () => {
    const token = generateStorageAccessToken(KEY, future(), TEST_SIGNING_KEY);
    const otherKey = 'vaults/v1/memories/m1/media/a2.webm';
    expect(verifyStorageAccessToken(otherKey, token, TEST_SIGNING_KEY)).toBe(false);
  });

  it('rejects an expired token', () => {
    const token = generateStorageAccessToken(KEY, Date.now() - 1, TEST_SIGNING_KEY);
    expect(verifyStorageAccessToken(KEY, token, TEST_SIGNING_KEY)).toBe(false);
  });

  it('rejects a tampered expiry — extending the deadline invalidates the signature', () => {
    const token = generateStorageAccessToken(KEY, future(), TEST_SIGNING_KEY);
    const signature = token.slice(token.indexOf('.') + 1);
    const extended = `${Date.now() + 86_400_000}.${signature}`;
    expect(verifyStorageAccessToken(KEY, extended, TEST_SIGNING_KEY)).toBe(false);
  });

  it('rejects a token signed with a different key', () => {
    const token = generateStorageAccessToken(KEY, future(), TEST_SIGNING_KEY);
    expect(verifyStorageAccessToken(KEY, token, 'b'.repeat(64))).toBe(false);
  });

  it('denies rather than throws when the signing key itself is invalid', () => {
    // The function documents that it never throws — callers treat `false` as deny.
    // An invalid key makes createHmac throw, which must surface as a denial, not as
    // an exception that escapes into a request handler.
    const token = generateStorageAccessToken(KEY, future(), TEST_SIGNING_KEY);
    expect(
      verifyStorageAccessToken(KEY, token, null as unknown as string)
    ).toBe(false);
  });

  it('rejects malformed tokens', () => {
    expect(verifyStorageAccessToken(KEY, '', TEST_SIGNING_KEY)).toBe(false);
    expect(verifyStorageAccessToken(KEY, 'no-separator', TEST_SIGNING_KEY)).toBe(false);
    expect(verifyStorageAccessToken(KEY, '.signature-only', TEST_SIGNING_KEY)).toBe(false);
    expect(verifyStorageAccessToken(KEY, `${future()}.`, TEST_SIGNING_KEY)).toBe(false);
    expect(verifyStorageAccessToken(KEY, 'not-a-number.sig', TEST_SIGNING_KEY)).toBe(false);
    expect(verifyStorageAccessToken(KEY, '99999999999999999999.sig', TEST_SIGNING_KEY)).toBe(false);
  });
});

describe('generateCanaryFingerprint', () => {
  it('returns consistent fingerprint for same inputs', () => {
    const a = generateCanaryFingerprint('canary-001', TEST_SIGNING_KEY);
    const b = generateCanaryFingerprint('canary-001', TEST_SIGNING_KEY);
    expect(a).toBe(b);
  });

  it('different records produce different fingerprints', () => {
    const a = generateCanaryFingerprint('canary-001', TEST_SIGNING_KEY);
    const b = generateCanaryFingerprint('canary-002', TEST_SIGNING_KEY);
    expect(a).not.toBe(b);
  });
});
