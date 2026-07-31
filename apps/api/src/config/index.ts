/**
 * Application Config
 *
 * All configuration sourced from environment variables.
 * Validated at startup — fail fast if required vars are missing.
 *
 * DEV_MODE=true bypasses infrastructure requirements (no Docker needed).
 * Production always requires all vars — no exceptions.
 */

const IS_DEV_MODE = process.env['DEV_MODE'] === 'true';

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optionalEnv(key: string, defaultValue: string): string {
  return process.env[key] ?? defaultValue;
}

/**
 * In dev mode: returns the value OR a safe placeholder.
 * In production: requires the value — throws if missing.
 */
function devOrRequire(key: string, devPlaceholder: string): string {
  if (IS_DEV_MODE) return optionalEnv(key, devPlaceholder);
  return requireEnv(key);
}

export const config = {
  server: {
    host: optionalEnv('HOST', '127.0.0.1'),
    port: parseInt(optionalEnv('PORT', '3000'), 10),
    env: optionalEnv('NODE_ENV', 'development'),
    isDev: optionalEnv('NODE_ENV', 'development') === 'development',
    isDevMode: IS_DEV_MODE,
  },
  database: {
    url: requireEnv('DATABASE_URL'), // always required — SQLite in dev, Postgres in prod
  },
  redis: {
    url: devOrRequire('REDIS_URL', 'disabled'),
    isDisabled: IS_DEV_MODE && optionalEnv('REDIS_URL', 'disabled') === 'disabled',
  },
  keycloak: {
    url: devOrRequire('KEYCLOAK_URL', 'disabled'),
    realm: devOrRequire('KEYCLOAK_REALM', 'disabled'),
    clientId: devOrRequire('KEYCLOAK_CLIENT_ID', 'disabled'),
    clientSecret: devOrRequire('KEYCLOAK_CLIENT_SECRET', 'disabled'),
    isDisabled: IS_DEV_MODE && optionalEnv('KEYCLOAK_URL', 'disabled') === 'disabled',
  },
  storage: {
    endpoint: devOrRequire('COS_ENDPOINT', 'local'),
    bucket: devOrRequire('COS_BUCKET', 'local'),
    accessKeyId: devOrRequire('COS_ACCESS_KEY_ID', 'local'),
    secretAccessKey: devOrRequire('COS_SECRET_ACCESS_KEY', 'local'),
    region: optionalEnv('COS_REGION', 'us-east-1'),
    cdnBaseUrl: devOrRequire('CDN_BASE_URL', 'http://localhost:3000/dev-media'),
    signedUrlExpiryMs: 3_600_000,
    isLocal: IS_DEV_MODE && optionalEnv('COS_ENDPOINT', 'local') === 'local',
  },
  crypto: {
    vaultSigningKey: requireEnv('VAULT_SIGNING_KEY'), // always required
  },
  ai: {
    serviceUrl: optionalEnv('AI_SERVICE_URL', 'http://localhost:8001'),
    serviceApiKey: devOrRequire('AI_SERVICE_API_KEY', 'dev-no-ai'),
    isDisabled: IS_DEV_MODE,
  },
  limits: {
    maxAudioDurationSeconds: 3_600,
    maxPhotosPerMemory: 20,
    maxVideoSizeMb: 4_096,
    maxAudioSizeMb: 512,
    maxPhotoSizeMb: 50,
    maxVaultMembersBase: 5,
    mediaSignedUrlExpiryMs: 3_600_000,
  },
} as const;

export type Config = typeof config;
