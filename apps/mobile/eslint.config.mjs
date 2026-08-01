// ESLint 9 flat config — mobile (Expo / React Native)
//
// This app had a `lint` script but no config, and the script still used the
// `--ext` flag that ESLint 9 removed, so linting failed to run at all.
//
// React Native components legitimately carry large StyleSheet objects and return
// deep markup, so the size ceilings here are looser than the shared base. The
// type-safety and hook-correctness rules are not relaxed.

import { typescriptWorkspace, sharedRules } from '../../eslint.config.base.mjs';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  ...typescriptWorkspace({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...sharedRules,
      ...reactHooks.configs.recommended.rules,

      // A screen component is a StyleSheet plus a render tree; splitting one to
      // satisfy a line count makes it harder to read, not easier.
      'max-lines-per-function': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 12],
    },
  },
  { ignores: ['node_modules/**', '.expo/**', 'android/**', 'ios/**', 'babel.config.js'] },
];
