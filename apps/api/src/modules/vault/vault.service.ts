/**
 * Vault Service
 *
 * Business logic for vault creation, membership, and access control.
 * SECURITY: Every operation verifies the requesting user has vault access
 * before performing any action.
 */

import { prisma } from '../../db/prisma.js';
import { config } from '../../config/index.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  ValidationError,
} from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';

// ─────────────────────────────────────────────────────────────
// Access verification — called before every vault operation
// ─────────────────────────────────────────────────────────────

export async function assertVaultAccess(
  vaultId: string,
  keycloakOrDbUserId: string,
  minRole: 'VIEWER' | 'MEMBER' | 'GUARDIAN' | 'OWNER' = 'VIEWER'
): Promise<{ vaultId: string; userId: string; role: string }> {
  // userId from request.user is always the Keycloak ID (sub claim).
  // VaultMember.userId is the internal DB user ID (CUID).
  // Resolve Keycloak ID → DB user ID before the membership check.
  const dbUser = await prisma.user.findUnique({
    where: { keycloakId: keycloakOrDbUserId },
    select: { id: true },
  });

  // If we can't find the user at all, treat as forbidden (no info leakage)
  if (!dbUser) throw new ForbiddenError();

  const userId = dbUser.id;

  const member = await prisma.vaultMember.findUnique({
    where: { vaultId_userId: { vaultId, userId } },
    select: { role: true, vaultId: true, userId: true },
  });

  if (!member) throw new ForbiddenError();

  const roleHierarchy: Record<string, number> = { VIEWER: 0, MEMBER: 1, GUARDIAN: 2, OWNER: 3 };
  if ((roleHierarchy[member.role] ?? -1) < (roleHierarchy[minRole] ?? 0)) {
    throw new ForbiddenError();
  }

  return { vaultId, userId, role: member.role };
}

// ─────────────────────────────────────────────────────────────
// Create Vault
// ─────────────────────────────────────────────────────────────

export interface CreateVaultInput {
  encryptedName: string;
  encryptedOwnerDisplayName: string;
  ownerUserId: string;
}

export async function createVault(input: CreateVaultInput): Promise<{ vaultId: string }> {
  // Ensure user exists
  let user = await prisma.user.findUnique({
    where: { keycloakId: input.ownerUserId },
    select: { id: true },
  });

  if (!user) {
    user = await prisma.user.create({
      data: { keycloakId: input.ownerUserId },
      select: { id: true },
    });
  }

  const vault = await prisma.vault.create({
    data: {
      ownerId: user.id,
      encryptedName: input.encryptedName,
      members: {
        create: {
          userId: user.id,
          role: 'OWNER',
          encryptedDisplayName: input.encryptedOwnerDisplayName,
        },
      },
    },
    select: { id: true },
  });

  logger.audit('vault.created', { vaultId: vault.id, userId: user.id });
  return { vaultId: vault.id };
}

// ─────────────────────────────────────────────────────────────
// Get Vault
// ─────────────────────────────────────────────────────────────

export async function getVault(vaultId: string, requestingUserId: string) {
  await assertVaultAccess(vaultId, requestingUserId);

  const vault = await prisma.vault.findUnique({
    where: { id: vaultId },
    select: {
      id: true,
      encryptedName: true,
      storageUsedBytes: true,
      isInBereavementMode: true,
      guardianUserId: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { members: true, memories: true } },
    },
  });

  if (!vault) throw new NotFoundError('Vault');

  // BigInt is not JSON-serializable — convert to Number for the response
  // Max safe integer is ~9 petabytes which is well beyond any vault limit
  return {
    ...vault,
    storageUsedBytes: Number(vault.storageUsedBytes),
  };
}

// ─────────────────────────────────────────────────────────────
// Invite Member
// ─────────────────────────────────────────────────────────────

export interface InviteMemberInput {
  vaultId: string;
  invitingUserId: string;
  inviteeKeycloakId: string;
  encryptedDisplayName: string;
  role: 'MEMBER' | 'VIEWER';
}

export async function inviteMember(input: InviteMemberInput): Promise<void> {
  // Only OWNER or GUARDIAN can invite
  await assertVaultAccess(input.vaultId, input.invitingUserId, 'GUARDIAN');

  // Check vault member limit
  const memberCount = await prisma.vaultMember.count({
    where: { vaultId: input.vaultId },
  });

  if (memberCount >= config.limits.maxVaultMembersBase) {
    throw new ValidationError(
      `Vault has reached the maximum of ${config.limits.maxVaultMembersBase} members for the MVP plan`
    );
  }

  // Ensure invitee user record exists
  let invitee = await prisma.user.findUnique({
    where: { keycloakId: input.inviteeKeycloakId },
    select: { id: true },
  });
  if (!invitee) {
    invitee = await prisma.user.create({
      data: { keycloakId: input.inviteeKeycloakId },
      select: { id: true },
    });
  }

  // Check for existing membership
  const existing = await prisma.vaultMember.findUnique({
    where: { vaultId_userId: { vaultId: input.vaultId, userId: invitee.id } },
  });
  if (existing) throw new ConflictError('Vault membership');

  await prisma.vaultMember.create({
    data: {
      vaultId: input.vaultId,
      userId: invitee.id,
      role: input.role,
      encryptedDisplayName: input.encryptedDisplayName,
    },
  });

  logger.audit('vault.member_invited', {
    vaultId: input.vaultId,
    userId: input.invitingUserId,
    familyMemberId: invitee.id,
  });
}

// ─────────────────────────────────────────────────────────────
// Bereavement mode
// ─────────────────────────────────────────────────────────────

/**
 * Turn bereavement mode on or off.
 *
 * Bereavement mode blocks memory deletion. Until this function existed, the flag
 * could only be set — marking a member deceased switched it on and nothing could
 * ever switch it off, which permanently disabled deletion for that vault.
 *
 * Requires GUARDIAN or OWNER. Both directions are audited: lifting a deletion
 * hold is exactly as sensitive as applying one.
 */
export async function setBereavementMode(
  vaultId: string,
  requestingUserId: string,
  enabled: boolean
): Promise<{ isInBereavementMode: boolean }> {
  const { userId: dbUserId } = await assertVaultAccess(vaultId, requestingUserId, 'GUARDIAN');

  const vault = await prisma.vault.findUnique({
    where: { id: vaultId },
    select: { isInBereavementMode: true },
  });
  if (!vault) throw new NotFoundError('Vault');

  if (vault.isInBereavementMode === enabled) {
    return { isInBereavementMode: enabled };
  }

  await prisma.vault.update({
    where: { id: vaultId },
    data: { isInBereavementMode: enabled },
  });

  logger.audit(
    enabled ? 'vault.bereavement_mode_activated' : 'vault.bereavement_mode_lifted',
    { vaultId, userId: dbUserId }
  );

  return { isInBereavementMode: enabled };
}

// ─────────────────────────────────────────────────────────────
// Mark member as deceased — triggers bereavement mode
// ─────────────────────────────────────────────────────────────

export async function markMemberDeceased(
  vaultId: string,
  targetMemberId: string,
  requestingUserId: string
): Promise<void> {
  // Only OWNER or GUARDIAN can trigger bereavement mode
  await assertVaultAccess(vaultId, requestingUserId, 'GUARDIAN');

  const member = await prisma.vaultMember.findFirst({
    where: { vaultId, userId: targetMemberId },
    select: { id: true, isDeceased: true },
  });
  if (!member) throw new NotFoundError('Vault member');
  if (member.isDeceased) throw new ValidationError('Member is already marked as deceased');

  await prisma.$transaction([
    prisma.vaultMember.update({
      where: { id: member.id },
      data: { isDeceased: true, deceasedAt: new Date() },
    }),
    // Activate bereavement mode on the vault
    prisma.vault.update({
      where: { id: vaultId },
      data: { isInBereavementMode: true },
    }),
  ]);

  logger.audit('vault.bereavement_mode_activated', {
    vaultId,
    userId: requestingUserId,
    familyMemberId: targetMemberId,
  });
}
