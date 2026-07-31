/**
 * Object Storage Service
 *
 * S3-compatible object storage (MinIO locally, any S3-compatible provider in production).
 * SECURITY:
 * - All keys use a structured path: {vaultId}/{memoryId}/{mediaId}
 * - Signed URLs expire in 1 hour — no permanent public URLs
 * - Upload presigned URLs validated server-side before use
 * - Server-side encryption (AES256) on every upload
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
import { mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../../config/index.js';
import { StorageError } from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';

// ── Dev mode: local file storage ──────────────────────────────
const __dir = dirname(fileURLToPath(import.meta.url));
const DEV_MEDIA_DIR = join(__dir, '..', '..', '..', 'dev-media');
if (config.storage.isLocal && !existsSync(DEV_MEDIA_DIR)) {
  mkdirSync(DEV_MEDIA_DIR, { recursive: true });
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
  // Dev mode — serve from local API route
  if (config.storage.isLocal) {
    return `${config.storage.cdnBaseUrl}/${encodeURIComponent(storageKey)}`;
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
    const localPath = join(DEV_MEDIA_DIR, storageKey.replace(/[/\\:]/g, '_'));
    return existsSync(localPath);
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

export async function deleteObject(storageKey: string): Promise<void> {
  if (config.storage.isLocal) return; // dev mode — no-op
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: config.storage.bucket, Key: storageKey }));
  } catch (err) {
    logger.error('Failed to delete object from storage', { err });
    throw new StorageError();
  }
}
