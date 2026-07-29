/**
 * Application Config
 *
 * All configuration sourced from environment variables.
 * Validated at startup — fail fast if required vars are missing.
 * NEVER hardcode values here.
 */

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

export const config = {
  server: {
    host: optionalEnv('HOST', '127.0.0.1'), // Never 0.0.0.0
    port: parseInt(optionalEnv('PORT', '3000'), 10),
    env: optionalEnv('NODE_ENV', 'development'),
    isDev: optionalEnv('NODE_ENV', 'development') === 'development',
  },
  database: {
    url: requireEnv('DATABASE_URL'),
  },
  redis: {
    url: requireEnv('REDIS_URL'),
  },
  keycloak: {
    url: requireEnv('KEYCLOAK_URL'),
    realm: requireEnv('KEYCLOAK_REALM'),
    clientId: requireEnv('KEYCLOAK_CLIENT_ID'),
    clientSecret: requireEnv('KEYCLOAK_CLIENT_SECRET'),
  },
  storage: {
    endpoint: requireEnv('COS_ENDPOINT'),
    bucket: requireEnv('COS_BUCKET'),
    accessKeyId: requireEnv('COS_ACCESS_KEY_ID'),
    secretAccessKey: requireEnv('COS_SECRET_ACCESS_KEY'),
    region: optionalEnv('COS_REGION', 'us-south'),
    cdnBaseUrl: requireEnv('CDN_BASE_URL'),
    /** Signed URL expiry — 1 hour */
    signedUrlExpiryMs: 3_600_000,
  },
  crypto: {
    vaultSigningKey: requireEnv('VAULT_SIGNING_KEY'),
  },
  ai: {
    serviceUrl: requireEnv('AI_SERVICE_URL'),
    serviceApiKey: requireEnv('AI_SERVICE_API_KEY'),
  },
  limits: {
    maxAudioDurationSeconds: 3_600,       // 60 minutes
    maxPhotosPerMemory: 20,
    maxVideoSizeMb: 4_096,                // 4GB
    maxAudioSizeMb: 512,
    maxPhotoSizeMb: 50,
    maxVaultMembersBase: 5,               // MVP — 5 members per vault
    mediaSignedUrlExpiryMs: 3_600_000,    // 1 hour
  },
} as const;

export type Config = typeof config;
