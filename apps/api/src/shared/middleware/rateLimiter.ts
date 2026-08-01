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
    // A single page view fans out into several API calls, and a memory with a
    // photo grid issues one media request per image. 100/min was low enough that
    // ordinary browsing exhausted the budget and unrelated actions — including
    // deletes — started failing with a message the UI did not surface.
    //
    // Media reads get a larger budget: they are already gated by a signed token
    // bound to a single object, so they are not an unauthenticated attack surface.
    max: (request) => (request.url.startsWith('/dev-media/') ? 600 : 300),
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
    // Prefer the authenticated user, fall back to IP.
    //
    // KNOWN LIMITATION: this plugin's hook runs before the per-module
    // authentication hook, so `request.user` is almost always undefined here and
    // the effective key is the IP. In local development that means every browser
    // tab shares one bucket. Per-user keying requires authentication to move to a
    // global hook, which changes the public-route model and needs its own change.
    keyGenerator: (request) => {
      const user = (request as { user?: { userId: string } }).user;
      return user?.userId ?? request.ip;
    },
  });
}
