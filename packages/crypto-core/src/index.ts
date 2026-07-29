/**
 * EchoVault Crypto Core
 *
 * Zero-knowledge encryption primitives used on the server side.
 * These functions handle vault metadata signing and integrity checks.
 * CRITICAL: Content encryption/decryption happens on the client device.
 * This module NEVER decrypts memory content. It only handles:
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
 * Blind indexing allows searching encrypted data without exposing
 * the plaintext to the search index. The same value always produces
 * the same index given the same vaultId (acts as salt scoping).
 *
 * IMPORTANT: Only used for metadata fields (city names, country codes,
 * date fragments). NEVER used on memory content, transcripts, or titles.
 *
 * @param value - The plaintext value to index (e.g. city name)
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
