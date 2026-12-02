import type { RequestHandler } from 'express';
import { ERROR_CODES } from '@lexi/shared';
import { AppError } from '../lib/errors.js';
import { SESSION_COOKIE, isValidToken } from '../services/authService.js';

function readCookie(cookies: unknown): string | null {
  if (typeof cookies !== 'object' || cookies === null) return null;
  const value: unknown = (cookies as Record<string, unknown>)[SESSION_COOKIE];
  return typeof value === 'string' ? value : null;
}

/** Rejects requests without a valid session cookie. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req.cookies);
  if (!token || !(await isValidToken(token))) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'Please log in');
  }
  next();
};
