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

import type { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { config } from '../../config/index.js';
import { generateBlindIndex } from '@echovault/crypto-core';
import {
  NotFoundError,
  AgeLockError,
  ValidationError,
  BereavementModeError,
} from '../../shared/errors/index.js';
import { logger } from '../../shared/logger/index.js';
import { assertVaultAccess } from '../vault/vault.service.js';
import { deleteObject, generateDownloadSignedUrl } from '../media/storage.service.js';
// SQLite has no enum type, so the dev schema stores these as String and the
// generated client types them as String. This union restores the real values.
//
// It said 'ARCHIVED' — a value the PostgreSQL enum does not have. SQLite accepts
// any string, so writing it would have succeeded locally and been rejected by
// PostgreSQL. Kept in sync by scripts/check-schema-parity.mjs.
// Source of truth: MemoryStatus in prisma/schema.prisma.
type MemoryStatus = 'PROCESSING' | 'READY' | 'AGE_LOCKED' | 'ERROR';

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

/**
 * Derive the keyed lookup indexes for a memory's searchable metadata.
 * Extracted so createMemory reads as a sequence of steps rather than a wall of
 * conditionals, and so the same derivation is testable on its own.
 */
function buildSearchIndexes(
  vaultId: string,
  input: Pick<CreateMemoryInput, 'memorizedAt' | 'countryCode' | 'city'>
): { yearBlindIndex: string | null; countryBlindIndex: string | null; cityBlindIndex: string | null } {
  const signingKey = config.crypto.vaultSigningKey;
  const index = (value: string): string => generateBlindIndex(value, vaultId, signingKey);

  return {
    yearBlindIndex: input.memorizedAt
      ? index(new Date(input.memorizedAt).getFullYear().toString())
      : null,
    countryBlindIndex: input.countryCode ? index(input.countryCode.toLowerCase()) : null,
    cityBlindIndex: input.city ? index(input.city.toLowerCase()) : null,
  };
}

/**
 * An age lock must carry the field its type depends on, or it silently never
 * unlocks. Validated before write, not at read time.
 */
function assertAgeLockIsUsable(ageLock: CreateMemoryInput['ageLock']): void {
  if (!ageLock) return;
  if (ageLock.type === 'DATE' && !ageLock.unlockDate) {
    throw new ValidationError('Age lock of type DATE requires unlockDate');
  }
  if (ageLock.type === 'AGE' && !ageLock.unlockAgeYears) {
    throw new ValidationError('Age lock of type AGE requires unlockAgeYears');
  }
}

/** Age-lock columns for a create, or their null equivalents. */
function ageLockColumns(ageLock: CreateMemoryInput['ageLock']) {
  return {
    status: ageLock ? ('AGE_LOCKED' as const) : ('PROCESSING' as const),
    ageLockType: ageLock?.type ?? null,
    ageLockDate: ageLock?.unlockDate ? new Date(ageLock.unlockDate) : null,
    ageLockAgeYears: ageLock?.unlockAgeYears ?? null,
    ageLockTargetUserId: ageLock?.targetUserId ?? null,
  };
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

  assertAgeLockIsUsable(input.ageLock);
  const searchIndexes = buildSearchIndexes(input.vaultId, input);

  const memory = await prisma.memory.create({
    data: {
      vaultId: input.vaultId,
      createdByUserId: dbUserId,
      encryptedTitle: input.encryptedTitle,
      isTitleAiGenerated: false,
      memorizedAt: new Date(input.memorizedAt),
      // Readable location, stored so the product can display what the user typed.
      // Previously only the keyed indexes below were written, so every location a
      // user entered was accepted and then silently discarded.
      city: input.city ?? null,
      country: input.country ?? null,
      countryCode: input.countryCode ?? null,
      ...searchIndexes,
      isMinorTagged: input.isMinorTagged ?? false,
      ...ageLockColumns(input.ageLock),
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
      city: true,
      country: true,
      countryCode: true,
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

  // Attach a time-limited signed URL per media item. Clients must use these
  // rather than constructing a media URL from the storage key: the media route
  // is access-controlled and a bare key will be refused.
  const mediaItems = await Promise.all(
    memory.mediaItems.map(async (item) => ({
      ...item,
      url: await generateDownloadSignedUrl(item.storageKey),
    }))
  );

  return { ...memory, mediaItems };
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
        city: true,
        country: true,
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
        hasAudio: (mediaItems as { mediaType: string }[]).some((mi) => mi.mediaType === 'AUDIO'),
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

/**
 * Delete a memory and everything stored for it.
 *
 * Order matters. Stored objects are deleted FIRST, and the database rows only
 * once every object is gone. If an object cannot be deleted we abort with an
 * error and leave the memory intact, because the alternative — reporting
 * "deleted" while readable audio and photos remain in storage — is the exact
 * failure this function exists to prevent.
 *
 * Consequence: a failure partway through object deletion leaves a memory whose
 * media is partially missing. That state is visible to the user and retryable.
 * See docs/decisions/ADR-0004-deletion-lifecycle.md for the accepted tradeoff
 * and the deletion-journal design that replaces this.
 *
 * NOT yet covered by this function (tracked in ADR-0004): derived AI artifacts,
 * share tokens, backups, and log retention.
 */
export async function deleteMemory(
  memoryId: string,
  requestingUserId: string
): Promise<void> {
  const memory = await prisma.memory.findUnique({
    where: { id: memoryId },
    select: {
      vaultId: true,
      status: true,
      mediaItems: { select: { storageKey: true, fileSizeBytes: true } },
      narrations: { select: { storageKey: true } },
    },
  });
  if (!memory) throw new NotFoundError('Memory');

  // MEMBER role required — viewers cannot delete
  const { userId: dbUserId } = await assertVaultAccess(memory.vaultId, requestingUserId, 'MEMBER');

  // Bereavement guard. This is lifted via PATCH /api/v1/vaults/:vaultId/bereavement
  // by an owner or guardian — before, nothing could clear the flag and deletion
  // was permanently disabled for the vault.
  const vault = await prisma.vault.findUnique({
    where: { id: memory.vaultId },
    select: { isInBereavementMode: true },
  });
  if (vault?.isInBereavementMode) {
    throw new BereavementModeError();
  }

  // 1. Remove stored objects. Idempotent, so a retry after a partial failure works.
  const storageKeys = [
    ...memory.mediaItems.map((m) => m.storageKey),
    ...memory.narrations.map((n) => n.storageKey),
  ];
  for (const key of storageKeys) {
    // Propagates StorageError — the memory row survives and the user can retry.
    await deleteObject(key);
  }

  // 2. Remove database rows and reclaim the vault's storage quota.
  const bytesToReclaim = memory.mediaItems.reduce(
    (sum, item) => sum + item.fileSizeBytes,
    BigInt(0)
  );

  await prisma.$transaction(async (tx) => {
    await tx.mediaItem.deleteMany({ where: { memoryId } });
    await tx.narration.deleteMany({ where: { memoryId } });
    await tx.memory.delete({ where: { id: memoryId } });

    // Clamp at zero rather than decrementing blindly: historical rows predate
    // storage accounting, so the counter can be lower than what we reclaim.
    const current = await tx.vault.findUnique({
      where: { id: memory.vaultId },
      select: { storageUsedBytes: true },
    });
    const used = current?.storageUsedBytes ?? BigInt(0);
    await tx.vault.update({
      where: { id: memory.vaultId },
      data: { storageUsedBytes: used > bytesToReclaim ? used - bytesToReclaim : BigInt(0) },
    });
  });

  logger.audit('memory.deleted', {
    memoryId,
    vaultId: memory.vaultId,
    userId: dbUserId,
    info: `${storageKeys.length} stored object(s) removed`,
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
  // Reject rather than silently substituting today's date. Quietly filing a
  // memory under the wrong year is worse than telling the user their input
  // could not be read.
  throw new ValidationError(
    `Could not read "${raw}" as a date. Try a year (1987), a month (June 1990), or a full date.`
  );
}

/**
 * Build the update payload from the fields the caller actually supplied.
 *
 * Every branch is "was this field provided?", so extracting them keeps the
 * caller readable and puts each field's derived index next to the field it comes
 * from.
 *
 * FIXED HERE: `countryBlindIndex` is derived from `countryCode`, but was
 * previously written under the `country` branch. Updating `countryCode` alone
 * left the index stale, and updating `country` alone wiped it — so country
 * filtering silently stopped matching. The index now moves with its source.
 */
function buildMemoryUpdatePayload(
  vaultId: string,
  input: UpdateMemoryDetailsInput
): Prisma.MemoryUpdateInput {
  const signingKey = config.crypto.vaultSigningKey;
  const index = (value: string): string => generateBlindIndex(value, vaultId, signingKey);
  const data: Prisma.MemoryUpdateInput = {};

  if (input.encryptedTitle !== undefined) {
    data.encryptedTitle = input.encryptedTitle;
    data.isTitleAiGenerated = false;
  }
  if (input.memorizedAt !== undefined) {
    const parsed = parseDateInput(input.memorizedAt);
    data.memorizedAt = parsed;
    data.yearBlindIndex = index(parsed.getFullYear().toString());
  }
  if (input.city !== undefined) {
    data.city = input.city || null;
    data.cityBlindIndex = input.city ? index(input.city.toLowerCase()) : null;
  }
  if (input.country !== undefined) {
    data.country = input.country || null;
  }
  if (input.countryCode !== undefined) {
    data.countryCode = input.countryCode || null;
    data.countryBlindIndex = input.countryCode ? index(input.countryCode.toLowerCase()) : null;
  }
  if (input.isMinorTagged !== undefined) {
    data.isMinorTagged = input.isMinorTagged;
  }

  return data;
}

export async function updateMemoryDetails(input: UpdateMemoryDetailsInput): Promise<void> {
  const memory = await prisma.memory.findUnique({
    where: { id: input.memoryId },
    select: { vaultId: true },
  });
  if (!memory) throw new NotFoundError('Memory');

  await assertVaultAccess(memory.vaultId, input.requestingUserId, 'MEMBER');

  const data = buildMemoryUpdatePayload(memory.vaultId, input);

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

