import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ERROR_CODES, LoginBodySchema, type ApiError, type MeResponse } from '@lexi/shared';
import { AppError } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  SESSION_COOKIE,
  issueToken,
  passwordMatches,
  sessionCookieOptions,
} from '../services/authService.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    const body: ApiError = {
      error: {
        code: ERROR_CODES.RATE_LIMITED,
        message: 'Too many login attempts. Try again in 15 minutes.',
      },
    };
    res.status(429).json(body);
  },
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const { password } = parse(LoginBodySchema, req.body);
  if (!passwordMatches(password)) {
    throw new AppError(401, ERROR_CODES.INVALID_PASSWORD, 'Wrong password');
  }
  res.cookie(SESSION_COOKIE, await issueToken(), sessionCookieOptions());
  const body: MeResponse = { authenticated: true };
  res.json(body);
});

authRouter.post('/logout', (_req, res) => {
  // clearCookie needs the same attributes (minus maxAge) to match the cookie it removes.
  const { httpOnly, secure, sameSite, path } = sessionCookieOptions();
  res.clearCookie(SESSION_COOKIE, { httpOnly, secure, sameSite, path });
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (_req, res) => {
  const body: MeResponse = { authenticated: true };
  res.json(body);
});
