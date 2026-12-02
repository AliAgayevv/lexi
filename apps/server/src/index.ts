import { createApp } from './app.js';
import { env } from './config/env.js';
import { startQuizCron } from './jobs/quizCron.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { pushConfigured } from './services/pushService.js';
import { aiProvider } from './ai/index.js';

const app = createApp();
const server = app.listen(env.PORT, env.HOST, () => {
  logger.info(
    {
      host: env.HOST,
      port: env.PORT,
      ai: aiProvider ? aiProvider.model : 'off',
      push: pushConfigured ? 'on' : 'off',
    },
    'Lexi server listening',
  );
});
const cron = startQuizCron();

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down');
  await cron.stop();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
