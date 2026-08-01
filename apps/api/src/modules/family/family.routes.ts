/**
 * Family Module Routes
 *
 * Family-specific views: individual member memories, merge view.
 * MVP: list memories per family member + merged view.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate, requireUser } from '../../shared/middleware/auth.js';
import { prisma } from '../../db/prisma.js';
import { assertVaultAccess } from '../vault/vault.service.js';
import { NotFoundError } from '../../shared/errors/index.js';

export async function familyRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('onRequest', authenticate);

  /**
   * GET /api/v1/family/:vaultId/members
   * List all family members in a vault.
   */
  app.get(
    '/:vaultId/members',
    {
      schema: {
        params: {
          type: 'object',
          required: ['vaultId'],
          properties: { vaultId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId } = request.params as { vaultId: string };
      await assertVaultAccess(vaultId, requireUser(request).userId);

      const members = await prisma.vaultMember.findMany({
        where: { vaultId },
        select: {
          userId: true,
          role: true,
          encryptedDisplayName: true,
          isDeceased: true,
          deceasedAt: true,
          joinedAt: true,
        },
        orderBy: { joinedAt: 'asc' },
      });

      return reply.send({ success: true, data: members, requestId: request.id });
    }
  );

  /**
   * GET /api/v1/family/:vaultId/members/:memberId/memories
   * Get memories created by or featuring a specific family member.
   * MVP: returns memories created by the member (featuring = V1).
   */
  app.get(
    '/:vaultId/members/:memberId/memories',
    {
      schema: {
        params: {
          type: 'object',
          required: ['vaultId', 'memberId'],
          properties: {
            vaultId: { type: 'string', minLength: 1, maxLength: 64 },
            memberId: { type: 'string', minLength: 1, maxLength: 64 },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId, memberId } = request.params as { vaultId: string; memberId: string };
      const query = request.query as { page?: number; pageSize?: number };

      await assertVaultAccess(vaultId, requireUser(request).userId);

      // Verify target member exists in vault
      const member = await prisma.vaultMember.findFirst({
        where: { vaultId, userId: memberId },
        select: { userId: true },
      });
      if (!member) throw new NotFoundError('Family member');

      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(50, query.pageSize ?? 20);
      const skip = (page - 1) * pageSize;

      const [memories, total] = await Promise.all([
        prisma.memory.findMany({
          where: {
            vaultId,
            createdByUserId: memberId,
            NOT: { status: 'AGE_LOCKED' },
          },
          select: {
            id: true,
            encryptedTitle: true,
            isTitleAiGenerated: true,
            memorizedAt: true,
            status: true,
            isMinorTagged: true,
            createdAt: true,
            _count: { select: { mediaItems: true } },
          },
          orderBy: { memorizedAt: 'desc' },
          skip,
          take: pageSize,
        }),
        prisma.memory.count({
          where: {
            vaultId,
            createdByUserId: memberId,
            NOT: { status: 'AGE_LOCKED' },
          },
        }),
      ]);

      return reply.send({
        success: true,
        data: {
          items: memories,
          total,
          page,
          pageSize,
          hasNextPage: skip + memories.length < total,
          memberId,
        },
        requestId: request.id,
      });
    }
  );

  /**
   * GET /api/v1/family/:vaultId/merged
   * Merged view of all memories across all vault members.
   * Sorted by memorizedAt — the natural timeline.
   */
  app.get(
    '/:vaultId/merged',
    {
      schema: {
        params: {
          type: 'object',
          required: ['vaultId'],
          properties: { vaultId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId } = request.params as { vaultId: string };
      const query = request.query as { page?: number; pageSize?: number };

      await assertVaultAccess(vaultId, requireUser(request).userId);

      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(50, query.pageSize ?? 20);
      const skip = (page - 1) * pageSize;

      const [memories, total] = await Promise.all([
        prisma.memory.findMany({
          where: { vaultId, NOT: { status: 'AGE_LOCKED' } },
          select: {
            id: true,
            encryptedTitle: true,
            isTitleAiGenerated: true,
            memorizedAt: true,
            status: true,
            createdByUserId: true,
            isMinorTagged: true,
            createdAt: true,
            _count: { select: { mediaItems: true, narrations: true } },
          },
          orderBy: { memorizedAt: 'desc' },
          skip,
          take: pageSize,
        }),
        prisma.memory.count({
          where: { vaultId, NOT: { status: 'AGE_LOCKED' } },
        }),
      ]);

      return reply.send({
        success: true,
        data: {
          items: memories,
          total,
          page,
          pageSize,
          hasNextPage: skip + memories.length < total,
        },
        requestId: request.id,
      });
    }
  );
}
