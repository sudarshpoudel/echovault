/**
 * Memory Service Unit Tests
 *
 * Verifies business logic in memory.service.ts
 * Mocks Prisma and vault access — tests behavior, not DB calls.
 */

import { jest } from '@jest/globals';

// ── ESM-compatible mocks ──────────────────────────────────────────────────────

const mockPrismaMemoryCreate = jest.fn();
const mockPrismaMemoryUpdate = jest.fn();
const mockPrismaVaultFindUnique = jest.fn();
const mockAssertVaultAccess = jest.fn();

jest.unstable_mockModule('../../src/db/prisma.js', () => ({
  prisma: {
    memory: {
      create: mockPrismaMemoryCreate,
      findUnique: jest.fn(),
      update: mockPrismaMemoryUpdate,
      findMany: jest.fn(),
      count: jest.fn(),
    },
    vault: { findUnique: mockPrismaVaultFindUnique },
    vaultMember: { findUnique: jest.fn() },
  },
}));

jest.unstable_mockModule('../../src/modules/vault/vault.service.js', () => ({
  assertVaultAccess: mockAssertVaultAccess.mockResolvedValue({
    vaultId: 'v1',
    userId: 'u1',
    role: 'MEMBER',
  }),
}));

jest.unstable_mockModule('../../src/config/index.js', () => ({
  config: {
    crypto: { vaultSigningKey: 'a'.repeat(64) },
    limits: { maxVaultMembersBase: 5, maxPhotosPerMemory: 20 },
  },
}));

// ── Import AFTER mocks are registered ────────────────────────────────────────

const { createMemory, markMemoryReady } = await import(
  '../../src/modules/memory/memory.service.js'
);

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('Memory Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createMemory', () => {
    it('generates blind index for year from memorizedAt', async () => {
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: false });
      mockPrismaMemoryCreate.mockResolvedValue({ id: 'mem-001' });

      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: 'encrypted-title-blob',
        memorizedAt: '1987-06-15T00:00:00.000Z',
      });

      const createCall = mockPrismaMemoryCreate.mock.calls[0] as any[];
      const data = createCall[0].data;
      // yearBlindIndex must be set and must not equal the plaintext year
      expect(data.yearBlindIndex).toBeDefined();
      expect(data.yearBlindIndex).not.toBe('1987');
    });

    it('sets status to AGE_LOCKED when ageLock is provided', async () => {
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: false });
      mockPrismaMemoryCreate.mockResolvedValue({ id: 'mem-002' });

      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: 'encrypted-title-blob',
        memorizedAt: '2024-01-01T00:00:00.000Z',
        ageLock: {
          type: 'DATE',
          unlockDate: '2030-01-01T00:00:00.000Z',
        },
      });

      const createCall = mockPrismaMemoryCreate.mock.calls[0] as any[];
      const data = createCall[0].data;
      expect(data.status).toBe('AGE_LOCKED');
      expect(data.ageLockType).toBe('DATE');
    });

    it('throws ValidationError if DATE lock has no unlockDate', async () => {
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: false });

      await expect(
        createMemory({
          vaultId: 'vault-001',
          createdByUserId: 'user-001',
          encryptedTitle: 'encrypted-title-blob',
          memorizedAt: '2024-01-01T00:00:00.000Z',
          ageLock: { type: 'DATE' },
        })
      ).rejects.toThrow('Age lock of type DATE requires unlockDate');
    });

    it('never stores plaintext location — only blind indexes', async () => {
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: false });
      mockPrismaMemoryCreate.mockResolvedValue({ id: 'mem-003' });

      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: 'encrypted-title-blob',
        memorizedAt: '2024-01-01T00:00:00.000Z',
        city: 'Kathmandu',
        country: 'Nepal',
        countryCode: 'NP',
      });

      const createCall = mockPrismaMemoryCreate.mock.calls[0] as any[];
      const data = createCall[0].data;
      // Blind indexes must not contain plaintext
      expect(data.cityBlindIndex).not.toBe('kathmandu');
      expect(data.countryBlindIndex).not.toBe('np');
      // No plaintext location fields stored
      expect(data.city).toBeUndefined();
      expect(data.country).toBeUndefined();
    });
  });

  describe('markMemoryReady', () => {
    it('sets status to READY and transcriptAvailable', async () => {
      mockPrismaMemoryUpdate.mockResolvedValue({});

      await markMemoryReady('mem-001', true);

      expect(mockPrismaMemoryUpdate).toHaveBeenCalledWith({
        where: { id: 'mem-001' },
        data: { status: 'READY', transcriptAvailable: true },
      });
    });
  });
});
