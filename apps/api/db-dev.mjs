#!/usr/bin/env node
/**
 * db-dev.mjs — Apply committed SQLite migrations and generate the Prisma client
 * for local development.
 *
 * Uses `migrate deploy` (not `migrate dev`) so it never proposes a schema reset
 * against a database that holds your local memories.
 *
 * Usage:  node db-dev.mjs
 *         (from echovault/apps/api directory)
 */

import { spawnSync } from 'child_process';
import { loadDevEnv, API_DIR, DEV_SCHEMA_PATH } from './dev-env.mjs';

loadDevEnv();

function run(args) {
  const result = spawnSync('npx', args, {
    stdio: 'inherit',
    shell: true,
    env: process.env,
    cwd: API_DIR,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log('');
console.log('→ Applying SQLite migrations to prisma/dev.db...');
run(['prisma', 'migrate', 'deploy', '--schema', DEV_SCHEMA_PATH]);

console.log('→ Generating Prisma client from the SQLite schema...');
run(['prisma', 'generate', '--schema', DEV_SCHEMA_PATH]);

console.log('');
console.log('✅  Local database ready. Start the API with: npm run dev:local');
console.log('');
