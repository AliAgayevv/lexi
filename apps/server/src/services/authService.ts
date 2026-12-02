import { createHash, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'lexi_session';
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const key = new TextEncoder().encode(env.JWT_SECRET);
const SUBJECT = 'owner';

/** Constant-time password check. Hashing first makes both buffers the same length. */
export function passwordMatches(input: string): boolean {
  const a = createHash('sha256').update(input, 'utf8').digest();
  const b = createHash('sha256').update(env.APP_PASSWORD, 'utf8').digest();
  return timingSafeEqual(a, b);
}

export function issueToken(): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(SUBJECT)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(key);
}

export async function isValidToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], subject: SUBJECT });
    return payload.sub === SUBJECT;
  } catch {
    return false;
  }
}

export const sessionCookieOptions = () =>
  ({
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  }) as const;
