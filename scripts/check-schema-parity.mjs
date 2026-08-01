#!/usr/bin/env node
/**
 * check-schema-parity.mjs — Keep the SQLite dev schema honest against PostgreSQL.
 *
 * Local development runs SQLite; production targets PostgreSQL. Two schemas mean
 * two things that can drift, and drift in this direction is nasty: it passes
 * locally and fails in production.
 *
 * This already happened. `memory.service.ts` declared a `MemoryStatus` union
 * containing 'ARCHIVED', which the PostgreSQL enum does not have. SQLite stores
 * enums as plain TEXT and would have accepted the write; PostgreSQL would have
 * rejected it. The SQLite baseline was also missing three indexes the PostgreSQL
 * schema declares.
 *
 * Checks:
 *   1. Model and field parity between the two schemas, after normalizing the
 *      differences SQLite legitimately requires (enum -> String, Decimal -> Float).
 *   2. Block attribute parity (@@index, @@unique, @@map, @@id).
 *   3. Every PostgreSQL enum's values are documented in the SQLite schema, since
 *      SQLite cannot enforce them.
 *   4. Any TypeScript string-literal union named after a Prisma enum matches that
 *      enum's values.
 *
 * Usage:  node scripts/check-schema-parity.mjs
 * Zero dependencies — Node.js built-ins only.
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, resolve, dirname, relative, extname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PG_SCHEMA = join(ROOT, 'apps/api/prisma/schema.prisma');
const SQLITE_SCHEMA = join(ROOT, 'apps/api/prisma/dev/schema.prisma');
const TS_SOURCE_DIR = join(ROOT, 'apps/api/src');

const problems = [];

// ─────────────────────────────────────────────────────────────
// Parsing
// ─────────────────────────────────────────────────────────────

function parseSchema(path) {
  const models = new Map(); // name -> { fields: string[], attrs: string[] }
  const enums = new Map(); // name -> string[]
  const comments = [];

  let block = null;

  for (const raw of readFileSync(path, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('//')) {
      comments.push(line);
      continue;
    }

    const open = /^(model|enum|generator|datasource)\s+(\w+)\s*\{$/.exec(line);
    if (open) {
      const [, kind, name] = open;
      // generator/datasource blocks are expected to differ (provider) — skip them
      block = kind === 'model' || kind === 'enum' ? { kind, name } : null;
      if (block?.kind === 'model') models.set(name, { fields: [], attrs: [] });
      if (block?.kind === 'enum') enums.set(name, []);
      continue;
    }

    if (line === '}') {
      block = null;
      continue;
    }

    if (!block) continue;

    const body = line.replace(/\/\/.*$/, '').trim();
    if (!body) continue;

    if (block.kind === 'enum') {
      enums.get(block.name).push(body);
    } else if (body.startsWith('@@')) {
      models.get(block.name).attrs.push(body);
    } else {
      models.get(block.name).fields.push(body);
    }
  }

  return { models, enums, comments };
}

/**
 * Reduce a field line to a form comparable across engines.
 * Enum types become String and Decimal becomes Float, because those are the two
 * substitutions SQLite actually requires. Everything else must match.
 */
function normalizeField(line, enumNames) {
  let s = line
    .replace(/@db\.\w+(\([^)]*\))?/g, '')
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const parts = s.split(' ');
  const name = parts[0];
  const type = parts[1] ?? '';
  const rest = parts.slice(2).join(' ');

  const base = type.replace(/[?[\]]/g, '');
  const suffix = type.slice(base.length);
  let mapped = base;
  if (enumNames.has(base)) mapped = 'String';
  if (base === 'Decimal') mapped = 'Float';

  return `${name} ${mapped}${suffix} ${rest}`.replace(/\s+/g, ' ').trim();
}

function normalizeAttr(line) {
  return line.replace(/"/g, '').replace(/\s+/g, ' ').trim();
}

// ─────────────────────────────────────────────────────────────
// 1 + 2. Model, field, and attribute parity
// ─────────────────────────────────────────────────────────────

if (!existsSync(PG_SCHEMA) || !existsSync(SQLITE_SCHEMA)) {
  console.error(`\n❌  Expected both schemas to exist:\n   ${PG_SCHEMA}\n   ${SQLITE_SCHEMA}\n`);
  process.exit(1);
}

const pg = parseSchema(PG_SCHEMA);
const sqlite = parseSchema(SQLITE_SCHEMA);
const enumNames = new Set(pg.enums.keys());

for (const name of pg.models.keys()) {
  if (!sqlite.models.has(name)) problems.push(`Model "${name}" exists in PostgreSQL schema but not in SQLite schema`);
}
for (const name of sqlite.models.keys()) {
  if (!pg.models.has(name)) problems.push(`Model "${name}" exists in SQLite schema but not in PostgreSQL schema`);
}

for (const [name, pgModel] of pg.models) {
  const sqliteModel = sqlite.models.get(name);
  if (!sqliteModel) continue;

  const pgFields = new Set(pgModel.fields.map((f) => normalizeField(f, enumNames)));
  const sqliteFields = new Set(sqliteModel.fields.map((f) => normalizeField(f, enumNames)));

  for (const f of pgFields) {
    if (!sqliteFields.has(f)) problems.push(`${name}: PostgreSQL has field "${f}" — SQLite does not`);
  }
  for (const f of sqliteFields) {
    if (!pgFields.has(f)) problems.push(`${name}: SQLite has field "${f}" — PostgreSQL does not`);
  }

  const pgAttrs = new Set(pgModel.attrs.map(normalizeAttr));
  const sqliteAttrs = new Set(sqliteModel.attrs.map(normalizeAttr));

  for (const a of pgAttrs) {
    if (!sqliteAttrs.has(a)) problems.push(`${name}: PostgreSQL declares "${a}" — SQLite does not`);
  }
  for (const a of sqliteAttrs) {
    if (!pgAttrs.has(a)) problems.push(`${name}: SQLite declares "${a}" — PostgreSQL does not`);
  }
}

// ─────────────────────────────────────────────────────────────
// 3. Enum values must be documented in the SQLite schema
// ─────────────────────────────────────────────────────────────

for (const [name, values] of pg.enums) {
  const comment = sqlite.comments.find((c) => c.includes(`${name} enum`));
  if (!comment) {
    problems.push(
      `Enum "${name}" is not documented in the SQLite schema. SQLite cannot enforce it, ` +
        `so add a comment: "// ${name} enum — SQLite stores as String: ${values.join(' | ')}"`
    );
    continue;
  }
  const documented = comment
    .slice(comment.lastIndexOf(':') + 1)
    .split('|')
    .map((v) => v.trim())
    .filter(Boolean);

  const missing = values.filter((v) => !documented.includes(v));
  const extra = documented.filter((v) => !values.includes(v));
  if (missing.length || extra.length) {
    problems.push(
      `Enum "${name}" documentation in the SQLite schema does not match. ` +
        `Missing: [${missing.join(', ')}]. Unexpected: [${extra.join(', ')}].`
    );
  }
}

// ─────────────────────────────────────────────────────────────
// 4. TypeScript unions named after a Prisma enum must match it
// ─────────────────────────────────────────────────────────────

function collectTsFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...collectTsFiles(full));
    else if (extname(name) === '.ts') out.push(full);
  }
  return out;
}

for (const file of collectTsFiles(TS_SOURCE_DIR)) {
  const source = readFileSync(file, 'utf8');
  for (const [name, values] of pg.enums) {
    // Matches: type MemoryStatus = 'A' | 'B';  (single line or wrapped)
    const declaration = new RegExp(`type\\s+${name}\\s*=\\s*([^;]+);`).exec(source);
    if (!declaration) continue;

    const literals = [...declaration[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    if (literals.length === 0) continue;

    const missing = values.filter((v) => !literals.includes(v));
    const extra = literals.filter((v) => !values.includes(v));
    if (missing.length || extra.length) {
      problems.push(
        `${relative(ROOT, file)}: type ${name} does not match the Prisma enum. ` +
          `Missing: [${missing.join(', ')}]. Unexpected: [${extra.join(', ')}]. ` +
          `SQLite accepts any string, so a mismatch here fails only on PostgreSQL.`
      );
    }
  }
}

// ─────────────────────────────────────────────────────────────

if (problems.length > 0) {
  console.error('\n❌  Schema parity check failed.\n');
  console.error('   The SQLite development schema must mirror the PostgreSQL target,');
  console.error('   apart from enum->String and Decimal->Float.\n');
  for (const p of problems) console.error(`   - ${p}`);
  console.error('');
  process.exit(1);
}

console.log('✅  Schema parity check passed — SQLite mirrors the PostgreSQL target.');
