#!/usr/bin/env node
/**
 * dev-local.mjs — Start the API in local dev mode (no Docker)
 *
 * On first run this creates .env.local (see dev-env.mjs), so a clean clone can
 * start with a single command.
 *
 * Usage:  node dev-local.mjs
 *         (from echovault/apps/api directory)
 *
 * To revert to Docker: delete .env.local and use `npm run dev` instead.
 */

import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { loadDevEnv, API_DIR, DEV_DB_PATH } from './dev-env.mjs';

loadDevEnv();

if (!existsSync(DEV_DB_PATH)) {
  console.error('❌  prisma/dev.db not found. Create it first:');
  console.error('    npm run db:dev:setup');
  process.exit(1);
}

console.log('');
console.log('🔧  EchoVault API — LOCAL DEV MODE (no Docker)');
console.log('   Database : SQLite (prisma/dev.db)');
console.log('   Auth     : DEV bypass (fixed development identity)');
console.log('   Storage  : Local filesystem (dev-media/), signed-URL gated');
console.log('   AI       : Disabled');
console.log('');
console.log('⚠️  NOT FOR PRODUCTION. Switch to npm run dev when Docker is ready.');
console.log('');

const tsx = spawn('npx', ['tsx', 'watch', 'src/server.ts'], {
  stdio: 'inherit',
  shell: true,
  env: process.env,
  cwd: API_DIR,
});

tsx.on('close', (code) => process.exit(code ?? 0));
tsx.on('error', (err) => { console.error(err); process.exit(1); });
