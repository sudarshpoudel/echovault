/**
 * Narration Routes
 *
 * Prototype boundary for requesting AI narration in a target language.
 * CURRENT STATE:
 * - The downstream service returns placeholder queue acknowledgements.
 * - Durable queuing, content processing, and encryption are not implemented.
 * - Minor-tagged memories excluded from narration pipeline
 * - Confidence score returned with every narration
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate, requireUser } from '../../shared/middleware/auth.js';
import { prisma } from '../../db/prisma.js';
import { assertVaultAccess } from '../vault/vault.service.js';
import { generateDownloadSignedUrl } from '../media/storage.service.js';
import {
  NotFoundError,
  ValidationError,
  NotImplementedError,
} from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';
import { config } from '../../config/index.js';
import type { NarrationLanguage } from '@echovault/shared-types';

// Accepted target language codes — acceptance is not evidence of model capability.
// Keep in sync with:
//   apps/ai/src/main.py  SUPPORTED_LANGUAGES
//   packages/shared-types/src/index.ts  NarrationLanguage
const SUPPORTED_LANGUAGES = new Set<string>([
  'ne-NP', 'en-US', 'hi-IN', 'es-ES', 'fr-FR', 'de-DE',
  'ja-JP', 'ko-KR', 'zh-CN', 'ar-SA', 'pt-BR', 'ru-RU',
  'it-IT', 'tr-TR', 'vi-VN', 'th-TH', 'bn-BD', 'ur-PK',
  'sw-KE', 'id-ID',
]);

export async function narrationRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('onRequest', authenticate);

  /**
   * POST /api/v1/narrations
   * Request narration generation for a memory in a specific language.
   */
  app.post(
    '/',
    {
      schema: {
        body: {
          type: 'object',
          required: ['memoryId', 'languageCode'],
          properties: {
            memoryId: { type: 'string', minLength: 1, maxLength: 64 },
            languageCode: { type: 'string', minLength: 2, maxLength: 10 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { memoryId, languageCode } = request.body as {
        memoryId: string;
        languageCode: string;
      };

      if (!SUPPORTED_LANGUAGES.has(languageCode)) {
        throw new ValidationError(
          `Language '${languageCode}' is not supported. Supported: ${[...SUPPORTED_LANGUAGES].sort().join(', ')}`
        );
      }

      const memory = await prisma.memory.findUnique({
        where: { id: memoryId },
        select: {
          vaultId: true,
          status: true,
          isMinorTagged: true,
          transcriptAvailable: true,
        },
      });
      if (!memory) throw new NotFoundError('Memory');

      await assertVaultAccess(memory.vaultId, requireUser(request).userId);

      if (memory.status !== 'READY') {
        throw new ValidationError('Memory is not ready for narration yet');
      }

      if (!memory.transcriptAvailable) {
        throw new ValidationError(
          'This memory has no transcript yet, so it cannot be narrated. Audio and video transcription is not implemented — see docs/status/IMPLEMENTATION_STATUS.md.'
        );
      }

      // Minor-tagged memories: narration only allowed for vault members, extra logging
      if (memory.isMinorTagged) {
        logger.audit('narration.requested_for_minor_tagged_memory', {
          memoryId,
          vaultId: memory.vaultId,
          userId: requireUser(request).userId,
        });
      }

      // Check if narration already exists
      const existing = await prisma.narration.findUnique({
        where: { memoryId_languageCode: { memoryId, languageCode } },
        select: { id: true },
      });
      if (existing) {
        return reply.send({
          success: true,
          data: { message: 'Narration already exists', narrationId: existing.id },
          requestId: request.id,
        });
      }

      // In local dev the AI service is not running, and it is a skeleton even when
      // it is. Say that plainly — otherwise a refused connection surfaces as a
      // generic 500 and looks like a bug in the memory, not an absent feature.
      if (config.ai.isDisabled) {
        throw new NotImplementedError(
          'Narration generation is not available in local development. The AI service is a prototype that does not synthesise audio yet.'
        );
      }

      // Call the AI service prototype boundary. There is no enclave or durable queue yet.
      await queueNarrationJob(memoryId, memory.vaultId, languageCode as NarrationLanguage);

      logger.info('Narration job queued', {
        memoryId,
        vaultId: memory.vaultId,
        userId: requireUser(request).userId,
      });

      return reply.status(202).send({
        success: true,
        data: {
          message: 'Narration generation started. Check back in a few minutes.',
          estimatedSeconds: 60,
        },
        requestId: request.id,
      });
    }
  );

  /**
   * GET /api/v1/narrations/:narrationId/url
   * Get a signed URL for narration audio playback.
   */
  app.get(
    '/:narrationId/url',
    {
      schema: {
        params: {
          type: 'object',
          required: ['narrationId'],
          properties: { narrationId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { narrationId } = request.params as { narrationId: string };

      const narration = await prisma.narration.findUnique({
        where: { id: narrationId },
        select: {
          storageKey: true,
          languageCode: true,
          confidenceScore: true,
          isVoiceClone: true,
          memory: { select: { vaultId: true } },
        },
      });
      if (!narration) throw new NotFoundError('Narration');

      await assertVaultAccess(narration.memory.vaultId, requireUser(request).userId);

      const signedUrl = await generateDownloadSignedUrl(narration.storageKey);

      return reply.send({
        success: true,
        data: {
          signedUrl,
          expiresInSeconds: config.storage.signedUrlExpiryMs / 1000,
          languageCode: narration.languageCode,
          confidenceScore: narration.confidenceScore,
          isVoiceClone: narration.isVoiceClone,
          // AI transparency — always tell the user if this was synthesized
          aiGenerated: true,
        },
        requestId: request.id,
      });
    }
  );
}

// ─────────────────────────────────────────────────────────────
// AI Service Queue Integration
// ─────────────────────────────────────────────────────────────

async function queueNarrationJob(
  memoryId: string,
  vaultId: string,
  languageCode: NarrationLanguage
): Promise<void> {
  const response = await fetch(`${config.ai.serviceUrl}/narration/queue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': config.ai.serviceApiKey,
    },
    body: JSON.stringify({
      memoryId,
      vaultId,
      languageCode,
      // Future contract will require a reviewed content and key-handling design.
    }),
    signal: AbortSignal.timeout(10_000), // 10 second timeout
  });

  if (!response.ok) {
    // Keep the failure legible. Without this the caller sees only a generic 500.
    throw new NotImplementedError(
      `The AI service rejected the narration request (status ${response.status}). Narration is not a completed capability.`
    );
  }
}
