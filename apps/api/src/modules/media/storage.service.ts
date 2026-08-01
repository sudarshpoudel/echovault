/**
 * Object Storage Service
 *
 * S3-compatible object storage (MinIO locally, any S3-compatible provider in production).
 * SECURITY:
 * - All keys use a structured path: {vaultId}/{memoryId}/{mediaId}
 * - Signed URLs expire in 1 hour — no permanent public URLs
 * - Upload presigned URLs validated server-side before use
 * - Production upload requests ask the storage provider for AES256 server-side encryption;
 *   deployment verification is still required
 *
 * DEV MODE: uses local filesystem at apps/api/dev-media/ instead of S3.
 * Switch back to Docker: node restore-docker.mjs
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { generateStorageAccessToken } from '@echovault/crypto-core';
import { mkdirSync, existsSync, rmSync } from 'fs';
import { dirname, resolve, sep } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../../config/index.js';
import { StorageError } from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';

// ── Dev mode: local file storage ──────────────────────────────
const __dir = dirname(fileURLToPath(import.meta.url));
const DEV_MEDIA_DIR = resolve(__dir, '..', '..', '..', 'dev-media');
if (config.storage.isLocal && !existsSync(DEV_MEDIA_DIR)) {
  mkdirSync(DEV_MEDIA_DIR, { recursive: true });
}

/**
 * Flatten a storage key into a single dev-mode filename.
 *
 * Dev mode has no object store, so structured keys collapse into one directory.
 * Every dev-mode write, read, existence check, delete, and URL MUST go through
 * this function — a mismatch means files get written under one name and looked
 * for under another, which is how deletion silently left files behind.
 */
export function flattenStorageKey(storageKey: string): string {
  return storageKey.replace(/[/\\:*?"<>|]/g, '_');
}

/**
 * Map a storage key to its dev-mode file path.
 * Returns null if the resulting path would escape DEV_MEDIA_DIR.
 */
export function devLocalPathForKey(storageKey: string): string | null {
  const candidate = resolve(DEV_MEDIA_DIR, flattenStorageKey(storageKey));
  if (candidate !== DEV_MEDIA_DIR && !candidate.startsWith(DEV_MEDIA_DIR + sep)) {
    return null;
  }
  return candidate;
}

// ── Production: S3 client (null in dev mode) ──────────────────
function getS3(): S3Client {
  // Called only from non-dev paths — safe assertion
  return new S3Client({
    endpoint: config.storage.endpoint,
    region: config.storage.region,
    credentials: {
      accessKeyId: config.storage.accessKeyId,
      secretAccessKey: config.storage.secretAccessKey,
    },
    forcePathStyle: true,
  });
}

let _s3: S3Client | null = null;
function s3(): S3Client {
  if (!_s3) _s3 = getS3();
  return _s3;
}

// ─────────────────────────────────────────────────────────────
// Key construction — strict path structure
// ─────────────────────────────────────────────────────────────

export function buildStorageKey(
  vaultId: string,
  memoryId: string,
  mediaId: string,
  extension: string
): string {
  const safe = (s: string): string => s.replace(/[^a-zA-Z0-9_-]/g, '');
  return `vaults/${safe(vaultId)}/memories/${safe(memoryId)}/media/${safe(mediaId)}.${safe(extension)}`;
}

export function buildNarrationKey(
  vaultId: string,
  memoryId: string,
  languageCode: string
): string {
  const safe = (s: string): string => s.replace(/[^a-zA-Z0-9_-]/g, '');
  return `vaults/${safe(vaultId)}/memories/${safe(memoryId)}/narrations/${safe(languageCode)}.mp3`;
}

// ─────────────────────────────────────────────────────────────
// Upload
// ─────────────────────────────────────────────────────────────

/**
 * Generate a presigned upload URL.
 * The client uploads directly to object storage — media never passes through the API server.
 * Expiry: 15 minutes — short window to prevent abuse.
 */
export async function generateUploadPresignedUrl(
  storageKey: string,
  mimeType: string
): Promise<string> {
  // Dev mode — local upload endpoint (no S3)
  if (config.storage.isLocal) {
    return `http://localhost:${config.server.port}/dev-upload/${encodeURIComponent(storageKey)}`;
  }
  try {
    const command = new PutObjectCommand({
      Bucket: config.storage.bucket,
      Key: storageKey,
      ContentType: mimeType,
      ServerSideEncryption: 'AES256',
    });
    return await getSignedUrl(s3(), command, { expiresIn: 900 });
  } catch (err) {
    logger.error('Failed to generate upload presigned URL', { err });
    throw new StorageError();
  }
}

// ─────────────────────────────────────────────────────────────
// Signed Download URL
// ─────────────────────────────────────────────────────────────

/**
 * Generate a signed download URL. Expires in 1 hour.
 * Called only after verifying the requesting user has vault access.
 */
export async function generateDownloadSignedUrl(storageKey: string): Promise<string> {
  // Dev mode — serve from the local /dev-media route, gated by a signed token.
  // Without the token that route served every user's audio and photos to anyone
  // who could reach the port. Browsers do not send custom headers on <audio> and
  // <img> requests, so the capability has to travel in the URL.
  if (config.storage.isLocal) {
    const name = flattenStorageKey(storageKey);
    const token = generateStorageAccessToken(
      name,
      Date.now() + config.storage.signedUrlExpiryMs,
      config.crypto.vaultSigningKey
    );
    return `${config.storage.cdnBaseUrl}/${encodeURIComponent(name)}?t=${encodeURIComponent(token)}`;
  }
  try {
    const command = new GetObjectCommand({
      Bucket: config.storage.bucket,
      Key: storageKey,
    });
    return await getSignedUrl(s3(), command, {
      expiresIn: config.storage.signedUrlExpiryMs / 1000,
    });
  } catch (err) {
    logger.error('Failed to generate download signed URL', { err });
    throw new StorageError();
  }
}

// ─────────────────────────────────────────────────────────────
// Verify upload completed
// ─────────────────────────────────────────────────────────────

export async function verifyUploadComplete(storageKey: string): Promise<boolean> {
  // Dev mode — check local filesystem
  if (config.storage.isLocal) {
    const localPath = devLocalPathForKey(storageKey);
    return localPath !== null && existsSync(localPath);
  }
  try {
    await s3().send(new HeadObjectCommand({ Bucket: config.storage.bucket, Key: storageKey }));
    return true;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────
// Delete
// ─────────────────────────────────────────────────────────────

/**
 * Delete a stored object.
 *
 * Deleting an object that does not exist is a success, not an error: deletion is
 * idempotent so a retried memory deletion can complete.
 *
 * Throws StorageError if the object exists and could not be removed. Callers must
 * NOT report a deletion as complete when this throws — leaving readable media
 * behind after a user asked for deletion is the failure this guards against.
 */
export async function deleteObject(storageKey: string): Promise<void> {
  // A blank key is a corrupt row, not an object. Previously this resolved to the
  // dev-media directory itself and rmSync threw on it, which made the memory
  // permanently undeletable. There is nothing to remove, so report success and
  // leave a trace for reconciliation.
  if (!storageKey.trim()) {
    logger.error('Media row has an empty storage key — nothing to delete', {
      eventType: 'storage.empty_key_skipped',
    });
    return;
  }

  if (config.storage.isLocal) {
    // Dev mode previously no-op'd here, so every "deleted" memory left its audio
    // and photos readable on disk forever.
    const localPath = devLocalPathForKey(storageKey);
    if (localPath === null) {
      logger.error('Refused to delete outside the dev media directory', {
        info: 'storage key escaped dev-media',
      });
      throw new StorageError();
    }
    try {
      rmSync(localPath, { force: true });
      return;
    } catch (err) {
      logger.error('Failed to delete local dev media file', { err });
      throw new StorageError();
    }
  }
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: config.storage.bucket, Key: storageKey }));
  } catch (err) {
    logger.error('Failed to delete object from storage', { err });
    throw new StorageError();
  }
}
