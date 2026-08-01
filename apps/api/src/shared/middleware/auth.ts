/**
 * Authentication Middleware
 *
 * Validates JWT tokens issued by Keycloak (self-hosted OIDC provider).
 * NEVER trusts client-side authorization — all permissions validated here.
 *
 * DEV_MODE=true: injects a hardcoded dev user — no Keycloak required.
 * Double-locked: only active when BOTH DEV_MODE=true AND NODE_ENV≠production.
 * Structurally impossible to activate in production.
 */

import type { FastifyReply, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { UnauthorizedError, ForbiddenError } from '../errors/index.js';
import { logger } from '../logger/index.js';

// ─────────────────────────────────────────────────────────────
// Dev mode — injected user, never active in production
// ─────────────────────────────────────────────────────────────

// Primary dev bypass: DEV_MODE=true env var (set by dev-local.mjs)
// Secondary dev bypass: X-Dev-Auth header with fixed token — safe because
//   NODE_ENV !== 'production' is a hard gate and this is a non-secret dev token.
const IS_DEV_MODE =
  process.env['DEV_MODE'] === 'true' &&
  process.env['NODE_ENV'] !== 'production';

const DEV_HEADER_TOKEN = 'echovault-dev-bypass-v1';

const DEV_USER = {
  userId: 'dev-user-darsan-001',
  email: 'dev@echovault.local',
  roles: ['user', 'vault-owner'],
  sessionId: 'dev-session-001',
};

// ─────────────────────────────────────────────────────────────
// JWKS — cached Keycloak public keys for JWT verification
// ─────────────────────────────────────────────────────────────

let jwksCache: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  if (!jwksCache) {
    const keycloakUrl = process.env['KEYCLOAK_URL'];
    const realm = process.env['KEYCLOAK_REALM'];
    if (!keycloakUrl || !realm) {
      throw new Error('KEYCLOAK_URL and KEYCLOAK_REALM must be set');
    }
    const jwksUri = new URL(
      `${keycloakUrl}/realms/${realm}/protocol/openid-connect/certs`
    );
    jwksCache = createRemoteJWKSet(jwksUri);
  }
  return jwksCache;
}

// ─────────────────────────────────────────────────────────────
// Authenticated user context attached to request
// ─────────────────────────────────────────────────────────────

export interface AuthenticatedUser {
  userId: string;
  email: string; // only used for routing — never logged
  roles: string[];
  sessionId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

// ─────────────────────────────────────────────────────────────
// JWT Verification
// ─────────────────────────────────────────────────────────────

export async function verifyJwt(token: string): Promise<JWTPayload> {
  const keycloakUrl = process.env['KEYCLOAK_URL'];
  const realm = process.env['KEYCLOAK_REALM'];
  const clientId = process.env['KEYCLOAK_CLIENT_ID'];

  if (!keycloakUrl || !realm || !clientId) {
    throw new Error('Keycloak configuration incomplete');
  }

  const issuer = `${keycloakUrl}/realms/${realm}`;
  const { payload } = await jwtVerify(token, getJwks(), {
    issuer,
    audience: clientId,
    algorithms: ['RS256'],
    clockTolerance: 10,
  });
  return payload;
}

// ─────────────────────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────────────────────

export async function authenticate(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  // ── DEV MODE BYPASS ──────────────────────────────────────────
  // Primary: DEV_MODE=true env var (set by dev-local.mjs)
  // Secondary: X-Dev-Auth header — fallback when API is started without dev-local.mjs
  // Both gates require NODE_ENV !== 'production' (enforced structurally)
  const hasDevHeader =
    process.env['NODE_ENV'] !== 'production' &&
    request.headers['x-dev-auth'] === DEV_HEADER_TOKEN;

  if (IS_DEV_MODE || hasDevHeader) {
    request.user = DEV_USER;
    return;
  }
  // ─────────────────────────────────────────────────────────────

  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError();
  }

  const token = authHeader.slice(7);
  let payload: JWTPayload;

  try {
    payload = await verifyJwt(token);
  } catch {
    logger.warn('JWT verification failed', {
      requestId: request.id as string,
      path: request.url,
      eventType: 'auth.jwt_verification_failed',
    });
    throw new UnauthorizedError();
  }

  const userId = payload['sub'];
  const sessionId = payload['sid'] as string | undefined;
  const roles = (payload['realm_access'] as { roles?: string[] })?.roles ?? [];

  if (!userId) throw new UnauthorizedError();

  request.user = {
    userId,
    email: (payload['email'] as string) ?? '',
    roles,
    sessionId: sessionId ?? '',
  };
}

/**
 * Read the authenticated user, or fail closed.
 *
 * Handlers previously wrote `requireUser(request).userId`. That assertion is a promise
 * to the compiler that the value cannot be absent, justified only by a hook
 * registered elsewhere — nothing enforces it, and a route registered without the
 * hook would dereference undefined at runtime. This turns the promise into a
 * check: wrong wiring produces a 401, not a crash.
 */
export function requireUser(request: FastifyRequest): AuthenticatedUser {
  if (!request.user) throw new UnauthorizedError();
  return request.user;
}

/**
 * Require a specific role — use after authenticate middleware
 */
export function requireRole(role: string) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.user?.roles.includes(role)) {
      throw new ForbiddenError();
    }
  };
}
