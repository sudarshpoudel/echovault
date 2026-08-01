#!/usr/bin/env node
/**
 * restore-docker.mjs — Remove local dev-mode state and restore the Docker setup.
 *
 * Deletes only machine-local artifacts: .env.local, the SQLite database, and
 * locally uploaded media.
 *
 * It does NOT delete prisma/dev/ — that schema and its migrations are tracked in
 * git so a clean clone can create a local database.
 *
 * Usage:  node restore-docker.mjs
 *         (from echovault/apps/api directory)
 */

import { rmSync, existsSync, unlinkSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const toDelete = [
  { path: resolve(__dirname, '.env.local'), label: '.env.local' },
  { path: resolve(__dirname, 'prisma', 'dev.db'), label: 'prisma/dev.db (SQLite database)' },
  { path: resolve(__dirname, 'prisma', 'dev.db-journal'), label: 'prisma/dev.db-journal' },
  { path: resolve(__dirname, 'prisma', 'dev.db-wal'), label: 'prisma/dev.db-wal' },
  { path: resolve(__dirname, 'prisma', 'dev.db-shm'), label: 'prisma/dev.db-shm' },
  { path: resolve(__dirname, 'dev-media'), label: 'dev-media/ (local uploads)', dir: true },
];

console.log('');
console.log('🐳  Restoring Docker / production setup...');
console.log('');
console.log('⚠️  This permanently deletes your local memories and uploaded media.');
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
console.log('  3. Copy .env.example to .env and set VAULT_SIGNING_KEY');
console.log('  4. cd apps/api && npx prisma migrate dev --name init   # generates the PostgreSQL baseline');
console.log('  5. npm run dev');
console.log('');
