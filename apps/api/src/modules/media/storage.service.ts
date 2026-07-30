/**
 * Object Storage Service
 *
 * S3-compatible object storage (MinIO locally, any S3-compatible provider in production).
 * SECURITY:
 * - All keys use a structured path: {vaultId}/{memoryId}/{mediaId}
 * - Signed URLs expire in 1 hour — no permanent public URLs
 * - Upload presigned URLs validated server-side before use
 * - Server-side encryption (AES256) on every upload
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../../config/index.js';
import { StorageError } from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';

const s3 = new S3Client({
  endpoint: config.storage.endpoint,
  region: config.storage.region,
  credentials: {
    accessKeyId: config.storage.accessKeyId,
    secretAccessKey: config.storage.secretAccessKey,
  },
  forcePathStyle: true, // Required for IBM COS
});

// ─────────────────────────────────────────────────────────────
// Key construction — strict path structure
// ─────────────────────────────────────────────────────────────

export function buildStorageKey(
  vaultId: string,
  memoryId: string,
  mediaId: string,
  extension: string
): string {
  // Sanitize inputs — only allow alphanumeric, hyphen, underscore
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
  try {
    const command = new PutObjectCommand({
      Bucket: config.storage.bucket,
      Key: storageKey,
      ContentType: mimeType,
      // Server-side encryption
      ServerSideEncryption: 'AES256',
    });
    return await getSignedUrl(s3, command, { expiresIn: 900 }); // 15 minutes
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
  try {
    const command = new GetObjectCommand({
      Bucket: config.storage.bucket,
      Key: storageKey,
    });
    return await getSignedUrl(s3, command, {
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
  try {
    await s3.send(new HeadObjectCommand({ Bucket: config.storage.bucket, Key: storageKey }));
    return true;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────
// Delete
// ─────────────────────────────────────────────────────────────

export async function deleteObject(storageKey: string): Promise<void> {
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: config.storage.bucket, Key: storageKey }));
  } catch (err) {
    logger.error('Failed to delete object from storage', { err });
    throw new StorageError();
  }
}
