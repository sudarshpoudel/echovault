/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@echovault/crypto-core$': '<rootDir>/../../packages/crypto-core/src/index.ts',
    '^@echovault/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          isolatedModules: true,
        },
      },
    ],
  },
  // globalSetup runs in a plain CJS Node context — use the .cjs shim.
  // setupFiles (ESM) was broken because import.meta.url is not available
  // in Jest's setupFiles runner before module transform runs.
  globalSetup: '<rootDir>/tests/setup-global.cjs',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/server.ts',
    '!src/db/prisma.ts',
  ],
  coverageThreshold: {
    // Ratchet: raise this as more unit tests are added per module.
    // Privacy regression tests alone cover ~23% — raise to 80% once
    // vault/media/narration/family service tests are written.
    // Note: app.ts dev-mode routes are not covered by tests (intentional).
    global: { lines: 20 },
  },
};
