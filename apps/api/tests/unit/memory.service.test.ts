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
const mockPrismaMemoryFindUnique = jest.fn();
const mockPrismaMemoryDelete = jest.fn();
const mockPrismaVaultFindUnique = jest.fn();
const mockPrismaVaultUpdate = jest.fn();
const mockMediaDeleteMany = jest.fn();
const mockNarrationDeleteMany = jest.fn();
const mockAssertVaultAccess = jest.fn();
const mockDeleteObject = jest.fn();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const txClient: any = {
  mediaItem: { deleteMany: mockMediaDeleteMany },
  narration: { deleteMany: mockNarrationDeleteMany },
  memory: { delete: mockPrismaMemoryDelete },
  vault: { findUnique: mockPrismaVaultFindUnique, update: mockPrismaVaultUpdate },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTransaction = jest.fn(async (arg: any) =>
  typeof arg === 'function' ? arg(txClient) : Promise.all(arg)
);

jest.unstable_mockModule('../../src/db/prisma.js', () => ({
  prisma: {
    memory: {
      create: mockPrismaMemoryCreate,
      findUnique: mockPrismaMemoryFindUnique,
      update: mockPrismaMemoryUpdate,
      delete: mockPrismaMemoryDelete,
      findMany: jest.fn(),
      count: jest.fn(),
    },
    vault: { findUnique: mockPrismaVaultFindUnique, update: mockPrismaVaultUpdate },
    vaultMember: { findUnique: jest.fn() },
    mediaItem: { deleteMany: mockMediaDeleteMany },
    narration: { deleteMany: mockNarrationDeleteMany },
    $transaction: mockTransaction,
  },
}));

jest.unstable_mockModule('../../src/modules/media/storage.service.js', () => ({
  deleteObject: mockDeleteObject,
  generateDownloadSignedUrl: jest.fn(async (key: string) => `https://signed.invalid/${key}`),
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

const { createMemory, markMemoryReady, deleteMemory } = await import(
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

    it('stores readable location alongside keyed indexes', async () => {
      // CHANGED DELIBERATELY. This test previously asserted that city/country were
      // never stored. That was not a privacy control — the location was accepted
      // from the user, turned into a keyed index, and then thrown away, so every
      // location anyone entered was silently lost and never displayed anywhere.
      //
      // The readable value is now persisted so the product can show it back. It is
      // sensitive plaintext, covered by ADR-0003 like every other readable field,
      // not by pretending the column does not exist.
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
      // The keyed index must still not be the source value.
      expect(data.cityBlindIndex).not.toBe('kathmandu');
      expect(data.countryBlindIndex).not.toBe('np');
      expect(data.city).toBe('Kathmandu');
      expect(data.country).toBe('Nepal');
      expect(data.countryCode).toBe('NP');
    });

    it('TRIPWIRE (ADR-0003): the server does not encrypt — the title is stored verbatim', async () => {
      // ADR-0003 gate 4 requires automated evidence about plaintext before any
      // zero-knowledge or end-to-end claim can be made. Until that gate is met the
      // honest thing to assert is the current truth: `encryptedTitle` is whatever
      // the client sent, and nothing in this service transforms it.
      //
      // WHEN CLIENT ENCRYPTION LANDS, THIS TEST MUST FAIL. Invert it to assert the
      // stored value is NOT the readable title, then update ADR-0003, the claim
      // allowlist, and docs/status/IMPLEMENTATION_STATUS.md in the same change.
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: false });
      mockPrismaMemoryCreate.mockResolvedValue({ id: 'mem-004' });

      const readableTitle = "Dad's first job in Kathmandu";
      await createMemory({
        vaultId: 'vault-001',
        createdByUserId: 'user-001',
        encryptedTitle: readableTitle,
        memorizedAt: '1987-06-15T00:00:00.000Z',
      });

      const createCall = mockPrismaMemoryCreate.mock.calls[0] as any[];
      expect(createCall[0].data.encryptedTitle).toBe(readableTitle);
    });
  });

  describe('deleteMemory', () => {
    const memoryWithMedia = {
      vaultId: 'vault-001',
      status: 'READY',
      mediaItems: [
        { storageKey: 'vaults/v1/memories/m1/media/a.webm', fileSizeBytes: BigInt(1000) },
        { storageKey: 'vaults/v1/memories/m1/media/b.jpg', fileSizeBytes: BigInt(500) },
      ],
      narrations: [{ storageKey: 'vaults/v1/memories/m1/narrations/ne-NP.mp3' }],
    };

    it('deletes every stored object before removing the database rows', async () => {
      mockPrismaMemoryFindUnique.mockResolvedValue(memoryWithMedia);
      mockPrismaVaultFindUnique.mockResolvedValue({
        isInBereavementMode: false,
        storageUsedBytes: BigInt(5000),
      });
      mockDeleteObject.mockResolvedValue(undefined);

      await deleteMemory('mem-001', 'user-001');

      expect(mockDeleteObject).toHaveBeenCalledTimes(3);
      expect(mockDeleteObject).toHaveBeenCalledWith('vaults/v1/memories/m1/media/a.webm');
      expect(mockDeleteObject).toHaveBeenCalledWith('vaults/v1/memories/m1/media/b.jpg');
      expect(mockDeleteObject).toHaveBeenCalledWith('vaults/v1/memories/m1/narrations/ne-NP.mp3');
      expect(mockPrismaMemoryDelete).toHaveBeenCalled();
    });

    it('reclaims the vault storage quota', async () => {
      mockPrismaMemoryFindUnique.mockResolvedValue(memoryWithMedia);
      mockPrismaVaultFindUnique.mockResolvedValue({
        isInBereavementMode: false,
        storageUsedBytes: BigInt(5000),
      });
      mockDeleteObject.mockResolvedValue(undefined);

      await deleteMemory('mem-001', 'user-001');

      const updateCall = mockPrismaVaultUpdate.mock.calls[0] as any[];
      expect(updateCall[0].data.storageUsedBytes).toBe(BigInt(3500));
    });

    it('clamps the storage counter at zero rather than going negative', async () => {
      mockPrismaMemoryFindUnique.mockResolvedValue(memoryWithMedia);
      mockPrismaVaultFindUnique.mockResolvedValue({
        isInBereavementMode: false,
        storageUsedBytes: BigInt(100),
      });
      mockDeleteObject.mockResolvedValue(undefined);

      await deleteMemory('mem-001', 'user-001');

      const updateCall = mockPrismaVaultUpdate.mock.calls[0] as any[];
      expect(updateCall[0].data.storageUsedBytes).toBe(BigInt(0));
    });

    it('keeps the memory when a stored object cannot be deleted', async () => {
      // Reporting "deleted" while readable media survives in storage is the exact
      // failure this ordering exists to prevent.
      mockPrismaMemoryFindUnique.mockResolvedValue(memoryWithMedia);
      mockPrismaVaultFindUnique.mockResolvedValue({
        isInBereavementMode: false,
        storageUsedBytes: BigInt(5000),
      });
      mockDeleteObject.mockRejectedValue(new Error('storage unavailable'));

      await expect(deleteMemory('mem-001', 'user-001')).rejects.toThrow();
      expect(mockPrismaMemoryDelete).not.toHaveBeenCalled();
    });

    it('refuses to delete while the vault is in bereavement mode', async () => {
      mockPrismaMemoryFindUnique.mockResolvedValue(memoryWithMedia);
      mockPrismaVaultFindUnique.mockResolvedValue({ isInBereavementMode: true });

      await expect(deleteMemory('mem-001', 'user-001')).rejects.toThrow(/bereavement/i);
      expect(mockDeleteObject).not.toHaveBeenCalled();
      expect(mockPrismaMemoryDelete).not.toHaveBeenCalled();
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
