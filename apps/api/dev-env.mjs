/**
 * dev-env.mjs — Shared local-dev environment bootstrap.
 *
 * Creates .env.local from .env.local.example on first run (generating a
 * VAULT_SIGNING_KEY), loads it into process.env, and pins DATABASE_URL to an
 * absolute path so Prisma resolves dev.db regardless of working directory.
 *
 * Used by dev-local.mjs (server) and db-dev.mjs (migrations).
 * Zero dependencies — Node.js built-ins only.
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { randomBytes } from 'crypto';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const API_DIR = __dirname;
export const DEV_DB_PATH = join(__dirname, 'prisma', 'dev.db');
export const DEV_SCHEMA_PATH = join('prisma', 'dev', 'schema.prisma');

export function loadDevEnv() {
  const envPath = resolve(__dirname, '.env.local');
  const examplePath = resolve(__dirname, '.env.local.example');

  if (!existsSync(envPath)) {
    if (!existsSync(examplePath)) {
      console.error('❌  Neither .env.local nor .env.local.example was found.');
      process.exit(1);
    }
    const generatedKey = randomBytes(64).toString('hex');
    const contents = readFileSync(examplePath, 'utf8').replace(
      /^VAULT_SIGNING_KEY=.*$/m,
      `VAULT_SIGNING_KEY=${generatedKey}`
    );
    writeFileSync(envPath, contents, { mode: 0o600 });
    console.log('');
    console.log('🔑  Created .env.local with a freshly generated VAULT_SIGNING_KEY.');
    console.log('    This file is gitignored. Keep it out of version control.');
  }

  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();
    if (key) process.env[key] = value;
  }

  // Absolute path — Prisma resolves file: URLs relative to the schema directory,
  // which differs between the CLI and the running server.
  process.env['DATABASE_URL'] = `file:${DEV_DB_PATH.replace(/\\/g, '/')}`;

  if (!process.env['VAULT_SIGNING_KEY']) {
    console.error('❌  VAULT_SIGNING_KEY is empty in .env.local. Generate one with:');
    console.error('    node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"');
    process.exit(1);
  }

  return process.env;
}
