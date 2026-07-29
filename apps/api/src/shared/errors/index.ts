/**
 * Application Error Classes
 *
 * Never expose internal error details to API consumers.
 * Error messages here are generic and safe for client consumption.
 * Internal details are logged server-side only.
 */

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super('NOT_FOUND', `${resource} not found`, 404);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super('UNAUTHORIZED', 'Authentication required', 401);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super('FORBIDDEN', 'Access denied', 403);
    this.name = 'ForbiddenError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message, 400);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends AppError {
  constructor(resource: string) {
    super('CONFLICT', `${resource} already exists`, 409);
    this.name = 'ConflictError';
  }
}

export class MediaProcessingError extends AppError {
  constructor() {
    super('MEDIA_PROCESSING_ERROR', 'Media could not be processed. Please try again.', 422);
    this.name = 'MediaProcessingError';
  }
}

export class StorageError extends AppError {
  constructor() {
    super('STORAGE_ERROR', 'Storage operation failed. Please try again.', 503);
    this.name = 'StorageError';
  }
}

export class RateLimitError extends AppError {
  constructor() {
    super('RATE_LIMIT_EXCEEDED', 'Too many requests. Please slow down.', 429);
    this.name = 'RateLimitError';
  }
}

export class AgeLockError extends AppError {
  constructor() {
    super('AGE_LOCKED', 'This memory is sealed and cannot be accessed yet.', 403);
    this.name = 'AgeLockError';
  }
}

export class BereavementModeError extends AppError {
  constructor() {
    super(
      'BEREAVEMENT_MODE',
      'This vault is in bereavement mode. Guardian approval required.',
      403
    );
    this.name = 'BereavementModeError';
  }
}
