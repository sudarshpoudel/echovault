// ESLint 9 flat config — crypto-core
//
// This package had a `lint` script but no config, so `eslint src tests` failed to
// resolve one and the gate never ran. Cryptographic code is the last place a
// silent lint gap belongs.

import { typescriptWorkspace, testOverrides } from '../../eslint.config.base.mjs';

export default [
  ...typescriptWorkspace({
    tsconfigRootDir: import.meta.dirname,
    project: './tsconfig.eslint.json',
  }),
  {
    files: ['tests/**/*.ts'],
    rules: testOverrides,
  },
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
];
