/**
 * Memory Service
 *
 * Business logic for creating, retrieving, and managing memories.
 * SECURITY:
 * - Vault access verified before every operation
 * - Age-locked memories return 403 until unlock condition is met
 * - Minor-tagged memories have restricted access
 * - Blind indexes used for all searchable fields — never plaintext
 */

import { prisma } from '../../db/prisma.js';
import { config } from '../../config/index.js';
import { generateBlindIndex } from '@echovault/crypto-core';
import {
  NotFoundError,
  AgeLockError,
  ValidationError,
} from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';
import { assertVaultAccess } from '../vault/vault.service.js';
// In dev mode (SQLite), Prisma enums are strings — define locally
type MemoryStatus = 'PROCESSING' | 'READY' | 'AGE_LOCKED' | 'ARCHIVED';

// ─────────────────────────────────────────────────────────────
// Create Memory
// ─────────────────────────────────────────────────────────────

export interface CreateMemoryInput {
  vaultId: string;
  createdByUserId: string;
  encryptedTitle: string;
  memorizedAt: string; // ISO 8601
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
}

export async function createMemory(input: CreateMemoryInput): Promise<{ memoryId: string }> {
  // assertVaultAccess resolves Keycloak ID → DB user ID and returns it
  const { userId: dbUserId } = await assertVaultAccess(input.vaultId, input.createdByUserId, 'MEMBER');

  // Check bereavement mode — new memories allowed but logged
  const vault = await prisma.vault.findUnique({
    where: { id: input.vaultId },
    select: { isInBereavementMode: true },
  });
  if (vault?.isInBereavementMode) {
    logger.info('Memory created in bereavement mode vault', {
      vaultId: input.vaultId,
      userId: dbUserId,
    });
  }

  const signingKey = config.crypto.vaultSigningKey;

  // Generate blind indexes for searchable metadata
  const yearBlindIndex = input.memorizedAt
    ? generateBlindIndex(
        new Date(input.memorizedAt).getFullYear().toString(),
        input.vaultId,
        signingKey
      )
    : null;

  const countryBlindIndex = input.countryCode
    ? generateBlindIndex(input.countryCode.toLowerCase(), input.vaultId, signingKey)
    : null;

  const cityBlindIndex = input.city
    ? generateBlindIndex(input.city.toLowerCase(), input.vaultId, signingKey)
    : null;

  // Validate age lock
  if (input.ageLock) {
    if (input.ageLock.type === 'DATE' && !input.ageLock.unlockDate) {
      throw new ValidationError('Age lock of type DATE requires unlockDate');
    }
    if (input.ageLock.type === 'AGE' && !input.ageLock.unlockAgeYears) {
      throw new ValidationError('Age lock of type AGE requires unlockAgeYears');
    }
  }

  const memory = await prisma.memory.create({
    data: {
      vaultId: input.vaultId,
      createdByUserId: dbUserId,
      encryptedTitle: input.encryptedTitle,
      isTitleAiGenerated: false,
      memorizedAt: new Date(input.memorizedAt),
      yearBlindIndex,
      countryBlindIndex,
      cityBlindIndex,
      isMinorTagged: input.isMinorTagged ?? false,
      status: input.ageLock ? 'AGE_LOCKED' : 'PROCESSING',
      ageLockType: input.ageLock?.type ?? null,
      ageLockDate: input.ageLock?.unlockDate ? new Date(input.ageLock.unlockDate) : null,
      ageLockAgeYears: input.ageLock?.unlockAgeYears ?? null,
      ageLockTargetUserId: input.ageLock?.targetUserId ?? null,
    },
    select: { id: true },
  });

  logger.audit('memory.created', {
    memoryId: memory.id,
    vaultId: input.vaultId,
    userId: dbUserId,
  });

  return { memoryId: memory.id };
}

// ─────────────────────────────────────────────────────────────
// Get Memory
// ─────────────────────────────────────────────────────────────

export async function getMemory(memoryId: string, requestingUserId: string) {
  const memory = await prisma.memory.findUnique({
    where: { id: memoryId },
    select: {
      id: true,
      vaultId: true,
      createdByUserId: true,
      status: true,
      encryptedTitle: true,
      isTitleAiGenerated: true,
      memorizedAt: true,
      isMinorTagged: true,
      transcriptAvailable: true,
      ageLockType: true,
      ageLockDate: true,
      ageLockAgeYears: true,
      createdAt: true,
      updatedAt: true,
      mediaItems: {
        select: {
          id: true,
          mediaType: true,
          storageKey: true,
          mimeType: true,
          durationSeconds: true,
          sortOrder: true,
          capturedAt: true,
          isCanary: true,
        },
        where: { isCanary: false }, // Never expose canary records in API responses
        orderBy: { sortOrder: 'asc' },
      },
      narrations: {
        select: {
          id: true,
          languageCode: true,
          isVoiceClone: true,
          confidenceScore: true,
        },
      },
    },
  });

  if (!memory) throw new NotFoundError('Memory');

  // Verify vault access
  await assertVaultAccess(memory.vaultId, requestingUserId);

  // Check age lock
  if (memory.status === 'AGE_LOCKED') {
    const isUnlocked = checkAgeLockCondition(memory);
    if (!isUnlocked) throw new AgeLockError();
  }

  return memory;
}

/**
 * Check if an age-lock condition is currently met
 */
function checkAgeLockCondition(memory: {
  ageLockType: string | null;
  ageLockDate: Date | null;
  ageLockAgeYears: number | null;
}): boolean {
  if (!memory.ageLockType) return true;
  if (memory.ageLockType === 'DATE' && memory.ageLockDate) {
    return new Date() >= memory.ageLockDate;
  }
  if (memory.ageLockType === 'MANUAL') return false; // Manual unlock only
  if (memory.ageLockType === 'AGE') return false; // Age check requires external context
  return false;
}

// ─────────────────────────────────────────────────────────────
// List Memories (paginated)
// ─────────────────────────────────────────────────────────────

export interface ListMemoriesInput {
  vaultId: string;
  requestingUserId: string;
  page?: number;
  pageSize?: number;
  yearFilter?: number | null;
  countryFilter?: string | null;
}

export async function listMemories(input: ListMemoriesInput) {
  await assertVaultAccess(input.vaultId, input.requestingUserId);

  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const signingKey = config.crypto.vaultSigningKey;

  // Build blind-index filters — never filter on plaintext
  const where: Record<string, unknown> = {
    vaultId: input.vaultId,
    // Never return age-locked memories in list (unless unlocked)
    NOT: { status: 'AGE_LOCKED' as MemoryStatus },
  };

  if (input.yearFilter) {
    where['yearBlindIndex'] = generateBlindIndex(
      input.yearFilter.toString(),
      input.vaultId,
      signingKey
    );
  }

  if (input.countryFilter) {
    where['countryBlindIndex'] = generateBlindIndex(
      input.countryFilter.toLowerCase(),
      input.vaultId,
      signingKey
    );
  }

  const [memories, total] = await Promise.all([
    prisma.memory.findMany({
      where,
      select: {
        id: true,
        encryptedTitle: true,
        isTitleAiGenerated: true,
        memorizedAt: true,
        status: true,
        isMinorTagged: true,
        transcriptAvailable: true,
        createdAt: true,
        _count: { select: { mediaItems: true } },
        mediaItems: {
          select: { mediaType: true },
          where: { isCanary: false },
          take: 1, // only need one AUDIO to know if hasAudio
        },
      },
      orderBy: { memorizedAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.memory.count({ where }),
  ]);

  return {
    items: memories.map((m) => {
      const { mediaItems, ...rest } = m;
      return {
        ...rest,
        hasAudio: (mediaItems as Array<{ mediaType: string }>).some((mi) => mi.mediaType === 'AUDIO'),
      };
    }),
    total,
    page,
    pageSize,
    hasNextPage: skip + memories.length < total,
  };
}

// ─────────────────────────────────────────────────────────────
// Update AI title
// ─────────────────────────────────────────────────────────────

export async function updateMemoryTitle(
  memoryId: string,
  encryptedTitle: string,
  isTitleAiGenerated: boolean,
  requestingUserId: string
): Promise<void> {
  const memory = await prisma.memory.findUnique({
    where: { id: memoryId },
    select: { vaultId: true },
  });
  if (!memory) throw new NotFoundError('Memory');

  await assertVaultAccess(memory.vaultId, requestingUserId, 'MEMBER');

  await prisma.memory.update({
    where: { id: memoryId },
    data: { encryptedTitle, isTitleAiGenerated },
  });

  logger.audit('memory.title_updated', {
    memoryId,
    vaultId: memory.vaultId,
    userId: requestingUserId,
  });
}

// ─────────────────────────────────────────────────────────────
// Mark memory ready (called by AI pipeline)
// ─────────────────────────────────────────────────────────────

export async function markMemoryReady(
  memoryId: string,
  transcriptAvailable: boolean
): Promise<void> {
  await prisma.memory.update({
    where: { id: memoryId },
    data: {
      status: 'READY',
      transcriptAvailable,
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Delete Memory
// ─────────────────────────────────────────────────────────────

export async function deleteMemory(
  memoryId: string,
  requestingUserId: string
): Promise<void> {
  const memory = await prisma.memory.findUnique({
    where: { id: memoryId },
    select: { vaultId: true, status: true },
  });
  if (!memory) throw new NotFoundError('Memory');

  // MEMBER role required — viewers cannot delete
  const { userId: dbUserId } = await assertVaultAccess(memory.vaultId, requestingUserId, 'MEMBER');

  // Bereavement guard — no deletions in bereavement mode without guardian
  const vault = await prisma.vault.findUnique({
    where: { id: memory.vaultId },
    select: { isInBereavementMode: true },
  });
  if (vault?.isInBereavementMode) {
    throw new ValidationError('Cannot delete memories while vault is in bereavement mode. Guardian approval required.');
  }

  // Cascade: delete all child rows then the memory in one atomic transaction.
  // Using explicit deleteMany (not onDelete:Cascade) so SQLite in dev mode
  // honours FK constraints without requiring PRAGMA foreign_keys=ON at runtime.
  await prisma.$transaction([
    prisma.mediaItem.deleteMany({ where: { memoryId } }),
    prisma.narration.deleteMany({ where: { memoryId } }),
    prisma.memory.delete({ where: { id: memoryId } }),
  ]);

  logger.audit('memory.deleted', {
    memoryId,
    vaultId: memory.vaultId,
    userId: dbUserId,
  });
}

// ─────────────────────────────────────────────────────────────
// Update Memory Details (date, location, person tag)
// ─────────────────────────────────────────────────────────────

export interface UpdateMemoryDetailsInput {
  memoryId: string;
  requestingUserId: string;
  encryptedTitle?: string;
  memorizedAt?: string;    // ISO 8601
  city?: string | null;
  country?: string | null;
  countryCode?: string | null;
  isMinorTagged?: boolean;
}

/**
 * Parses a loose human date string into an ISO 8601 date string.
 * Handles: "1987", "June 1990", "1990-06", full ISO strings, and natural English dates.
 */
function parseDateInput(raw: string): Date {
  const t = raw.trim();
  // Pure 4-digit year: "1987" → Jan 1 of that year
  if (/^\d{4}$/.test(t)) return new Date(`${t}-01-01T00:00:00.000Z`);
  // Year-month: "1990-06"
  if (/^\d{4}-\d{2}$/.test(t)) return new Date(`${t}-01T00:00:00.000Z`);
  // Try native parse (handles ISO 8601 and most English formats)
  const d = new Date(t);
  if (!isNaN(d.getTime())) return d;
  // Fallback to now — never throw; the client showed the user what they typed
  return new Date();
}

export async function updateMemoryDetails(input: UpdateMemoryDetailsInput): Promise<void> {
  const memory = await prisma.memory.findUnique({
    where: { id: input.memoryId },
    select: { vaultId: true },
  });
  if (!memory) throw new NotFoundError('Memory');

  await assertVaultAccess(memory.vaultId, input.requestingUserId, 'MEMBER');

  const signingKey = config.crypto.vaultSigningKey;

  // Recompute blind indexes for any updated searchable fields
  const yearBlindIndex = input.memorizedAt
    ? generateBlindIndex(
        parseDateInput(input.memorizedAt).getFullYear().toString(),
        memory.vaultId,
        signingKey
      )
    : undefined;

  const countryBlindIndex = input.countryCode
    ? generateBlindIndex(input.countryCode.toLowerCase(), memory.vaultId, signingKey)
    : undefined;

  const cityBlindIndex = input.city
    ? generateBlindIndex(input.city.toLowerCase(), memory.vaultId, signingKey)
    : undefined;

  // Build update payload — only include fields that were provided
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = {};
  if (input.encryptedTitle !== undefined) {
    data['encryptedTitle'] = input.encryptedTitle;
    data['isTitleAiGenerated'] = false;
  }
  if (input.memorizedAt !== undefined) {
    data['memorizedAt'] = parseDateInput(input.memorizedAt);
    data['yearBlindIndex'] = yearBlindIndex;
  }
  if (input.city !== undefined) {
    data['cityBlindIndex'] = cityBlindIndex ?? null;
  }
  if (input.country !== undefined) {
    data['countryBlindIndex'] = countryBlindIndex ?? null;
  }
  if (input.isMinorTagged !== undefined) {
    data['isMinorTagged'] = input.isMinorTagged;
  }

  if (Object.keys(data).length === 0) {
    throw new ValidationError('No fields to update');
  }

  await prisma.memory.update({ where: { id: input.memoryId }, data });

  logger.audit('memory.details_updated', {
    memoryId: input.memoryId,
    vaultId: memory.vaultId,
    userId: input.requestingUserId,
  });
}

