/**
 * Rate Limiting Middleware
 *
 * Applied per-user and per-IP.
 * Configured conservatively — memory uploads get separate limits
 * from read operations.
 */

import type { FastifyInstance } from 'fastify';
import fastifyRateLimit from '@fastify/rate-limit';

export async function registerRateLimit(app: FastifyInstance): Promise<void> {
  await app.register(fastifyRateLimit, {
    global: true,
    // Default: 100 requests per minute per IP
    max: 100,
    timeWindow: '1 minute',
    // Never expose rate limit internals in error message
    errorResponseBuilder: (request, _context) => ({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down.',
      },
      requestId: request.id,
    }),
    // Use authenticated user ID if available, fall back to IP
    keyGenerator: (request) => {
      const user = (request as { user?: { userId: string } }).user;
      return user?.userId ?? request.ip;
    },
  });
}
