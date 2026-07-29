/**
 * Prisma Client Singleton
 *
 * Single instance reused across the application lifecycle.
 */

import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__prisma ??
  new PrismaClient({
    errorFormat: 'minimal', // Never expose full error details
  });

if (process.env['NODE_ENV'] !== 'production') {
  globalThis.__prisma = prisma;
}
