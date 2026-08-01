/**
 * EchoVault Crypto Core
 *
 * Server-side privacy and integrity primitives.
 * These functions do not encrypt memory content and, by themselves, do not
 * establish a zero-knowledge design. Client content encryption and key
 * management remain future work. This module handles:
 *   - Vault metadata integrity signing
 *   - Blind index generation for search
 *   - Secure token generation
 */

import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

const SECURE_TOKEN_BYTES = 32;
const HMAC_ALGORITHM = 'sha256';

// ─────────────────────────────────────────────────────────────
// Secure Token Generation
// ─────────────────────────────────────────────────────────────

/**
 * Generate a cryptographically secure random token.
 * Used for: signed media URLs, invite links, recovery tokens.
 * NEVER used as encryption keys — those are derived client-side.
 */
export function generateSecureToken(): string {
  return randomBytes(SECURE_TOKEN_BYTES).toString('hex');
}

/**
 * Generate a URL-safe secure token.
 */
export function generateSecureUrlToken(): string {
  return randomBytes(SECURE_TOKEN_BYTES).toString('base64url');
}

// ─────────────────────────────────────────────────────────────
// Blind Indexing for Search
// ─────────────────────────────────────────────────────────────

/**
 * Generate a blind index for a searchable field.
 *
 * A keyed deterministic index can support exact-match lookup without storing
 * the source value in the index. It leaks equality patterns and is not a general
 * encrypted-search solution. The same value always produces
 * the same index given the same vaultId (acts as salt scoping).
 *
 * IMPORTANT: Only used for metadata fields (city names, country codes,
 * date fragments). NEVER used on memory content, transcripts, or titles.
 *
 * @param value - The readable value to index (e.g. city name); callers must assess sensitivity
 * @param vaultId - Scopes the index to this vault — prevents cross-vault correlation
 * @param signingKey - Server-side HMAC key from environment
 */
export function generateBlindIndex(
  value: string,
  vaultId: string,
  signingKey: string
): string {
  const normalized = value.toLowerCase().trim();
  const scopedKey = createHmac(HMAC_ALGORITHM, signingKey)
    .update(`blind-index:${vaultId}`)
    .digest();
  return createHmac(HMAC_ALGORITHM, scopedKey)
    .update(normalized)
    .digest('hex');
}

// ─────────────────────────────────────────────────────────────
// Vault Metadata Integrity
// ─────────────────────────────────────────────────────────────

/**
 * Sign vault metadata for integrity verification.
 * This is NOT content encryption. It detects tampering with
 * server-stored metadata (timestamps, locations, titles).
 *
 * @param payload - The metadata object to sign
 * @param signingKey - Server-side signing key from environment
 */
export function signMetadata(
  payload: Record<string, unknown>,
  signingKey: string
): string {
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHmac(HMAC_ALGORITHM, signingKey)
    .update(canonical)
    .digest('hex');
}

/**
 * Verify metadata integrity signature.
 * Uses timing-safe comparison to prevent timing attacks.
 */
export function verifyMetadataSignature(
  payload: Record<string, unknown>,
  signature: string,
  signingKey: string
): boolean {
  const expected = signMetadata(payload, signingKey);
  const expectedBuf = Buffer.from(expected, 'hex');
  const receivedBuf = Buffer.from(signature, 'hex');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return timingSafeEqual(expectedBuf, receivedBuf);
}

// ─────────────────────────────────────────────────────────────
// Signed Media URLs
// ─────────────────────────────────────────────────────────────

export interface SignedUrlPayload {
  mediaId: string;
  vaultId: string;
  expiresAt: number; // Unix timestamp
}

/**
 * Generate a signed token for media URL access.
 * Media is never served without a valid, unexpired signed token.
 */
export function generateSignedMediaToken(
  payload: SignedUrlPayload,
  signingKey: string
): string {
  const data = `${payload.mediaId}:${payload.vaultId}:${payload.expiresAt}`;
  const signature = createHmac(HMAC_ALGORITHM, signingKey)
    .update(data)
    .digest('base64url');
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encodedPayload}.${signature}`;
}

/**
 * Verify and decode a signed media token.
 * Returns null if invalid or expired — never throws.
 */
export function verifySignedMediaToken(
  token: string,
  signingKey: string
): SignedUrlPayload | null {
  try {
    const [encodedPayload, signature] = token.split('.');
    if (!encodedPayload || !signature) return null;

    const payload: SignedUrlPayload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    );

    if (Date.now() > payload.expiresAt) return null;

    const data = `${payload.mediaId}:${payload.vaultId}:${payload.expiresAt}`;
    const expectedSig = createHmac(HMAC_ALGORITHM, signingKey)
      .update(data)
      .digest('base64url');

    const expectedBuf = Buffer.from(expectedSig);
    const receivedBuf = Buffer.from(signature);
    if (expectedBuf.length !== receivedBuf.length) return null;
    if (!timingSafeEqual(expectedBuf, receivedBuf)) return null;

    return payload;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// Storage Access Tokens
// ─────────────────────────────────────────────────────────────

/**
 * Generate a time-limited token authorizing read access to one storage key.
 *
 * Used to gate media that browsers fetch without custom headers — `<audio src>`,
 * `<img src>` — where a bearer token in the URL is the only workable carrier.
 *
 * The token is bound to the exact storage key, so it cannot be replayed against a
 * different object. It is a bearer capability: anyone holding it can read that
 * object until it expires. Keep expiry short and never log the token.
 *
 * @param storageKey - The object key this token authorizes
 * @param expiresAtMs - Absolute expiry as a Unix timestamp in milliseconds
 * @param signingKey - Server-side HMAC key from environment
 */
export function generateStorageAccessToken(
  storageKey: string,
  expiresAtMs: number,
  signingKey: string
): string {
  const signature = createHmac(HMAC_ALGORITHM, signingKey)
    .update(`storage-access:${storageKey}:${expiresAtMs}`)
    .digest('base64url');
  return `${expiresAtMs}.${signature}`;
}

/**
 * Verify a storage access token against the key it is supposed to authorize.
 * Returns false for malformed, expired, mismatched, or tampered tokens.
 * Never throws — callers treat false as "deny".
 */
export function verifyStorageAccessToken(
  storageKey: string,
  token: string,
  signingKey: string
): boolean {
  try {
    const separatorIdx = token.indexOf('.');
    if (separatorIdx <= 0) return false;

    const expiresAtRaw = token.slice(0, separatorIdx);
    const signature = token.slice(separatorIdx + 1);
    if (!signature) return false;

    if (!/^\d+$/.test(expiresAtRaw)) return false;
    const expiresAtMs = Number(expiresAtRaw);
    if (!Number.isSafeInteger(expiresAtMs)) return false;
    if (Date.now() > expiresAtMs) return false;

    const expected = createHmac(HMAC_ALGORITHM, signingKey)
      .update(`storage-access:${storageKey}:${expiresAtMs}`)
      .digest('base64url');

    const expectedBuf = Buffer.from(expected);
    const receivedBuf = Buffer.from(signature);
    if (expectedBuf.length !== receivedBuf.length) return false;
    return timingSafeEqual(expectedBuf, receivedBuf);
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────
// Canary Record Fingerprinting
// ─────────────────────────────────────────────────────────────

/**
 * Generate a fingerprint for canary (honeypot) records.
 * If a canary record is accessed, this fingerprint is used
 * to detect and alert on insider access.
 */
export function generateCanaryFingerprint(recordId: string, signingKey: string): string {
  return createHmac(HMAC_ALGORITHM, signingKey)
    .update(`canary:${recordId}`)
    .digest('hex');
}
