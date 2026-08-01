/**
 * Media Routes — Presigned Upload + Signed Download
 *
 * Media never passes through the API server.
 * Upload: client gets presigned URL → uploads directly to object storage
 * Download: client gets signed URL → downloads directly from CDN
 *
 * SECURITY:
 * - Vault access verified before any URL generation
 * - Upload URLs expire in 15 minutes
 * - Download URLs expire in 1 hour
 * - Upload confirmed via HEAD check before marking complete
 * - Minor-tagged memory media: extra access logging
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate, requireUser } from '../../shared/middleware/auth.js';
import { prisma } from '../../db/prisma.js';
import { assertVaultAccess } from '../vault/vault.service.js';
import {
  buildStorageKey,
  generateUploadPresignedUrl,
  generateDownloadSignedUrl,
  verifyUploadComplete,
} from './storage.service.js';
import { NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';
import { config } from '../../config/index.js';

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const MEDIA_TYPE_FROM_MIME: Record<string, 'AUDIO' | 'PHOTO' | 'VIDEO'> = {
  'audio/mpeg': 'AUDIO',
  'audio/wav': 'AUDIO',
  'audio/ogg': 'AUDIO',
  'audio/webm': 'AUDIO',
  'image/jpeg': 'PHOTO',
  'image/png': 'PHOTO',
  'image/heic': 'PHOTO',
  'image/webp': 'PHOTO',
  'video/mp4': 'VIDEO',
  'video/quicktime': 'VIDEO',
  'video/webm': 'VIDEO',
};

export async function mediaRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('onRequest', authenticate);

  /**
   * POST /api/v1/media/upload-url
   * Request a presigned URL for media upload.
   * Client uploads directly to object storage — media never passes through this server.
   */
  app.post(
    '/upload-url',
    {
      schema: {
        body: {
          type: 'object',
          required: ['memoryId', 'mimeType', 'fileSizeBytes'],
          properties: {
            memoryId: { type: 'string', minLength: 1, maxLength: 64 },
            mimeType: { type: 'string', minLength: 1, maxLength: 128 },
            fileSizeBytes: { type: 'integer', minimum: 1 },
            capturedAt: { type: 'string', format: 'date-time', nullable: true },
            sortOrder: { type: 'integer', minimum: 0, default: 0 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as {
        memoryId: string;
        mimeType: string;
        fileSizeBytes: number;
        capturedAt?: string | null;
        sortOrder?: number;
      };

      // Validate MIME type. Bind the extension here rather than asserting
      // non-null further down — the guard and the value it justifies belong
      // together, otherwise a later edit can separate them silently.
      const extension = ALLOWED_MIME_TYPES[body.mimeType];
      if (!extension) {
        throw new ValidationError(`Unsupported media type: ${body.mimeType}`);
      }

      // Validate file size
      const mediaType = MEDIA_TYPE_FROM_MIME[body.mimeType];
      const maxSizeBytes =
        mediaType === 'VIDEO'
          ? config.limits.maxVideoSizeMb * 1024 * 1024
          : mediaType === 'AUDIO'
          ? config.limits.maxAudioSizeMb * 1024 * 1024
          : config.limits.maxPhotoSizeMb * 1024 * 1024;

      if (body.fileSizeBytes > maxSizeBytes) {
        throw new ValidationError(
          `File size exceeds limit for ${mediaType.toLowerCase()}`
        );
      }

      // Verify memory exists and user has access
      const memory = await prisma.memory.findUnique({
        where: { id: body.memoryId },
        select: { vaultId: true, isMinorTagged: true, _count: { select: { mediaItems: true } } },
      });
      if (!memory) throw new NotFoundError('Memory');

      await assertVaultAccess(memory.vaultId, requireUser(request).userId, 'MEMBER');

      // Enforce photo count limit
      if (
        mediaType === 'PHOTO' &&
        memory._count.mediaItems >= config.limits.maxPhotosPerMemory
      ) {
        throw new ValidationError(
          `Maximum of ${config.limits.maxPhotosPerMemory} photos per memory`
        );
      }

      // Create media item record — status pending until upload confirmed
      const mediaId = crypto.randomUUID();
      const storageKey = buildStorageKey(memory.vaultId, body.memoryId, mediaId, extension);

      await prisma.mediaItem.create({
        data: {
          id: mediaId,
          memoryId: body.memoryId,
          mediaType,
          storageKey,
          mimeType: body.mimeType,
          fileSizeBytes: BigInt(body.fileSizeBytes),
          sortOrder: body.sortOrder ?? 0,
          capturedAt: body.capturedAt ? new Date(body.capturedAt) : null,
        },
      });

      const presignedUrl = await generateUploadPresignedUrl(storageKey, body.mimeType);

      if (memory.isMinorTagged) {
        logger.audit('media.upload_url_generated_for_minor_tagged_memory', {
          mediaId,
          memoryId: body.memoryId,
          vaultId: memory.vaultId,
          userId: requireUser(request).userId,
        });
      }

      return reply.status(201).send({
        success: true,
        data: {
          mediaId,
          uploadUrl: presignedUrl,
          expiresInSeconds: 900,
        },
        requestId: request.id,
      });
    }
  );

  /**
   * POST /api/v1/media/:mediaId/confirm
   * Confirm upload complete — verifies file exists in object storage.
   */
  app.post(
    '/:mediaId/confirm',
    {
      schema: {
        params: {
          type: 'object',
          required: ['mediaId'],
          properties: { mediaId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { mediaId } = request.params as { mediaId: string };

      const mediaItem = await prisma.mediaItem.findUnique({
        where: { id: mediaId },
        select: { storageKey: true, memoryId: true, memory: { select: { vaultId: true } } },
      });
      if (!mediaItem) throw new NotFoundError('Media item');

      await assertVaultAccess(mediaItem.memory.vaultId, requireUser(request).userId, 'MEMBER');

      const uploadComplete = await verifyUploadComplete(mediaItem.storageKey);
      if (!uploadComplete) {
        throw new ValidationError('Upload not yet complete — retry in a few seconds');
      }

      // Update vault storage usage
      await prisma.$transaction(async (tx) => {
        const item = await tx.mediaItem.findUnique({
          where: { id: mediaId },
          select: { fileSizeBytes: true },
        });
        if (item) {
          await tx.vault.update({
            where: { id: mediaItem.memory.vaultId },
            data: { storageUsedBytes: { increment: item.fileSizeBytes } },
          });
        }
      });

      logger.info('Media upload confirmed', {
        mediaId,
        memoryId: mediaItem.memoryId,
        vaultId: mediaItem.memory.vaultId,
        userId: requireUser(request).userId,
      });

      return reply.send({
        success: true,
        data: { confirmed: true },
        requestId: request.id,
      });
    }
  );

  /**
   * GET /api/v1/media/:mediaId/url
   * Get a signed download URL for a media item.
   * Expires in 1 hour.
   */
  app.get(
    '/:mediaId/url',
    {
      schema: {
        params: {
          type: 'object',
          required: ['mediaId'],
          properties: { mediaId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { mediaId } = request.params as { mediaId: string };

      const mediaItem = await prisma.mediaItem.findUnique({
        where: { id: mediaId },
        select: {
          storageKey: true,
          mimeType: true,
          isCanary: true,
          memory: { select: { vaultId: true } },
        },
      });
      if (!mediaItem) throw new NotFoundError('Media item');

      // Canary record accessed — trigger security alert
      if (mediaItem.isCanary) {
        logger.audit('security.canary_record_accessed', {
          mediaId,
          vaultId: mediaItem.memory.vaultId,
          userId: requireUser(request).userId,
          eventType: 'INSIDER_THREAT_DETECTED',
        });
        // Return 404 to not reveal it's a canary
        throw new NotFoundError('Media item');
      }

      await assertVaultAccess(mediaItem.memory.vaultId, requireUser(request).userId);

      const signedUrl = await generateDownloadSignedUrl(mediaItem.storageKey);

      return reply.send({
        success: true,
        data: {
          signedUrl,
          expiresInSeconds: config.storage.signedUrlExpiryMs / 1000,
          mimeType: mediaItem.mimeType,
        },
        requestId: request.id,
      });
    }
  );
}
