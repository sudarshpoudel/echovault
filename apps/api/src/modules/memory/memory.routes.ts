/**
 * Memory Routes
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate, requireUser } from '../../shared/middleware/auth.js';
import {
  createMemory,
  getMemory,
  listMemories,
  updateMemoryTitle,
  deleteMemory,
  updateMemoryDetails,
} from './memory.service.js';

export async function memoryRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('onRequest', authenticate);

  // POST /api/v1/memories
  app.post(
    '/',
    {
      schema: {
        body: {
          type: 'object',
          required: ['vaultId', 'encryptedTitle', 'memorizedAt'],
          properties: {
            vaultId: { type: 'string', minLength: 1, maxLength: 64 },
            encryptedTitle: { type: 'string', minLength: 1, maxLength: 4096 },
            memorizedAt: { type: 'string', format: 'date-time' },
            city: { type: 'string', maxLength: 256, nullable: true },
            country: { type: 'string', maxLength: 256, nullable: true },
            countryCode: { type: 'string', maxLength: 2, nullable: true },
            isMinorTagged: { type: 'boolean' },
            ageLock: {
              type: 'object',
              nullable: true,
              properties: {
                type: { type: 'string', enum: ['DATE', 'AGE', 'MANUAL'] },
                unlockDate: { type: 'string', format: 'date-time', nullable: true },
                unlockAgeYears: { type: 'number', minimum: 1, maximum: 120, nullable: true },
                targetUserId: { type: 'string', nullable: true },
              },
              required: ['type'],
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as {
        vaultId: string;
        encryptedTitle: string;
        memorizedAt: string;
        city?: string | null;
        country?: string | null;
        countryCode?: string | null;
        isMinorTagged?: boolean;
        ageLock?: {
          type: 'DATE' | 'AGE' | 'MANUAL';
          unlockDate?: string | null;
          unlockAgeYears?: number | null;
          targetUserId?: string | null;
        } | null;
      };

      const result = await createMemory({
        ...body,
        createdByUserId: requireUser(request).userId,
      });

      return reply.status(201).send({
        success: true,
        data: result,
        requestId: request.id,
      });
    }
  );

  // GET /api/v1/memories/:memoryId
  app.get(
    '/:memoryId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['memoryId'],
          properties: { memoryId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { memoryId } = request.params as { memoryId: string };
      const memory = await getMemory(memoryId, requireUser(request).userId);
      return reply.send({ success: true, data: memory, requestId: request.id });
    }
  );

  // GET /api/v1/memories?vaultId=...
  app.get(
    '/',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['vaultId'],
          properties: {
            vaultId: { type: 'string', minLength: 1, maxLength: 64 },
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
            year: { type: 'integer', minimum: 1800, maximum: 2200, nullable: true },
            countryCode: { type: 'string', maxLength: 2, nullable: true },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = request.query as {
        vaultId: string;
        page?: number;
        pageSize?: number;
        year?: number | null;
        countryCode?: string | null;
      };

      const result = await listMemories({
        vaultId: query.vaultId,
        requestingUserId: requireUser(request).userId,
        page: query.page,
        pageSize: query.pageSize,
        yearFilter: query.year,
        countryFilter: query.countryCode,
      });

      return reply.send({ success: true, data: result, requestId: request.id });
    }
  );

  // PATCH /api/v1/memories/:memoryId/title
  app.patch(
    '/:memoryId/title',
    {
      schema: {
        params: {
          type: 'object',
          required: ['memoryId'],
          properties: { memoryId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
        body: {
          type: 'object',
          required: ['encryptedTitle'],
          properties: {
            encryptedTitle: { type: 'string', minLength: 1, maxLength: 4096 },
            isTitleAiGenerated: { type: 'boolean', default: false },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { memoryId } = request.params as { memoryId: string };
      const { encryptedTitle, isTitleAiGenerated } = request.body as {
        encryptedTitle: string;
        isTitleAiGenerated?: boolean;
      };

      await updateMemoryTitle(
        memoryId,
        encryptedTitle,
        isTitleAiGenerated ?? false,
        requireUser(request).userId
      );

      return reply.send({
        success: true,
        data: { message: 'Title updated' },
        requestId: request.id,
      });
    }
  );

  // PATCH /api/v1/memories/:memoryId/details
  app.patch(
    '/:memoryId/details',
    {
      schema: {
        params: {
          type: 'object',
          required: ['memoryId'],
          properties: { memoryId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
        body: {
          type: 'object',
          properties: {
            encryptedTitle: { type: 'string', minLength: 1, maxLength: 4096 },
            memorizedAt: { type: 'string', minLength: 1, maxLength: 64 },
            city: { type: 'string', maxLength: 256, nullable: true },
            country: { type: 'string', maxLength: 256, nullable: true },
            countryCode: { type: 'string', maxLength: 2, nullable: true },
            isMinorTagged: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { memoryId } = request.params as { memoryId: string };
      const body = request.body as {
        encryptedTitle?: string;
        memorizedAt?: string;
        city?: string | null;
        country?: string | null;
        countryCode?: string | null;
        isMinorTagged?: boolean;
      };

      await updateMemoryDetails({
        memoryId,
        requestingUserId: requireUser(request).userId,
        ...body,
      });

      return reply.send({
        success: true,
        data: { message: 'Memory updated' },
        requestId: request.id,
      });
    }
  );

  // DELETE /api/v1/memories/:memoryId
  app.delete(
    '/:memoryId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['memoryId'],
          properties: { memoryId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { memoryId } = request.params as { memoryId: string };
      await deleteMemory(memoryId, requireUser(request).userId);
      return reply.status(200).send({
        success: true,
        data: { message: 'Memory deleted' },
        requestId: request.id,
      });
    }
  );
}
