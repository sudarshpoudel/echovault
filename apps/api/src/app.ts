/**
 * Fastify Application Factory
 *
 * Security headers, plugins, and route registration.
 * Bound to 127.0.0.1 — NEVER 0.0.0.0
 */

import Fastify, { type FastifyInstance } from 'fastify';
import fastifyHelmet from '@fastify/helmet';
import fastifyCors from '@fastify/cors';
import fastifyMultipart from '@fastify/multipart';
import { config } from './config/index.js';
import { errorHandler } from './shared/middleware/errorHandler.js';
import { registerRateLimit } from './shared/middleware/rateLimiter.js';
import { vaultRoutes } from './modules/vault/vault.routes.js';
import { memoryRoutes } from './modules/memory/memory.routes.js';
import { mediaRoutes } from './modules/media/media.routes.js';
import { narrationRoutes } from './modules/narration/narration.routes.js';
import { familyRoutes } from './modules/family/family.routes.js';
import { logger } from './shared/logger/index.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false, // We use our own structured logger
    requestIdHeader: 'x-request-id',
    genReqId: () => crypto.randomUUID(),
    // Never expose server internals
    disableRequestLogging: true,
  });

  // ── Security Headers ──────────────────────────────────────
  await app.register(fastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        mediaSrc: ["'self'"],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: {
      maxAge: 63_072_000, // 2 years
      includeSubDomains: true,
      preload: true,
    },
  });

  // ── CORS — restrictive by default ─────────────────────────
  await app.register(fastifyCors, {
    origin: config.server.isDev
      ? ['http://localhost:3001'] // Dev web app only
      : ['https://app.echovault.app'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
    maxAge: 86_400, // 24 hours preflight cache
  });

  // ── Rate Limiting ─────────────────────────────────────────
  await registerRateLimit(app);

  // ── Multipart (media uploads) ─────────────────────────────
  await app.register(fastifyMultipart, {
    limits: {
      fileSize: config.limits.maxVideoSizeMb * 1024 * 1024,
      files: 1, // One file per request
      fields: 10,
    },
  });

  // ── Request Logging ───────────────────────────────────────
  app.addHook('onRequest', (request, _reply, done) => {
    logger.info('Request received', {
      requestId: request.id as string,
      method: request.method,
      path: request.url,
    });
    done();
  });

  app.addHook('onResponse', (request, reply, done) => {
    logger.info('Response sent', {
      requestId: request.id as string,
      method: request.method,
      path: request.url,
      statusCode: reply.statusCode,
    });
    done();
  });

  // ── Error Handler ─────────────────────────────────────────
  app.setErrorHandler(errorHandler);

  // ── Health Check ──────────────────────────────────────────
  app.get('/health', async (_request, reply) => {
    return reply.status(200).send({ status: 'ok', service: 'echovault-api' });
  });

  // ── API Routes ────────────────────────────────────────────
  await app.register(vaultRoutes, { prefix: '/api/v1/vaults' });
  await app.register(memoryRoutes, { prefix: '/api/v1/memories' });
  await app.register(mediaRoutes, { prefix: '/api/v1/media' });
  await app.register(narrationRoutes, { prefix: '/api/v1/narrations' });
  await app.register(familyRoutes, { prefix: '/api/v1/family' });

  return app;
}
