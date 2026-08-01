// ESLint 9 flat config — API
//
// Shared rules and the rationale behind every threshold live in
// ../../eslint.config.base.mjs. Only API-specific scoping is below.

import {
  typescriptWorkspace,
  sharedRules,
  sizeRules,
  testOverrides,
  privacyLogRule,
} from '../../eslint.config.base.mjs';

export default [
  ...typescriptWorkspace({
    tsconfigRootDir: import.meta.dirname,
    project: './tsconfig.eslint.json',
  }),
  {
    rules: {
      ...sharedRules,
      ...sizeRules,
      ...privacyLogRule,
    },
  },
  {
    // Route modules and the application factory are declarative registries: one
    // `app.get(...)` block per endpoint, each carrying an inline JSON schema.
    // Their length tracks the number of endpoints, not logic density, and
    // splitting them across files to satisfy a line count would scatter the
    // routing table without making any single part easier to understand.
    //
    // Complexity is deliberately NOT relaxed here — branching inside a handler is
    // real logic and stays bound by the shared ceiling.
    files: ['src/app.ts', 'src/modules/**/*.routes.ts'],
    rules: {
      'max-lines-per-function': ['error', { max: 320, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // The memory service holds the whole lifecycle for the core domain object.
    // Kept in one file deliberately so the deletion ordering guarantees in
    // ADR-0004 can be read end to end.
    files: ['src/modules/memory/memory.service.ts'],
    rules: {
      'max-lines': ['error', { max: 600, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      ...testOverrides,
      // Jest mock inspection has no useful static type: these assertions are
      // about what a mock recorded, not about a typed contract. Tests only.
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'dev-media/**', '**/*.mjs', '**/*.cjs'],
  },
];
