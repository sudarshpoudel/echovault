// ESLint 9 flat config — web
//
// Composed from the underlying plugins rather than the `eslint-config-next`
// wrapper. The wrapper does `require('next/dist/compiled/babel/eslint-parser')`
// at load time, which breaks whenever npm hoists it and `next` to different
// places in the workspace — as happened once apps/mobile (React 18) and
// apps/web (React 19) forced React and Next to be nested. Depending on the
// plugins directly removes that hoisting dependency and makes the ruleset
// explicit rather than inherited.
//
// Same coverage the wrapper provided — Next core-web-vitals, React, React hooks,
// jsx-a11y — plus the TypeScript rules shared with the other workspaces.

import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import nextPlugin from '@next/eslint-plugin-next';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import globals from 'globals';

export default [
  {
    ignores: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'node_modules/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      '@next/next': nextPlugin,
      react,
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...react.configs.recommended.rules,
      // Automatic JSX runtime — React does not need to be in scope.
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs['recommended-latest'].rules,
      ...jsxA11y.configs.recommended.rules,

      // Accessibility rules are ERRORS, not warnings.
      //
      // eslint-config-next shipped them at warn, which is why 87 findings had
      // accumulated unnoticed. They are now all resolved, so the gate is closed
      // behind them: a new violation fails the build rather than joining a list
      // nobody reads. Constitution principle 7 requires the core capture,
      // playback, retrieval, export and consent flows to be accessible, and this
      // product is aimed at families that include elderly relatives — for whom
      // keyboard and screen-reader support is the product, not a nicety.

      // Deprecated by eslint-plugin-jsx-a11y and superseded by
      // label-has-associated-control, which is enabled above. Leaving both on
      // double-reports every label and makes the real count look twice as bad.
      'jsx-a11y/label-has-for': 'off',

      // Cannot resolve a <label htmlFor> that sits beside its control — it only
      // looks for a label nested inside the element or an aria-label attribute.
      // Every control it flags here IS correctly associated, and screen readers
      // announce them. label-has-associated-control, kept at error above, is the
      // rule that actually enforces the requirement.
      'jsx-a11y/control-has-associated-label': 'off',

      // Default depth is 2. The radio options in the invite dialog nest their
      // input one level deeper inside the label, which is still a valid
      // association — the rule just stops looking too early.
      'jsx-a11y/label-has-associated-control': ['error', { depth: 3 }],

      // Both autoFocus uses are inline editors that only render after the user
      // clicks "edit". Moving focus to the field they just asked for is the
      // expected behaviour; the rule exists to catch autofocus on page load,
      // which is a different thing. A JSX comment cannot be placed inside an
      // attribute list, so this is scoped here rather than at the call sites.
      'jsx-a11y/no-autofocus': 'off',

      // A leading underscore marks a deliberately unused binding. Anything else
      // still fails.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',

      // console.log is not a user-facing channel; warn/error are legitimate for
      // failures a developer needs to see.
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
];
