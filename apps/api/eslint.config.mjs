// eslint.config.mjs — ESLint v9 Flat Config
import tseslint from 'typescript-eslint';
import js from '@eslint/js';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  {
    languageOptions: {
      parserOptions: {
        project: './tsconfig.eslint.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // ── TypeScript strict rules ───────────────────────────
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/no-misused-promises': 'error',

      // ── Privacy: Forbidden log fields (BUILD GATE) ────────
      // Fails the build if ANY logger call includes PII/content fields.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name='logger'] Property[key.name=/^(content|transcript|audioUrl|photoUrl|videoUrl|voiceModel|password|token|accessToken|refreshToken|recoveryKey|firstName|lastName|email|phone|birthDate)$/]",
          message:
            'PRIVACY VIOLATION: This field must never be logged. See EchoVault Engineering Standards.',
        },
      ],

      // ── Code quality ──────────────────────────────────────
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 8],

      // ── Security ──────────────────────────────────────────
      'no-eval': 'error',
      'no-new-func': 'error',

      // ── No console — use structured logger ────────────────
      'no-console': 'error',
    },
  },
  {
    // Tests get relaxed limits
    files: ['tests/**/*.ts'],
    rules: {
      'max-lines-per-function': ['error', { max: 100 }],
      'max-lines': ['error', { max: 500 }],
      complexity: ['error', 20],
    },
  },
  {
    // Build/tooling scripts are plain Node, not part of the typed app surface.
    ignores: ['dist/**', 'node_modules/**', '**/*.cjs', '**/*.mjs'],
  }
);
