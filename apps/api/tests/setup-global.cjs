/**
 * Jest Global Setup (CJS) — loads .env.test before any test runs.
 * Uses CJS require syntax because Jest globalSetup runs in Node.js CJS context.
 */
'use strict';

const fs = require('fs');
const path = require('path');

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
    // .env.test missing — CI must set env vars manually
  }
};
