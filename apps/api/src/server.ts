/**
 * Server Entry Point
 *
 * SECURITY: Binds to 127.0.0.1 (localhost) only — NEVER 0.0.0.0
 * All external traffic routes through Cloudflare/reverse proxy.
 */

import { buildApp } from './app.js';
import { config } from './config/index.js';
import { logger } from './shared/logger/index.js';
import { prisma } from './db/prisma.js';

async function start(): Promise<void> {
  let app;

  try {
    app = await buildApp();
  } catch (err) {
    logger.error('Failed to build application', { err });
    process.exit(1);
  }

  try {
    await app.listen({
      host: config.server.host, // 127.0.0.1 — enforced by config
      port: config.server.port,
    });
    logger.info('Server started', {
      info: `Listening on ${config.server.host}:${config.server.port}`,
    });
  } catch (err) {
    logger.error('Failed to start server', { err });
    await prisma.$disconnect();
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received — shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received — shutting down gracefully');
  await prisma.$disconnect();
  process.exit(0);
});

void start();
