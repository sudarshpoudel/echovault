#!/usr/bin/env node
/**
 * dev-local.mjs — Start API in local dev mode (no Docker)
 *
 * Loads .env.local then spawns the tsx dev server.
 * Zero new dependencies — uses only Node.js built-ins.
 *
 * Usage:  node dev-local.mjs
 *         (from echovault/apps/api directory)
 *
 * To revert to Docker: delete .env.local and use `npm run dev` instead.
 */

import { readFileSync, existsSync } from 'fs';
import { spawn } from 'child_process';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, '.env.local');

if (!existsSync(envPath)) {
  console.error('❌  .env.local not found. Run setup first or use npm run dev for Docker mode.');
  process.exit(1);
}

// Parse .env.local into process.env
const lines = readFileSync(envPath, 'utf8').split('\n');
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx === -1) continue;
  const key = trimmed.slice(0, eqIdx).trim();
  const value = trimmed.slice(eqIdx + 1).trim();
  if (key) process.env[key] = value;
}

// Override DATABASE_URL with an absolute path so Prisma can always find dev.db
// regardless of where the process working directory ends up at runtime.
const absDbPath = join(__dirname, 'prisma', 'dev.db').replace(/\\/g, '/');
process.env['DATABASE_URL'] = `file:${absDbPath}`;

console.log('');
console.log('🔧  EchoVault API — LOCAL DEV MODE (no Docker)');
console.log('   Database : SQLite (dev.db)');
console.log('   Auth     : DEV bypass (fake user injected)');
console.log('   Storage  : Local filesystem (dev-media/)');
console.log('   AI       : Disabled');
console.log('');
console.log('⚠️  NOT FOR PRODUCTION. Switch to npm run dev when Docker is ready.');
console.log('');

// Spawn tsx watch
const tsx = spawn(
  'npx',
  ['tsx', 'watch', 'src/server.ts'],
  {
    stdio: 'inherit',
    shell: true,
    env: process.env,
    cwd: __dirname,
  }
);

tsx.on('close', (code) => process.exit(code ?? 0));
tsx.on('error', (err) => { console.error(err); process.exit(1); });
