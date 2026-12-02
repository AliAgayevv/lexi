import type { PushPayload, QuizResponse } from '@lexi/shared';
import { logger } from '../lib/logger.js';
import { isUniqueViolation, prisma } from '../lib/prisma.js';
import { matchQuizSlot } from '../domain/dates.js';
import { QUIZ_DUE_SOON_HOURS, QUIZ_RECENT_INTRO_DAYS, pickQuizWord } from '../domain/quiz.js';
import { notFound } from '../lib/errors.js';
import { pushConfigured, sendToAll, subscriptionCount } from './pushService.js';
import { getSettings, quietHoursOf } from './settingsService.js';
import { toWordCard } from './wordService.js';

/** GET /api/quiz/:wordId — the single card behind a notification. */
export async function getQuizWord(wordId: string): Promise<QuizResponse> {
  const word = await prisma.word.findUnique({ where: { id: wordId } });
  if (!word || word.status === 'QUEUED') throw notFound('Word');
  return { word: toWordCard(word) };
}

/**
 * Called every minute by the cron job. At a configured quiz time (user timezone, outside
 * quiet hours) it sends one recognition question about a recent or soon-due word. The slot
 * is recorded with a unique key first, so a slot is never sent twice.
 */
export async function runQuizTick(now = new Date()): Promise<'sent' | 'skipped'> {
  if (!pushConfigured) return 'skipped';
  const settings = await getSettings();
  const slot = matchQuizSlot(now, settings.timezone, settings.quizTimes, quietHoursOf(settings));
  if (!slot) return 'skipped';
  if ((await subscriptionCount()) === 0) return 'skipped';

  const candidates = await prisma.word.findMany({
    where: {
      status: { not: 'QUEUED' },
      OR: [
        { introducedAt: { gte: new Date(now.getTime() - QUIZ_RECENT_INTRO_DAYS * 86_400_000) } },
        { due: { lte: new Date(now.getTime() + QUIZ_DUE_SOON_HOURS * 3_600_000) } },
      ],
    },
    select: { id: true, status: true, introducedAt: true, due: true, term: true },
  });
  const recent = await prisma.quizPush.findMany({
    where: { sentAt: { gte: new Date(now.getTime() - 86_400_000) } },
    select: { wordId: true },
  });
  const wordId = pickQuizWord(candidates, new Set(recent.map((r) => r.wordId)), now);
  const word = candidates.find((c) => c.id === wordId);
  if (!word) return 'skipped';

  try {
    await prisma.quizPush.create({ data: { slot, wordId: word.id, sentAt: now } });
  } catch (error) {
    if (isUniqueViolation(error)) return 'skipped';
    throw error;
  }

  const payload: PushPayload = {
    title: 'Lexi',
    body: `What does “${word.term}” mean?`,
    url: `/quiz/${word.id}`,
    tag: 'lexi-quiz',
  };
  const delivered = await sendToAll(payload);
  logger.info({ slot, delivered }, 'Quiz notification sent');
  return 'sent';
}
