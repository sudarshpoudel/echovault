/**
 * Vault Routes
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate, requireUser } from '../../shared/middleware/auth.js';
import {
  createVault,
  getVault,
  inviteMember,
  markMemberDeceased,
  setBereavementMode,
} from './vault.service.js';

export async function vaultRoutes(app: FastifyInstance): Promise<void> {
  // Auth fires on onRequest — before body parsing and schema validation
  app.addHook('onRequest', authenticate);

  // POST /api/v1/vaults — Create vault
  app.post(
    '/',
    {
      schema: {
        body: {
          type: 'object',
          required: ['encryptedName', 'encryptedOwnerDisplayName'],
          properties: {
            encryptedName: { type: 'string', minLength: 1, maxLength: 2048 },
            encryptedOwnerDisplayName: { type: 'string', minLength: 1, maxLength: 2048 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { encryptedName, encryptedOwnerDisplayName } = request.body as {
        encryptedName: string;
        encryptedOwnerDisplayName: string;
      };

      const result = await createVault({
        encryptedName,
        encryptedOwnerDisplayName,
        ownerUserId: requireUser(request).userId,
      });

      return reply.status(201).send({
        success: true,
        data: result,
        requestId: request.id,
      });
    }
  );

  // GET /api/v1/vaults/:vaultId
  app.get(
    '/:vaultId',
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
      const vault = await getVault(vaultId, requireUser(request).userId);
      return reply.send({ success: true, data: vault, requestId: request.id });
    }
  );

  // POST /api/v1/vaults/:vaultId/members — Invite member
  app.post(
    '/:vaultId/members',
    {
      schema: {
        params: {
          type: 'object',
          required: ['vaultId'],
          properties: { vaultId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
        body: {
          type: 'object',
          required: ['inviteeKeycloakId', 'encryptedDisplayName', 'role'],
          properties: {
            inviteeKeycloakId: { type: 'string', minLength: 1, maxLength: 256 },
            encryptedDisplayName: { type: 'string', minLength: 1, maxLength: 2048 },
            role: { type: 'string', enum: ['MEMBER', 'VIEWER'] },
          },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId } = request.params as { vaultId: string };
      const body = request.body as {
        inviteeKeycloakId: string;
        encryptedDisplayName: string;
        role: 'MEMBER' | 'VIEWER';
      };

      await inviteMember({
        vaultId,
        invitingUserId: requireUser(request).userId,
        inviteeKeycloakId: body.inviteeKeycloakId,
        encryptedDisplayName: body.encryptedDisplayName,
        role: body.role,
      });

      return reply.status(201).send({
        success: true,
        data: { message: 'Member invited successfully' },
        requestId: request.id,
      });
    }
  );

  // PATCH /api/v1/vaults/:vaultId/bereavement — turn the deletion hold on or off
  app.patch(
    '/:vaultId/bereavement',
    {
      schema: {
        params: {
          type: 'object',
          required: ['vaultId'],
          properties: { vaultId: { type: 'string', minLength: 1, maxLength: 64 } },
        },
        body: {
          type: 'object',
          required: ['enabled'],
          properties: { enabled: { type: 'boolean' } },
          additionalProperties: false,
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId } = request.params as { vaultId: string };
      const { enabled } = request.body as { enabled: boolean };

      const result = await setBereavementMode(vaultId, requireUser(request).userId, enabled);

      return reply.send({
        success: true,
        data: {
          isInBereavementMode: result.isInBereavementMode,
          message: result.isInBereavementMode
            ? 'Bereavement mode is active. Memory deletion is blocked for this vault.'
            : 'Bereavement mode lifted. Memory deletion is allowed again.',
        },
        requestId: request.id,
      });
    }
  );

  // PATCH /api/v1/vaults/:vaultId/members/:memberId/deceased
  app.patch(
    '/:vaultId/members/:memberId/deceased',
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
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { vaultId, memberId } = request.params as { vaultId: string; memberId: string };
      await markMemberDeceased(vaultId, memberId, requireUser(request).userId);
      return reply.send({
        success: true,
        data: { message: 'Member marked as deceased. Bereavement mode activated.' },
        requestId: request.id,
      });
    }
  );
}
