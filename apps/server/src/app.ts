import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { requireAuth } from './middleware/auth.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { pushRouter } from './routes/push.js';
import { quizRouter } from './routes/quiz.js';
import { readingRouter } from './routes/reading.js';
import { reviewsRouter } from './routes/reviews.js';
import { sessionRouter } from './routes/session.js';
import { settingsRouter } from './routes/settings.js';
import { statsRouter } from './routes/stats.js';
import { usageRouter } from './routes/usage.js';
import { wordsRouter } from './routes/words.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** apps/client/dist — same relative path from src/ (tsx) and dist/ (node). */
const clientDist = path.resolve(here, '../../client/dist');

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  // Behind one reverse proxy (Caddy/nginx) in production: trust its X-Forwarded-* headers.
  app.set('trust proxy', 1);

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => !req.url?.startsWith('/api') },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'worker-src': ["'self'"],
          'manifest-src': ["'self'"],
          'connect-src': ["'self'"],
          // Word pronunciations from the dictionary (some of its audio URLs point to gstatic).
          'media-src': ["'self'", 'https://api.dictionaryapi.dev', 'https://ssl.gstatic.com'],
          // Only meaningful behind HTTPS; it would break plain-http local testing.
          'upgrade-insecure-requests': env.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/auth', authRouter);
  app.use('/api', requireAuth);
  app.use('/api/words', wordsRouter);
  app.use('/api/session', sessionRouter);
  app.use('/api/reviews', reviewsRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/push', pushRouter);
  app.use('/api/quiz', quizRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/usage', usageRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/reading', readingRouter);
  app.use('/api', apiNotFound);

  if (env.serveClient) {
    app.use(
      express.static(clientDist, {
        index: false,
        setHeaders: (res, filePath) => {
          const name = path.basename(filePath);
          if (name === 'sw.js' || name === 'index.html' || name.endsWith('.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    // SPA fallback: every other GET serves index.html.
    app.get('/{*splat}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
