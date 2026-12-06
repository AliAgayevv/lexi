import {
  ERROR_CODES,
  isLeechAfter,
  type Rating,
  type ReviewBody,
  type ReviewFormat,
  type ReviewResponse,
  type ReviewResult,
  type ReviewSource,
} from '@lexi/shared';
import { AppError, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { dayToDb, dbToDay } from '../domain/dates.js';
import { shouldGraduate } from '../domain/graduation.js';
import { applyRating, createScheduler, type CardFields } from '../domain/scheduler.js';
import { dayContext, getToday, type DayContext } from './sessionService.js';
import { getSettings } from './settingsService.js';

const schedulerPromise = createScheduler();

export interface RecordReviewInput {
  wordId: string;
  rating: Rating;
  format: ReviewFormat;
  source: ReviewSource;
  responseMs?: number | undefined;
  typedAnswer?: string | undefined;
  overridden?: boolean | undefined;
  sentenceAttemptId?: string | undefined;
}

/**
 * Logs one rating and, if it is the first scheduling rating of the day, applies it to the
 * word's FSRS card and checks graduation. Quiz answers are logged only.
 */
export async function recordReview(
  input: RecordReviewInput,
  ctx: DayContext,
): Promise<ReviewResult> {
  const scheduler = await schedulerPromise;
  const reviewDay = dayToDb(ctx.day);
  const { leechThreshold } = await getSettings();

  return prisma.$transaction(async (tx) => {
    const word = await tx.word.findUnique({ where: { id: input.wordId } });
    if (!word) throw notFound('Word');
    if (word.status === 'QUEUED') {
      throw new AppError(409, ERROR_CODES.CONFLICT, 'This word has not been introduced yet');
    }

    const alreadyScheduled =
      (await tx.reviewLog.count({ where: { wordId: word.id, reviewDay, scheduled: true } })) > 0;
    const scheduled = input.source !== 'QUIZ_NOTIFICATION' && !alreadyScheduled;
    const session = await tx.dailySession.findUnique({
      where: { day: reviewDay },
      select: { id: true },
    });

    await tx.reviewLog.create({
      data: {
        wordId: word.id,
        rating: input.rating,
        format: input.format,
        source: input.source,
        responseMs: input.responseMs ?? null,
        typedAnswer: input.typedAnswer ?? null,
        overridden: input.overridden ?? false,
        reviewedAt: ctx.now,
        reviewDay,
        scheduled,
        sessionId: session?.id ?? null,
        sentenceAttemptId: input.sentenceAttemptId ?? null,
      },
    });

    if (input.source === 'QUIZ_NOTIFICATION') {
      await tx.quizPush.updateMany({
        where: { wordId: word.id, answeredAt: null },
        data: { answeredAt: ctx.now },
      });
    }

    if (!scheduled) {
      return { scheduled: false, graduated: false, nextDue: word.due.toISOString() };
    }

    const next: CardFields = applyRating(scheduler, word.id, word, input.rating, ctx.now);
    const logs = await tx.reviewLog.findMany({
      where: { wordId: word.id },
      select: { rating: true, reviewDay: true, scheduled: true, source: true, reviewedAt: true },
    });
    const graduated = shouldGraduate(
      word.status,
      logs.map((l) => ({ ...l, reviewDay: dbToDay(l.reviewDay) })),
      word.introducedAt,
    );

    await tx.word.update({
      where: { id: word.id },
      data: {
        ...next,
        // Leech status only follows lapses; the FSRS schedule itself is unchanged.
        isLeech: isLeechAfter(word.isLeech, next.lapses, leechThreshold),
        ...(graduated ? { status: 'LEARNED', learnedAt: ctx.now } : {}),
      },
    });
    return { scheduled: true, graduated, nextDue: next.due.toISOString() };
  });
}

/** POST /api/reviews */
export async function submitReview(body: ReviewBody, now = new Date()): Promise<ReviewResponse> {
  const ctx = await dayContext(now);
  const result = await recordReview(body, ctx);
  const today = body.source === 'QUIZ_NOTIFICATION' ? null : await getToday(now);
  return { result, today };
}
