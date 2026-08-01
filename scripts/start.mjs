#!/usr/bin/env node
/**
 * start.mjs — Start EchoVault locally with one command.
 *
 * Checks prerequisites, installs dependencies and creates the local SQLite
 * database if they are missing, then runs the API and the web app together and
 * shuts both down cleanly on Ctrl-C.
 *
 * Usage:
 *   make start          (or: node scripts/start.mjs)
 *   node scripts/start.mjs --setup-only
 *
 * Zero dependencies — Node.js built-ins only.
 */

import { spawn, spawnSync } from 'child_process';
import { createServer } from 'net';
import { existsSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API_DIR = join(ROOT, 'apps', 'api');
const WEB_DIR = join(ROOT, 'apps', 'web');
const MIN_NODE_MAJOR = 20;

const setupOnly = process.argv.includes('--setup-only');

// ── Colours, disabled when not a TTY or when NO_COLOR is set ──
const useColour = process.stdout.isTTY && !process.env['NO_COLOR'];
const c = (code, text) => (useColour ? `\u001b[${code}m${text}\u001b[0m` : text);
const dim = (t) => c('2', t);
const bold = (t) => c('1', t);

function die(message, hint) {
  console.error(`\n${c('31', '✖')} ${message}`);
  if (hint) console.error(`\n${hint}`);
  console.error('');
  process.exit(1);
}

// ─────────────────────────────────────────────────────────────
// 1. Prerequisites
// ─────────────────────────────────────────────────────────────

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (Number.isNaN(nodeMajor) || nodeMajor < MIN_NODE_MAJOR) {
  die(
    `Node.js ${MIN_NODE_MAJOR} or newer is required (found ${process.versions.node}).`,
    '  Install an LTS release from https://nodejs.org and run this again.'
  );
}

// ─────────────────────────────────────────────────────────────
// 2. Dependencies and local database
// ─────────────────────────────────────────────────────────────

function run(label, command, args, cwd) {
  console.log(dim(`→ ${label}`));
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env: process.env });
  if (result.status !== 0) die(`${label} failed.`);
}

// A bare node_modules/ directory is not proof of a completed install — a failed or
// interrupted `npm install` leaves one behind, and the first symptom is a cryptic
// "sh: tsx: command not found" from a completely unrelated command. npm writes
// .package-lock.json only when an install finishes, so that is what we check.
const installMarker = join(ROOT, 'node_modules', '.package-lock.json');
if (!existsSync(installMarker)) {
  run('Installing dependencies (first run — this takes a few minutes)', 'npm', ['install'], ROOT);
  if (!existsSync(installMarker)) {
    die(
      'Dependencies still look incomplete after npm install.',
      '  Try:  rm -rf node_modules && npm install'
    );
  }
}

const dbPath = join(API_DIR, 'prisma', 'dev.db');
const prismaClientPath = join(ROOT, 'node_modules', '.prisma', 'client');
if (!existsSync(dbPath) || !existsSync(prismaClientPath)) {
  run('Preparing the local SQLite database', 'node', ['db-dev.mjs'], API_DIR);
} else {
  console.log(dim('→ Local database present. Run `make dev-db` after a schema change.'));
}

if (setupOnly) {
  console.log(`\n${c('32', '✔')} Setup complete. Start the servers with ${bold('make start')}.\n`);
  process.exit(0);
}

// ─────────────────────────────────────────────────────────────
// 3. Ports must be free
//
// Without this the API loses the port race, prints EADDRINUSE among a wall of
// startup logs, and dies — while the banner above still says it is listening on
// :3000. The web app then talks to whatever old process holds the port, which
// can be pointed at a different database entirely. Every symptom that produces
// ("unexpected error", stale data, deletes that do nothing) sends you hunting in
// the wrong place. Fail loudly here instead.
// ─────────────────────────────────────────────────────────────

function portInUse(port) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', (err) => resolve(err.code === 'EADDRINUSE'));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(port, '127.0.0.1');
  });
}

const busy = [];
for (const port of [3000, 3001]) {
  if (await portInUse(port)) busy.push(port);
}

if (busy.length > 0) {
  const ports = busy.join(' and ');
  const first = busy[0];
  const hint = [
    `  Find it:   lsof -i :${first} -sTCP:LISTEN -n -P`,
    `  Stop it:   kill $(lsof -ti :${first} -sTCP:LISTEN)`,
    '',
    '  Keep the -sTCP:LISTEN filter. Without it lsof also matches browser',
    '  connections to that port, and killing those kills your browser.',
  ].join('\n');
  die(`Port ${ports} already in use — something is still running.`, hint);
}

// ─────────────────────────────────────────────────────────────
// 4. Run both servers
// ─────────────────────────────────────────────────────────────

console.log('');
console.log(bold('  EchoVault — local development'));
console.log(`  API  ${c('36', 'http://localhost:3000')}   ${dim('SQLite, no Docker')}`);
console.log(`  Web  ${c('36', 'http://localhost:3001')}   ${dim('start here')}`);
console.log('');
console.log(dim('  Signed in as a single fixed development identity — there is no real login.'));
console.log(dim('  Content is stored readable. Do not put irreplaceable memories in this build.'));
console.log(dim('  Stop both servers with Ctrl-C.'));
console.log('');

const children = [];
let shuttingDown = false;

function start(name, colour, command, args, cwd) {
  // detached:true makes each child a process-group leader so we can signal the
  // whole tree — npm spawns node, which spawns tsx. Signalling only the direct
  // child would leave the watcher holding the port.
  const child = spawn(command, args, {
    cwd,
    env: process.env,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const prefix = c(colour, `[${name}]`);
  const forward = (stream, target) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) target.write(`${prefix} ${line}\n`);
    });
  };
  forward(child.stdout, process.stdout);
  forward(child.stderr, process.stderr);

  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.error(`\n${prefix} exited with code ${code ?? 'null'}. Stopping the other process.`);
    shutdown(code ?? 1);
  });

  child.on('error', (err) => {
    if (shuttingDown) return;
    console.error(`\n${prefix} could not start: ${err.message}`);
    shutdown(1);
  });

  children.push(child);
  return child;
}

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (child.pid === undefined || child.exitCode !== null) continue;
    try {
      process.kill(-child.pid, 'SIGINT');
    } catch {
      try {
        child.kill('SIGINT');
      } catch {
        /* already gone */
      }
    }
  }

  // Anything still alive after a grace period gets SIGKILL, so a stuck watcher
  // cannot leave port 3000 or 3001 bound.
  setTimeout(() => {
    for (const child of children) {
      if (child.pid === undefined || child.exitCode !== null) continue;
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        /* already gone */
      }
    }
    process.exit(exitCode);
  }, 3000).unref();
}

process.on('SIGINT', () => {
  console.log(dim('\n  Shutting down...'));
  shutdown(0);
});
process.on('SIGTERM', () => shutdown(0));

start('api', '35', 'npm', ['run', 'dev:local'], API_DIR);
start('web', '36', 'npm', ['run', 'dev'], WEB_DIR);
