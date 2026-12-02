import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';

// Auth and error-shape tests need no database: these routes never query it.
let app: Express;
beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('APP_PASSWORD', 'test-password');
  vi.stubEnv('JWT_SECRET', 'x'.repeat(40));
  vi.stubEnv('DATABASE_URL', 'postgresql://invalid:invalid@localhost:1/invalid');
  vi.stubEnv('COOKIE_SECURE', 'true');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  const { createApp } = await import('./app.js');
  app = createApp();
});

describe('auth', () => {
  it('rejects API calls without a session', async () => {
    const res = await request(app).get('/api/session/today');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Please log in' } });
  });

  it('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_PASSWORD');
  });

  it('logs in with an httpOnly, secure, SameSite=Strict cookie that unlocks the API', async () => {
    const res = await request(app).post('/api/auth/login').send({ password: 'test-password' });
    expect(res.status).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/^lexi_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookie.split(';')[0] ?? '');
    expect(me.status).toBe(200);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'lexi_session=abc.def.ghi');
    expect(res.status).toBe(401);
  });
});

describe('errors', () => {
  it('returns the standard shape for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 with details for invalid input', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('password');
  });

  it('sets security headers', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
