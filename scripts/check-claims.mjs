#!/usr/bin/env node
/**
 * check-claims.mjs — Enforce the Product claim standard in CONSTITUTION.md.
 *
 * The constitution lists terms that require explicit review before appearing in
 * customer-facing material, and principle 9 requires public claims to be
 * traceable to a control. Until now the only control was someone remembering.
 * This is that control.
 *
 * It scans user-facing surfaces for claim vocabulary and fails unless the usage
 * is either (a) part of a sentence that disclaims it, or (b) recorded in
 * docs/claims/allowlist.json with a scope, evidence, owner, and verification
 * date — the five things the constitution says a claim review must identify.
 *
 * Allowlist entries expire. An expired entry fails the build, so a claim cannot
 * be approved once and then quietly outlive its evidence.
 *
 * Usage:  node scripts/check-claims.mjs
 * Zero dependencies — Node.js built-ins only.
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, relative, resolve, dirname, extname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWLIST_PATH = join(ROOT, 'docs', 'claims', 'allowlist.json');

/** Surfaces a customer can read. */
const SCAN_TARGETS = ['apps/web/src', 'apps/mobile/src', 'README.md'];
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.md', '.html']);

/**
 * Claim vocabulary from the constitution's "Product claim standard".
 * Phrases, not bare words, wherever a bare word would fire on ordinary code.
 */
const CLAIM_PATTERNS = [
  { term: 'zero knowledge', re: /zero[-\s]knowledge/i },
  { term: 'end-to-end encrypted', re: /end[-\s]to[-\s]end\s+encrypt\w*/i },
  { term: 'end-to-end encrypted', re: /\be2e\s+encrypt\w*/i },
  { term: 'military-grade', re: /military[-\s]grade/i },
  { term: 'cannot read', re: /mathematically\s+cannot/i },
  { term: 'cannot read', re: /(?:can|could)\s+never\s+read/i },
  { term: 'cannot read', re: /cannot\s+read\s+(?:your|them|it|these)/i },
  { term: 'unrecoverable', re: /\bunrecoverable\b/i },
  { term: 'private', re: /privacy,?\s+guaranteed/i },
  { term: 'forever', re: /\bforever\b/i },
  { term: 'permanent', re: /\bpermanent(?:ly)?\b/i },
  // NOTE: `anonymous` is scoped to prose. `crossOrigin="anonymous"` is an HTML
  // attribute, not a product claim, and firing on it is how a check like this
  // earns enough noise to get switched off.
  { term: 'anonymous', re: /\banonymous\b/i, skipWhen: /crossorigin\s*=/i },
  { term: 'AI-generated in a person\u2019s voice', re: /in\s+(?:their|his|her|your)\s+own\s+voice/i },
];

/**
 * If the claim sits inside a sentence that denies or defers it, it is a
 * disclosure rather than a claim. Checked across the matched line and the one
 * before it, because prose wraps.
 */
const DISCLAIMER_RE =
  /\b(?:not|no longer|without|yet|planned|prototype|concept|requirement|required?|requires|gap|missing|unverified|in development|does not|do not|is not|are not|cannot claim|gated|gate)\b/i;

function fail(message) {
  console.error(`\n\u274c  ${message}\n`);
  process.exit(1);
}

function loadAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return [];
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'));
  } catch (err) {
    fail(`Could not parse ${relative(ROOT, ALLOWLIST_PATH)}: ${err.message}`);
  }
  const entries = Array.isArray(parsed.approved) ? parsed.approved : [];

  const today = new Date().toISOString().slice(0, 10);
  const problems = [];
  for (const [i, entry] of entries.entries()) {
    for (const field of ['term', 'files', 'scope', 'evidence', 'owner', 'verifiedOn', 'expiresOn']) {
      if (!entry[field] || (Array.isArray(entry[field]) && entry[field].length === 0)) {
        problems.push(`approved[${i}] is missing "${field}"`);
      }
    }
    if (entry.expiresOn && entry.expiresOn < today) {
      problems.push(
        `approved[${i}] ("${entry.term}") expired on ${entry.expiresOn}. ` +
          `Re-verify the claim and update verifiedOn/expiresOn, or remove the claim.`
      );
    }
  }
  if (problems.length > 0) {
    fail(`Claim allowlist is invalid:\n   - ${problems.join('\n   - ')}`);
  }
  return entries;
}

function isAllowed(entries, file, term, context) {
  return entries.some((entry) => {
    if (entry.term !== term) return false;
    if (!entry.files.includes(file)) return false;
    if (entry.onlyWhenLineMatches) {
      // Matched against the two-line context window, not the single line: markup
      // wraps, so a tagline can straddle lines ("Where Memories<br />Live Forever").
      return new RegExp(entry.onlyWhenLineMatches, 'i').test(context);
    }
    return true;
  });
}

function collectFiles(target) {
  const abs = join(ROOT, target);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [abs];

  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.next' || name.startsWith('.')) continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (SCAN_EXTENSIONS.has(extname(name))) found.push(full);
    }
  };
  walk(abs);
  return found;
}

const allowlist = loadAllowlist();
const findings = [];

for (const target of SCAN_TARGETS) {
  for (const absPath of collectFiles(target)) {
    const relPath = relative(ROOT, absPath).split('\\').join('/');
    const lines = readFileSync(absPath, 'utf8').split('\n');

    lines.forEach((line, idx) => {
      const context = `${lines[idx - 1] ?? ''} ${line}`;
      if (DISCLAIMER_RE.test(context)) return;

      for (const { term, re, skipWhen } of CLAIM_PATTERNS) {
        if (!re.test(line)) continue;
        if (skipWhen && skipWhen.test(line)) continue;
        if (isAllowed(allowlist, relPath, term, context)) continue;
        findings.push({ file: relPath, line: idx + 1, term, text: line.trim().slice(0, 120) });
      }
    });
  }
}

if (findings.length > 0) {
  console.error('\n\u274c  Unreviewed product claims found.\n');
  console.error('   CONSTITUTION.md requires review before these terms reach customer-facing');
  console.error('   material. Either reword, add a disclaiming sentence, or record a reviewed');
  console.error(`   exception in ${relative(ROOT, ALLOWLIST_PATH)}.\n`);
  for (const f of findings) {
    console.error(`   ${f.file}:${f.line}  [${f.term}]`);
    console.error(`      ${f.text}`);
  }
  console.error('');
  process.exit(1);
}

console.log('\u2705  Claim check passed — no unreviewed product claims.');
