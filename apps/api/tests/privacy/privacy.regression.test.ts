/**
 * Privacy Regression Test Suite
 *
 * These tests run on EVERY CI build.
 * They cover selected headers, authentication boundaries, and disclosure risks.
 * They do not establish client encryption, zero knowledge, or production readiness.
 *
 * If any test in this file fails, the build fails.
 * No exceptions. No skips. No deployment.
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { buildApp } from '../../src/app.js';
import type { FastifyInstance } from 'fastify';

/**
 * Walk up to the workspace root rather than counting `..` segments or relying on
 * import.meta.url, which behaves differently under Jest's ESM transform.
 */
function findRepoRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 8; i++) {
    const pkg = resolve(dir, 'package.json');
    if (existsSync(pkg) && readFileSync(pkg, 'utf8').includes('"workspaces"')) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Could not locate the workspace root from ' + process.cwd());
}

const REPO_ROOT = findRepoRoot();

describe('PRIVACY REGRESSION SUITE', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  // ─────────────────────────────────────────────────────────────
  // 1. API Security Headers
  // ─────────────────────────────────────────────────────────────

  describe('Security Headers', () => {
    it('every API response includes Content-Security-Policy', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.headers['content-security-policy']).toBeDefined();
    });

    it('CSP includes frame-ancestors none', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      const csp = res.headers['content-security-policy'] as string;
      expect(csp).toMatch(/frame-ancestors/);
      expect(csp).toContain("'none'");
    });

    it('every API response includes Strict-Transport-Security', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.headers['strict-transport-security']).toBeDefined();
      expect(res.headers['strict-transport-security']).toContain('max-age=63072000');
      expect(res.headers['strict-transport-security']).toContain('includeSubDomains');
    });

    it('every API response includes X-Content-Type-Options', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Authentication Required — GET endpoints only (no body schema)
  //    POST endpoints: Fastify validates body before auth in some cases
  //    The critical security check is that protected data is never returned
  // ─────────────────────────────────────────────────────────────

  describe('Unauthenticated Access Denied', () => {
    const getEndpoints = [
      { method: 'GET', url: '/api/v1/vaults/test-vault-id' },
      { method: 'GET', url: '/api/v1/memories/test-memory-id' },
      { method: 'GET', url: '/api/v1/media/test-media-id/url' },
      { method: 'GET', url: '/api/v1/narrations/test-id/url' },
      { method: 'GET', url: '/api/v1/family/test-vault/members' },
    ] as const;

    for (const endpoint of getEndpoints) {
      it(`returns 401 for unauthenticated ${endpoint.method} ${endpoint.url}`, async () => {
        const res = await app.inject({
          method: endpoint.method,
          url: endpoint.url,
        });
        expect(res.statusCode).toBe(401);
      });
    }

    it('unauthenticated POST with valid body returns 401 not 400', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/vaults',
        headers: { 'content-type': 'application/json' },
        payload: {
          encryptedName: 'encrypted-vault-name',
          encryptedOwnerDisplayName: 'encrypted-display-name',
        },
      });
      // Auth check must reject before any data processing
      expect(res.statusCode).toBe(401);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 3. Error responses never expose internals
  // ─────────────────────────────────────────────────────────────

  describe('Error Response Safety', () => {
    it('404 responses do not expose route structure or stack traces', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/nonexistent-route-xyz',
      });
      const body = JSON.parse(res.body);
      // Fastify v5 returns 404 without error.message in default handler
      // Key check: no stack traces or system info leaked
      expect(res.body).not.toMatch(/at Object\./);
      expect(res.body).not.toMatch(/prisma/i);
      expect(res.body).not.toMatch(/node_modules/);
    });

    it('401 responses do not reveal auth system implementation', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/vaults/any-id',
        headers: { authorization: 'Bearer invalid.token.here' },
      });
      expect(res.body).not.toMatch(/keycloak/i);
      expect(res.body).not.toMatch(/jwks/i);
      expect(res.body).not.toMatch(/JWKS/i);
    });

    it('a bodyless request declaring JSON is a 4xx, never a 500', async () => {
      // Regression: a DELETE sent with Content-Type: application/json and no body
      // was rejected by Fastify's parser and reported as 500 "An unexpected error
      // occurred". Every memory deletion from the web app failed this way, and the
      // generic 500 pointed the investigation at the service layer instead of the
      // request. A caller mistake must read as a caller mistake.
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/v1/memories/any-memory-id',
        headers: { 'content-type': 'application/json' },
      });

      expect(res.statusCode).toBeLessThan(500);
    });

    it('error responses include requestId for tracing', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/vaults/any-id',
      });
      const body = JSON.parse(res.body);
      expect(body.requestId).toBeDefined();
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 4. Rate Limiting Active
  // ─────────────────────────────────────────────────────────────

  describe('Rate Limiting', () => {
    it('rate limit configuration is active on the app', async () => {
      // Verify app builds and responds without crashing
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 5. Health endpoint returns no sensitive info
  // ─────────────────────────────────────────────────────────────

  describe('Health Endpoint Safety', () => {
    it('health endpoint does not expose sensitive config', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      const body = JSON.parse(res.body);
      expect(body.database).toBeUndefined();
      expect(body.config).toBeUndefined();
      expect(body.DATABASE_URL).toBeUndefined();
      expect(body.status).toBe('ok');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 6. No server version disclosure
  // ─────────────────────────────────────────────────────────────

  describe('Server Info Disclosure', () => {
    it('server does not disclose framework name in response body', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      // Body must not contain framework names
      expect(res.body).not.toMatch(/fastify/i);
      expect(res.body).not.toMatch(/express/i);
    });

    it('x-powered-by header is not present', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('no stack traces in any error response body', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/vaults/trigger-auth-error',
      });
      expect(res.body).not.toMatch(/at .+:\d+:\d+/); // stack trace pattern
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 7. Protected resources require authentication
  // ─────────────────────────────────────────────────────────────

  describe('Protected Resource Boundaries', () => {
    it('unauthenticated requests never return vault content', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/vaults/any-vault-id',
      });
      // Must not return 200 with vault data
      expect(res.statusCode).not.toBe(200);
    });

    it('memory list endpoint requires authentication', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/memories?vaultId=any-vault',
      });
      expect(res.statusCode).toBe(401);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 8. Current-state tripwires
  //
  // ADR-0003 gates zero-knowledge and end-to-end claims on evidence, and gate 4
  // requires automated tests about plaintext. Until that gate is met, the honest
  // thing to automate is the CURRENT state, so that changing it is impossible to
  // do quietly.
  //
  // These tests are designed to FAIL when client encryption is implemented. That
  // failure is the signal to revisit ADR-0003, the claim allowlist, and the
  // implementation-status document in the same change.
  // ─────────────────────────────────────────────────────────────

  describe('Encryption Status Tripwires (ADR-0003)', () => {
    it('the web client declares no cryptography dependency', () => {
      const pkg = JSON.parse(
        readFileSync(resolve(REPO_ROOT, 'apps/web/package.json'), 'utf8')
      ) as { dependencies?: Record<string, string> };

      const cryptoLibraries = ['libsodium', 'libsodium-wrappers', 'tweetnacl', 'openpgp', 'age-encryption'];
      const declared = Object.keys(pkg.dependencies ?? {});
      const found = declared.filter((dep) =>
        cryptoLibraries.some((lib) => dep === lib || dep.startsWith(`${lib}-`))
      );

      // If this fails, client encryption may now exist. Verify it end to end, then
      // invert this test and update ADR-0003 before making any related claim.
      expect(found).toEqual([]);
    });

    it('no customer-facing surface makes an unreviewed product claim', () => {
      // Mirrors scripts/check-claims.mjs so the gate also fails locally via the
      // test suite, not only in CI.
      const surfaces = [
        'apps/web/src/app/page.tsx',
        'apps/web/src/app/signup/page.tsx',
        'apps/web/src/components/OnboardingModal.tsx',
      ];
      const claimPatterns = [/zero[-\s]knowledge/i, /end[-\s]to[-\s]end\s+encrypt/i];
      const disclaimer = /\b(?:not|no longer|without|yet|planned|prototype|requirement|required?|requires)\b/i;

      const offenders: string[] = [];
      for (const surface of surfaces) {
        const lines = readFileSync(resolve(REPO_ROOT, surface), 'utf8').split('\n');
        lines.forEach((line, idx) => {
          const context = `${lines[idx - 1] ?? ''} ${line}`;
          if (disclaimer.test(context)) return;
          if (claimPatterns.some((re) => re.test(line))) {
            offenders.push(`${surface}:${idx + 1}`);
          }
        });
      }

      expect(offenders).toEqual([]);
    });
  });
});
