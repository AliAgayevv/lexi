import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ERROR_CODES, type ApiError } from '@lexi/shared';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

function body(code: string, message: string, details?: unknown): ApiError {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}

/** 404 for unknown /api routes. */
export const apiNotFound: RequestHandler = (req, res) => {
  res
    .status(404)
    .json(body(ERROR_CODES.NOT_FOUND, `No route for ${req.method} ${req.originalUrl}`));
};

function hasStatus(err: unknown): err is { status: number; type?: string; message?: string } {
  return (
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
  );
}

function prismaCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
    return /^P\d{4}$/.test(err.code) ? err.code : null;
  }
  return null;
}

/** Central error handler: every error leaves as `{ error: { code, message } }`. */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json(body(err.code, err.message, err.details));
    return;
  }
  // body-parser errors (malformed JSON, payload too large)
  if (hasStatus(err) && err.status >= 400 && err.status < 500) {
    const message =
      err.type === 'entity.parse.failed' ? 'Malformed JSON body' : (err.message ?? 'Bad request');
    res.status(err.status).json(body(ERROR_CODES.VALIDATION_ERROR, message));
    return;
  }
  const code = prismaCode(err);
  if (code === 'P2025') {
    res.status(404).json(body(ERROR_CODES.NOT_FOUND, 'Resource not found'));
    return;
  }
  (req.log ?? logger).error({ err }, 'Unhandled error');
  res.status(500).json(body(ERROR_CODES.INTERNAL, 'Something went wrong'));
};
