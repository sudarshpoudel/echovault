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
import fastifyStatic from '@fastify/static';
import { createWriteStream, mkdirSync, existsSync, writeFileSync, readFileSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { pipeline } from 'stream/promises';
import { config } from './config/index.js';
import { errorHandler } from './shared/middleware/errorHandler.js';
import { registerRateLimit } from './shared/middleware/rateLimiter.js';
import { vaultRoutes } from './modules/vault/vault.routes.js';
import { memoryRoutes } from './modules/memory/memory.routes.js';
import { mediaRoutes } from './modules/media/media.routes.js';
import { narrationRoutes } from './modules/narration/narration.routes.js';
import { familyRoutes } from './modules/family/family.routes.js';
import { logger } from './shared/logger/index.js';

// ── Dev mode local media paths ────────────────────────────────
const __devDir = dirname(fileURLToPath(import.meta.url));
const DEV_MEDIA_DIR = resolve(__devDir, '..', 'dev-media');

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
        imgSrc: ["'self'", 'data:', ...(config.server.isDevMode ? ['http://localhost:3000'] : [])],
        mediaSrc: ["'self'", ...(config.server.isDevMode ? ['http://localhost:3000', 'blob:'] : ['blob:'])],
        connectSrc: ["'self'", ...(config.server.isDevMode ? ['http://localhost:3000', 'http://localhost:3001'] : [])],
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

  // ── DEV MODE: Local media upload + serve ─────────────────
  // NEVER active in production (isDevMode double-locks on DEV_MODE=true AND NODE_ENV≠production)
  if (config.server.isDevMode) {
    if (!existsSync(DEV_MEDIA_DIR)) {
      mkdirSync(DEV_MEDIA_DIR, { recursive: true });
      logger.info('Created dev-media directory', { path: DEV_MEDIA_DIR });
    }

    // Serve static files from dev-media/
    await app.register(fastifyStatic, {
      root: DEV_MEDIA_DIR,
      prefix: '/dev-media/',
      decorateReply: false,
    });

    // Accept direct multipart uploads to /dev-upload/:storageKey
    // (presigned URL flow is simulated — no real S3 presign needed)
    app.put(
      '/dev-upload/:storageKey',
      async (request, reply) => {
        const { storageKey } = request.params as { storageKey: string };
        // Decode the URI-encoded key and flatten path separators to underscores for safe local FS storage
        const decoded = decodeURIComponent(storageKey);
        const safeFilename = decoded.replace(/[/\\:*?"<>|]/g, '_');
        const filePath = join(DEV_MEDIA_DIR, safeFilename);

        // Ensure directory exists
        const dir = dirname(filePath);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

        const writeStream = createWriteStream(filePath);
        await pipeline(request.raw, writeStream);

        logger.info('Dev media upload saved', { info: safeFilename });
        return reply.status(200).send({ ok: true });
      }
    );

    // Also accept POST /api/v1/media/upload — direct multipart upload in dev mode
    // This is simpler than the presigned URL flow for dev
    app.post(
      '/api/v1/media/upload',
      async (request, reply) => {
        // Collect all parts — fields first, then the file
        const fields: Record<string, string> = {};
        let fileData: { filename: string; mimetype: string; buffer: Buffer } | null = null;

        for await (const part of request.parts()) {
          if (part.type === 'field') {
            fields[part.fieldname] = String(part.value);
          } else if (part.type === 'file' && !fileData) {
            // Buffer the file content
            const chunks: Buffer[] = [];
            for await (const chunk of part.file) {
              chunks.push(chunk as Buffer);
            }
            fileData = { filename: part.filename ?? 'recording', mimetype: part.mimetype ?? 'audio/webm', buffer: Buffer.concat(chunks) };
          }
        }

        if (!fileData) {
          return reply.status(400).send({ error: 'No file uploaded' });
        }

        const memoryId = fields['memoryId'] ?? 'unknown';
        const mediaType = fields['mediaType'] ?? 'AUDIO'; // TEXT | AUDIO | VIDEO | PHOTO
        const safeFilename = `${memoryId}_${Date.now()}_${fileData.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const filePath = join(DEV_MEDIA_DIR, safeFilename);

        writeFileSync(filePath, fileData.buffer);

        // For TEXT memories the content is already written to the file above —
        // no further processing needed in dev mode (AI pipeline reads it in production)

        // DEV MODE: immediately mark memory as READY (no AI pipeline)
        if (memoryId !== 'unknown') {
          try {
            const { prisma } = await import('./db/prisma.js');
            await prisma.memory.update({
              where: { id: memoryId },
              data: {
                status: 'READY',
                // TEXT memories have no audio transcript — but story body is the content
                transcriptAvailable: mediaType === 'TEXT' ? false : false,
              },
            });

            // Create a MediaItem record — mediaType carries forward as-is
            await prisma.mediaItem.create({
              data: {
                memoryId,
                // Only AUDIO, VIDEO, PHOTO are valid enum values — TEXT is stored as AUDIO type
                // with a distinct mimeType so the UI can distinguish
                mediaType: mediaType === 'TEXT' ? 'TEXT' : (mediaType as 'AUDIO' | 'VIDEO' | 'PHOTO'),
                storageKey: safeFilename,
                mimeType: mediaType === 'TEXT' ? 'text/plain' : (fileData?.mimetype ?? 'audio/webm'),
                fileSizeBytes: BigInt(fileData.buffer.length),
                sortOrder: 0,
              },
            });

            logger.audit('memory.ready_dev_mode', { memoryId, mediaType });
          } catch (e) {
            // Non-fatal — memory stays in PROCESSING, user can refresh
            logger.error('Dev mode auto-ready failed', { memoryId });
          }
        }

        logger.info('Dev media direct upload saved', { memoryId, mediaType, info: safeFilename });
        return reply.status(200).send({ ok: true, filename: safeFilename, memoryId, mediaType });
      }
    );

    // POST /api/v1/memories/:memoryId/cover — upload a cover image (dev mode)
    // Uses sortOrder: -1 to mark as cover; replaces any existing cover.
    app.post(
      '/api/v1/memories/:memoryId/cover',
      async (request, reply) => {
        const { memoryId } = request.params as { memoryId: string };
        let fileData: { filename: string; mimetype: string; buffer: Buffer } | null = null;

        for await (const part of request.parts()) {
          if (part.type === 'file' && !fileData) {
            const chunks: Buffer[] = [];
            for await (const chunk of part.file) { chunks.push(chunk as Buffer); }
            fileData = { filename: part.filename ?? 'cover.jpg', mimetype: part.mimetype ?? 'image/jpeg', buffer: Buffer.concat(chunks) };
          }
        }

        if (!fileData) return reply.status(400).send({ error: 'No image uploaded' });

        const safeFilename = `cover_${memoryId}_${Date.now()}_${fileData.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const filePath = join(DEV_MEDIA_DIR, safeFilename);
        writeFileSync(filePath, fileData.buffer);

        const { prisma } = await import('./db/prisma.js');

        // Remove any existing cover (sortOrder === -1)
        await prisma.mediaItem.deleteMany({ where: { memoryId, sortOrder: -1 } });

        // Create new cover MediaItem
        await prisma.mediaItem.create({
          data: {
            memoryId,
            mediaType: 'PHOTO',
            storageKey: safeFilename,
            mimeType: fileData.mimetype,
            fileSizeBytes: BigInt(fileData.buffer.length),
            sortOrder: -1, // sentinel: this is the cover image
          },
        });

        logger.audit('memory.cover_set', { memoryId });
        return reply.status(200).send({ ok: true, storageKey: safeFilename });
      }
    );

    // GET /api/v1/media/text/:storageKey — return raw text content of a TEXT memory
    app.get(
      '/api/v1/media/text/:storageKey',
      async (request, reply) => {
        const { storageKey } = request.params as { storageKey: string };
        const decoded = decodeURIComponent(storageKey);
        const safeFilename = decoded.replace(/[/\\:*?"<>|]/g, '_');
        const filePath = join(DEV_MEDIA_DIR, safeFilename);

        try {
          const { readFileSync } = await import('fs');
          const content = readFileSync(filePath, 'utf-8');
          return reply.status(200).send({ ok: true, content });
        } catch {
          return reply.status(404).send({ error: 'Text content not found' });
        }
      }
    );

    // T17: Secure Share Link — dev mode implementation
    // Stores tokens in DEV_MEDIA_DIR/share-tokens.json (gitignored)
    const SHARE_TOKENS_PATH = join(DEV_MEDIA_DIR, 'share-tokens.json');
    function loadShareTokens(): Record<string, { memoryId: string; createdAt: string; expiresAt: string }> {
      try { return JSON.parse(readFileSync(SHARE_TOKENS_PATH, 'utf-8')); } catch { return {}; }
    }
    function saveShareTokens(tokens: Record<string, { memoryId: string; createdAt: string; expiresAt: string }>) {
      writeFileSync(SHARE_TOKENS_PATH, JSON.stringify(tokens, null, 2));
    }

    // POST /api/v1/memories/:memoryId/share — generate a 7-day share link
    app.post(
      '/api/v1/memories/:memoryId/share',
      async (request, reply) => {
        const { memoryId } = request.params as { memoryId: string };
        const token = crypto.randomUUID().replace(/-/g, '');
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        const tokens = loadShareTokens();
        tokens[token] = { memoryId, createdAt: new Date().toISOString(), expiresAt };
        saveShareTokens(tokens);
        logger.audit('memory.share_link_created', { memoryId });
        return reply.status(201).send({
          ok: true,
          shareUrl: `http://localhost:3001/share/${token}`,
          expiresAt,
        });
      }
    );

    // GET /api/v1/share/:token — public endpoint, no auth required
    app.get(
      '/api/v1/share/:token',
      async (request, reply) => {
        const { token } = request.params as { token: string };
        const tokens = loadShareTokens();
        const record = tokens[token];
        if (!record) return reply.status(404).send({ error: 'Share link not found or expired' });
        if (new Date(record.expiresAt) < new Date()) {
          return reply.status(410).send({ error: 'Share link has expired' });
        }
        const { prisma } = await import('./db/prisma.js');
        const memory = await prisma.memory.findUnique({
          where: { id: record.memoryId },
          select: {
            id: true,
            encryptedTitle: true,
            memorizedAt: true,
            mediaItems: { select: { mediaType: true, storageKey: true, sortOrder: true, mimeType: true } },
          },
        });
        if (!memory) return reply.status(404).send({ error: 'Memory not found' });
        return reply.status(200).send({ ok: true, memory, expiresAt: record.expiresAt });
      }
    );

    logger.info('DEV MODE: local media upload/serve routes registered');
  }

  // ── API Routes ────────────────────────────────────────────
  await app.register(vaultRoutes, { prefix: '/api/v1/vaults' });
  await app.register(memoryRoutes, { prefix: '/api/v1/memories' });
  await app.register(mediaRoutes, { prefix: '/api/v1/media' });
  await app.register(narrationRoutes, { prefix: '/api/v1/narrations' });
  await app.register(familyRoutes, { prefix: '/api/v1/family' });

  return app;
}
