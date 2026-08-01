/**
 * Global Error Handler Middleware
 *
 * SECURITY: Never expose internal error details, stack traces,
 * or system information to API consumers. Log internally only.
 */

import { appendFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors/index.js';
import { logger } from '../logger/index.js';

// Unexpected errors are deliberately opaque to the client, and terminal
// scrollback is easy to lose. In development only, keep a durable copy with the
// stack so a reported requestId can be traced to a real cause.
// Gitignored. Never written when NODE_ENV=production.
const DEV_ERROR_LOG = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..', '..', '..', 'dev-errors.log'
);

function recordDevError(
  error: Error,
  request: FastifyRequest,
  requestId: string
): void {
  if (process.env['NODE_ENV'] === 'production') return;
  try {
    appendFileSync(
      DEV_ERROR_LOG,
      JSON.stringify(
        {
          at: new Date().toISOString(),
          requestId,
          method: request.method,
          path: request.url,
          name: error.name,
          message: error.message,
          stack: error.stack,
          cause: error.cause instanceof Error ? error.cause.message : undefined,
        },
        null,
        2
      ) + '\n'
    );
  } catch {
    // Diagnostics must never break the response.
  }
}

export function errorHandler(
  error: FastifyError | AppError | Error,
  request: FastifyRequest,
  reply: FastifyReply
): void {
  const requestId = request.id as string;

  if (error instanceof AppError) {
    // Known application error — log at warn level, return safe message
    logger.warn('Application error', {
      requestId,
      errorCode: error.code,
      statusCode: error.statusCode,
      path: request.url,
      method: request.method,
    });
    void reply.status(error.statusCode).send({
      success: false,
      error: { code: error.code, message: error.message },
      requestId,
    });
    return;
  }

  // Fastify validation error
  if ((error as FastifyError).validation) {
    logger.warn('Validation error', {
      requestId,
      errorCode: 'VALIDATION_ERROR',
      statusCode: 400,
      path: request.url,
    });
    void reply.status(400).send({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request parameters' },
      requestId,
    });
    return;
  }

  // Fastify raises its own client errors — malformed body, unsupported content
  // type, payload too large — each carrying a 4xx statusCode. Falling through to
  // the generic 500 below reported a caller mistake as a server fault, which is
  // both wrong and actively misleading: it sent us hunting in the service layer
  // for a bug that was in the request. Preserve the status and the error code;
  // keep the message generic so internals stay unexposed.
  const fastifyError = error as FastifyError;
  if (
    typeof fastifyError.statusCode === 'number' &&
    fastifyError.statusCode >= 400 &&
    fastifyError.statusCode < 500
  ) {
    logger.warn('Client request error', {
      requestId,
      errorCode: fastifyError.code ?? 'BAD_REQUEST',
      statusCode: fastifyError.statusCode,
      path: request.url,
      method: request.method,
    });
    void reply.status(fastifyError.statusCode).send({
      success: false,
      error: {
        code: fastifyError.code ?? 'BAD_REQUEST',
        message: 'The request could not be processed as sent.',
      },
      requestId,
    });
    return;
  }

  // Unknown error — log full details internally, return generic message
  recordDevError(error as Error, request, requestId);
  logger.error('Unexpected error', {
    requestId,
    err: error,
    statusCode: 500,
    path: request.url,
    method: request.method,
  });

  void reply.status(500).send({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    requestId,
  });
}
