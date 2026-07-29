/**
 * Crypto Core Unit Tests — mapped to implementation
 */

import {
  createMemory,
  markMemoryReady,
} from '../../src/modules/memory/memory.service';

// Minimal mocks — we test behavior, not DB calls
jest.mock('../../src/db/prisma', () => ({
  prisma: {
    memory: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    vault: {
      findUnique: jest.fn(),
    },
    vaultMember: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('../../src/modules/vault/vault.service', () => ({
  assertVaultAccess: jest.fn().mockResolvedValue({ vaultId: 'v1', userId: 'u1', role: 'MEMBER' }),
}));

jest.mock('../../src/config/index', () => ({
  config: {
    crypto: { vaultSigningKey: 'a'.repeat(64) },
    limits: { maxVaultMembersBase: 5, maxPhotosPerMemory: 20 },
  },
}));

describe('Memory Service', () => {
  describe('createMemory', () => {
    const { prisma } = require('../../src/db/prisma');

    it('generates blind index for year from memorizedAt', async () => {
      prisma.vault.findUnique.mockResolvedValue({ isInBereavementMode: false });
      prisma.memory.create.mockResolvedValue({ id: 'mem-001' });

      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: 'encrypted-title-blob',
        memorizedAt: '1987-06-15T00:00:00.000Z',
      });

      const createCall = prisma.memory.create.mock.calls[0][0];
      // yearBlindIndex must be set and must not equal the plaintext year
      expect(createCall.data.yearBlindIndex).toBeDefined();
      expect(createCall.data.yearBlindIndex).not.toBe('1987');
    });

    it('sets status to AGE_LOCKED when ageLock is provided', async () => {
      prisma.vault.findUnique.mockResolvedValue({ isInBereavementMode: false });
      prisma.memory.create.mockResolvedValue({ id: 'mem-002' });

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

      const createCall = prisma.memory.create.mock.calls[0][0];
      expect(createCall.data.status).toBe('AGE_LOCKED');
      expect(createCall.data.ageLockType).toBe('DATE');
    });

    it('throws ValidationError if DATE lock has no unlockDate', async () => {
      prisma.vault.findUnique.mockResolvedValue({ isInBereavementMode: false });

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
      prisma.vault.findUnique.mockResolvedValue({ isInBereavementMode: false });
      prisma.memory.create.mockResolvedValue({ id: 'mem-003' });

      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: 'encrypted-title-blob',
        memorizedAt: '2024-01-01T00:00:00.000Z',
        city: 'Kathmandu',
        country: 'Nepal',
        countryCode: 'NP',
      });

      const createCall = prisma.memory.create.mock.calls[0][0];
      // Blind indexes must not contain plaintext
      expect(createCall.data.cityBlindIndex).not.toBe('kathmandu');
      expect(createCall.data.countryBlindIndex).not.toBe('np');
      // No plaintext location fields
      expect(createCall.data.city).toBeUndefined();
      expect(createCall.data.country).toBeUndefined();
    });
  });

  describe('markMemoryReady', () => {
    const { prisma } = require('../../src/db/prisma');

    it('sets status to READY and transcriptAvailable', async () => {
      prisma.memory.update.mockResolvedValue({});

      await markMemoryReady('mem-001', true);

      expect(prisma.memory.update).toHaveBeenCalledWith({
        where: { id: 'mem-001' },
        data: { status: 'READY', transcriptAvailable: true },
      });
    });
  });
});
