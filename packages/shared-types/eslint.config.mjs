// ESLint 9 flat config — shared-types
//
// Declaration-only package: no runtime code, but the contracts here are consumed
// by every other workspace, so they get the same type-safety rules.

import { typescriptWorkspace } from '../../eslint.config.base.mjs';

export default [
  ...typescriptWorkspace({ tsconfigRootDir: import.meta.dirname }),
  { ignores: ['dist/**', 'node_modules/**'] },
];
