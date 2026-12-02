import { schedule, type ScheduledTask } from 'node-cron';
import { logger } from '../lib/logger.js';
import { runQuizTick } from '../services/quizService.js';

/**
 * Runs every minute; the quiz logic itself decides (in the user's timezone, from the
 * current Settings) whether this minute is a quiz time. Settings changes apply immediately.
 */
export function startQuizCron(): ScheduledTask {
  return schedule(
    '* * * * *',
    async () => {
      try {
        await runQuizTick(new Date());
      } catch (err) {
        logger.error({ err }, 'Quiz job failed');
      }
    },
    { name: 'quiz-notifications', noOverlap: true },
  );
}
