import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { z } from 'zod';

// Load the repo-root .env explicitly (works from src/ under tsx and from dist/ under node).
// Variables already set in the process environment take precedence.
config({
  path: process.env.ENV_FILE ?? fileURLToPath(new URL('../../../../.env', import.meta.url)),
  quiet: true,
});

const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const booleanString = z
  .preprocess(emptyToUndefined, z.enum(['true', 'false', '1', '0']).optional())
  .transform((v) => (v === undefined ? undefined : v === 'true' || v === '1'));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** Bind address. Keep 127.0.0.1 behind a reverse proxy; 0.0.0.0 exposes the port. */
  HOST: z.string().min(1).default('127.0.0.1'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  SERVE_CLIENT: booleanString,

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  APP_PASSWORD: z.string().min(1, 'APP_PASSWORD is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  COOKIE_SECURE: booleanString,

  ANTHROPIC_API_KEY: optionalString,
  AI_MODEL: z.preprocess(emptyToUndefined, z.string().default('claude-haiku-5-5')),
  AI_INPUT_PRICE_PER_MTOK: z.preprocess(emptyToUndefined, z.coerce.number().min(0).default(0.1)),
  AI_OUTPUT_PRICE_PER_MTOK: z.preprocess(emptyToUndefined, z.coerce.number().min(0).default(0.5)),
  /** Turns all AI features off even with a key set. */
  AI_ENABLED: booleanString,
  AI_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1000).default(20_000)),

  /** Dictionary for suggestions and pronunciation ("none" turns it off). */
  DICTIONARY_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['freedictionary', 'none']).default('freedictionary'),
  ),

  VAPID_PUBLIC_KEY: optionalString,
  VAPID_PRIVATE_KEY: optionalString,
  VAPID_SUBJECT: z.preprocess(emptyToUndefined, z.string().default('mailto:admin@localhost')),

  DEFAULT_TIMEZONE: z.preprocess(emptyToUndefined, z.string().default('Asia/Baku')),
});

export type Env = z.infer<typeof EnvSchema> & { cookieSecure: boolean; serveClient: boolean };

function loadEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    console.error(`Invalid environment configuration:\n${issues.join('\n')}`);
    process.exit(1);
  }
  const e = parsed.data;
  return {
    ...e,
    cookieSecure: e.COOKIE_SECURE ?? e.NODE_ENV === 'production',
    serveClient: e.SERVE_CLIENT ?? false,
  };
}

export const env: Env = loadEnv(process.env);
