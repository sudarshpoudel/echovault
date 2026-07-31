/**
 * EchoVault Structured Logger
 *
 * PRIVACY RULES (enforced at runtime + ESLint):
 * - NEVER log: content, transcript, audioUrl, photoUrl, videoUrl,
 *   voiceModel, location details, password, token, recoveryKey,
 *   firstName, lastName, email, phone, birthDate
 * - ALWAYS log: requestId, userId, vaultId, memoryId, eventType,
 *   statusCode, durationMs, errorCode
 */

import pino, { Logger } from 'pino';

// ─────────────────────────────────────────────────────────────
// Safe log context — only approved fields
// ─────────────────────────────────────────────────────────────

export interface SafeLogContext {
  requestId?: string;
  userId?: string;
  vaultId?: string;
  memoryId?: string;
  mediaId?: string;
  familyMemberId?: string;
  eventType?: string;
  statusCode?: number;
  durationMs?: number;
  errorCode?: string;
  method?: string;
  path?: string;
  /** Media type — safe enum value, not content */
  mediaType?: string;
  /** Generic info — must never contain PII or content */
  info?: string;
}

// ─────────────────────────────────────────────────────────────
// Redaction list — pino strips these at transport level
// Provides defense-in-depth in addition to ESLint rules
// ─────────────────────────────────────────────────────────────

const REDACTED_PATHS = [
  'content',
  'transcript',
  'audioUrl',
  'photoUrl',
  'videoUrl',
  'voiceModel',
  'location',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'recoveryKey',
  'firstName',
  'lastName',
  'email',
  'phone',
  'birthDate',
  'authorization',
  'cookie',
  'req.headers.authorization',
  'req.headers.cookie',
  'body.password',
  'body.token',
  'body.email',
];

// ─────────────────────────────────────────────────────────────
// Logger instance
// ─────────────────────────────────────────────────────────────

const baseLogger: Logger = pino({
  level: process.env['LOG_LEVEL'] ?? 'info',
  // JSON output — structured, machine-readable
  ...(process.env['NODE_ENV'] === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: { colorize: true, singleLine: false },
    },
  }),
  redact: {
    paths: REDACTED_PATHS,
    censor: '[REDACTED]',
  },
  base: {
    service: 'echovault-api',
    version: process.env['npm_package_version'] ?? 'unknown',
    env: process.env['NODE_ENV'] ?? 'unknown',
  },
  // Never log PII — timestamp is fine
  timestamp: pino.stdTimeFunctions.isoTime,
});

// ─────────────────────────────────────────────────────────────
// Public API — typed to enforce safe fields only
// ─────────────────────────────────────────────────────────────

export const logger = {
  info(msg: string, ctx?: SafeLogContext): void {
    baseLogger.info(ctx ?? {}, msg);
  },
  warn(msg: string, ctx?: SafeLogContext): void {
    baseLogger.warn(ctx ?? {}, msg);
  },
  error(msg: string, ctx?: SafeLogContext & { err?: unknown }): void {
    const { err, ...rest } = ctx ?? {};
    if (err instanceof Error) {
      // Log error type and message — NEVER stack trace to user, only internal
      baseLogger.error(
        { ...rest, errType: err.constructor.name, errMessage: err.message },
        msg
      );
    } else {
      baseLogger.error(rest, msg);
    }
  },
  debug(msg: string, ctx?: SafeLogContext): void {
    baseLogger.debug(ctx ?? {}, msg);
  },
  /**
   * Audit log — for sensitive operations.
   * All admin actions, vault access changes, guardian changes.
   * These logs are immutable and retained for 12 months.
   */
  audit(eventType: string, ctx: SafeLogContext): void {
    baseLogger.info({ ...ctx, eventType, _audit: true }, `AUDIT: ${eventType}`);
  },
};

export type AppLogger = typeof logger;
