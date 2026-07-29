/**
 * Authentication Middleware
 *
 * Validates JWT tokens issued by Keycloak (self-hosted OIDC provider).
 * NEVER trusts client-side authorization — all permissions validated here.
 */

import type { FastifyReply, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { UnauthorizedError, ForbiddenError } from '../errors/index.js';
import { logger } from '../logger/index.js';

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
    clockTolerance: 10, // 10 second tolerance for clock skew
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
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError();
  }

  const token = authHeader.slice(7);
  let payload: JWTPayload;

  try {
    payload = await verifyJwt(token);
  } catch {
    // Log failed auth attempt for anomaly detection — no details exposed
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
 * Require a specific role — use after authenticate middleware
 */
export function requireRole(role: string) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.user?.roles.includes(role)) {
      throw new ForbiddenError();
    }
  };
}
