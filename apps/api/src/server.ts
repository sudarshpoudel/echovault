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

// Graceful shutdown.
//
// process.on expects a void-returning listener. Passing an async function hands
// it a Promise it will never await, so a rejection during shutdown would become
// an unhandled rejection instead of being logged. Do the awaiting ourselves.
async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received — shutting down gracefully`);
  try {
    await prisma.$disconnect();
  } catch (err) {
    logger.error('Error while disconnecting the database during shutdown', { err });
  }
  process.exit(0);
}

process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
process.on('SIGINT', () => { void shutdown('SIGINT'); });

void start();
