/**
 * Jest Global Setup (CJS) — loads .env.test before any test runs.
 * Uses CJS require syntax because Jest globalSetup runs in Node.js CJS context.
 */
'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Non-secret defaults so the suite runs from a clean clone.
 *
 * `.env.test` is gitignored, so without these the suite died at import with
 * "Missing required environment variable: DATABASE_URL" and no test ever ran.
 *
 * Every value is a placeholder. Nothing here protects anything: the tests assert
 * on headers, auth boundaries, and disclosure, and never open a database
 * connection. Real values from the environment always win — see the `in` check
 * below — so CI keeps using its own PostgreSQL service and secrets.
 */
const TEST_DEFAULTS = {
  NODE_ENV: 'test',
  DATABASE_URL: 'file:./prisma/test.db',
  VAULT_SIGNING_KEY: '0'.repeat(64),
  REDIS_URL: 'redis://127.0.0.1:6379',
  KEYCLOAK_URL: 'http://127.0.0.1:8080',
  KEYCLOAK_REALM: 'echovault-test',
  KEYCLOAK_CLIENT_ID: 'echovault-test',
  KEYCLOAK_CLIENT_SECRET: 'placeholder',
  COS_ENDPOINT: 'http://127.0.0.1:9000',
  COS_BUCKET: 'echovault-test',
  COS_ACCESS_KEY_ID: 'placeholder',
  COS_SECRET_ACCESS_KEY: 'placeholder',
  COS_REGION: 'us-east-1',
  CDN_BASE_URL: 'http://127.0.0.1:9000',
  AI_SERVICE_URL: 'http://127.0.0.1:8001',
  AI_SERVICE_API_KEY: 'placeholder',
  LOG_LEVEL: 'silent',
};

module.exports = async function() {
  const envPath = path.resolve(__dirname, '../.env.test');
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const value = trimmed.slice(eqIdx + 1).trim();
      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env.test is optional — the defaults below cover a clean clone.
  }

  for (const [key, value] of Object.entries(TEST_DEFAULTS)) {
    if (!(key in process.env)) process.env[key] = value;
  }
};
