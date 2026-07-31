#!/usr/bin/env node
/**
 * restore-docker.mjs — Remove all dev-mode files and restore Docker setup
 *
 * Run this when Docker is ready and you want to switch back to production config.
 * Deletes: .env.local, dev.db, dev.db-journal, dev-media/, schema.dev.prisma, dev-local.mjs
 *
 * Usage:  node restore-docker.mjs
 *         (from echovault/apps/api directory)
 */

import { rmSync, existsSync, unlinkSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const toDelete = [
  { path: resolve(__dirname, '.env.local'),                  label: '.env.local' },
  { path: resolve(__dirname, 'dev.db'),                      label: 'dev.db (SQLite database)' },
  { path: resolve(__dirname, 'dev.db-journal'),              label: 'dev.db-journal' },
  { path: resolve(__dirname, 'dev-media'),                   label: 'dev-media/ (local uploads)', dir: true },
  { path: resolve(__dirname, 'prisma', 'schema.dev.prisma'), label: 'prisma/schema.dev.prisma' },
];

console.log('');
console.log('🐳  Restoring Docker / production setup...');
console.log('');

let removed = 0;
for (const item of toDelete) {
  if (existsSync(item.path)) {
    if (item.dir) {
      rmSync(item.path, { recursive: true, force: true });
    } else {
      unlinkSync(item.path);
    }
    console.log(`   ✅  Removed: ${item.label}`);
    removed++;
  } else {
    console.log(`   ⏭   Not found (already clean): ${item.label}`);
  }
}

console.log('');
console.log(`✅  Done. ${removed} dev-mode file(s) removed.`);
console.log('');
console.log('Next steps:');
console.log('  1. Make sure Docker Desktop is running');
console.log('  2. cd echovault && docker compose up -d');
console.log('  3. cd apps/api && npx prisma migrate dev --name init');
console.log('  4. Copy .env.example to .env and fill in VAULT_SIGNING_KEY');
console.log('  5. npm run dev');
console.log('');
