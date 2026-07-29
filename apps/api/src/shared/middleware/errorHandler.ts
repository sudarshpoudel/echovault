/**
 * Global Error Handler Middleware
 *
 * SECURITY: Never expose internal error details, stack traces,
 * or system information to API consumers. Log internally only.
 */

import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors/index.js';
import { logger } from '../logger/index.js';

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

  // Unknown error — log full details internally, return generic message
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
