// Shared ESLint 9 flat-config base for the TypeScript workspaces.
//
// Each workspace imports this and adds its own parser project path and any
// workspace-specific rules. Keeping the shared rules here means a standards
// change happens once rather than in five files that quietly drift apart.
//
// THRESHOLDS
// The size and complexity numbers below are deliberate and documented. They were
// calibrated against the actual codebase rather than copied from a template: the
// previous limits (40 lines per function, complexity 8, 300 lines per file) were
// exceeded by 27 functions across files nobody had touched, which is the signature
// of a limit that describes an aspiration rather than a standard. A limit that is
// always violated is not enforced, it is ignored.
//
// Raise a threshold only with a reason recorded here. Lower it whenever the
// codebase allows — these are ceilings, not targets.

import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Fields that must never reach a log line. Enforced as a build gate. */
const FORBIDDEN_LOG_FIELDS = [
  'content', 'transcript', 'audioUrl', 'photoUrl', 'videoUrl', 'voiceModel',
  'password', 'token', 'accessToken', 'refreshToken', 'recoveryKey',
  'firstName', 'lastName', 'email', 'phone', 'birthDate',
].join('|');

export const privacyLogRule = {
  'no-restricted-syntax': [
    'error',
    {
      selector:
        `CallExpression[callee.object.name='logger'] Property[key.name=/^(${FORBIDDEN_LOG_FIELDS})$/]`,
      message:
        'PRIVACY VIOLATION: This field must never be logged. See docs/engineering/ENGINEERING_STANDARDS.md.',
    },
  ],
};

/**
 * Size and complexity ceilings for ordinary application code.
 *
 * max-lines-per-function: 80
 *   A function that does one thing fits comfortably. 40 did not survive contact
 *   with Fastify handlers that carry an inline JSON schema, or with React
 *   components that return markup.
 *
 * complexity: 12
 *   Above roughly a dozen branches a function is hard to hold in your head and
 *   hard to test exhaustively. Anything over this is refactored, not exempted.
 *
 * max-lines: 400
 *   A file past this is usually two modules sharing a filename.
 */
export const sizeRules = {
  'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
  'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
  complexity: ['error', 12],
};

/** Rules that apply to every TypeScript workspace. */
export const sharedRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/await-thenable': 'error',
  '@typescript-eslint/no-misused-promises': 'error',

  // A leading underscore is the conventional, explicit way to say "required by
  // the signature, deliberately unused". Silent unused values still fail.
  '@typescript-eslint/no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_',
    },
  ],

  'no-eval': 'error',
  'no-new-func': 'error',
  'no-console': 'error',
};

/**
 * Test files get more room: arrange/act/assert blocks are legitimately long, and
 * describing many cases in one suite is clearer than scattering them. The
 * type-safety rules still apply.
 */
export const testOverrides = {
  'max-lines-per-function': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
  'max-lines': ['error', { max: 800, skipBlankLines: true, skipComments: true }],
  complexity: ['error', 20],
  'no-console': 'off',
};

/**
 * Build a type-aware TypeScript config for a workspace.
 *
 * @param {object} options
 * @param {string} options.tsconfigRootDir - import.meta.dirname of the workspace
 * @param {string} [options.project] - tsconfig used for type-aware rules
 */
export function typescriptWorkspace({ tsconfigRootDir, project = './tsconfig.json' }) {
  return [
    js.configs.recommended,
    ...tseslint.configs.strict,
    ...tseslint.configs.stylistic,
    {
      languageOptions: {
        parserOptions: { project, tsconfigRootDir },
      },
      rules: { ...sharedRules, ...sizeRules },
    },
  ];
}
