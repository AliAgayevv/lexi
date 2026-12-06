import {
  ERROR_CODES,
  type IntroduceBody,
  type PracticeResponse,
  type RatingPreviews,
  type ReviewCard,
  type SentenceWord,
  type TodayResponse,
} from '@lexi/shared';
import { AppError, badRequest } from '../lib/errors.js';
import { prisma, type Word } from '../lib/prisma.js';
import { applyBacklogGuard } from '../domain/backlog.js';
import { tokenFrequencyRank } from '@lexi/shared/frequency';
import {
  blanksOneWord,
  buildCloze,
  buildPhraseBlank,
  buildWordCloze,
  type Blank,
} from '../domain/cloze.js';
import { buildCollocationCloze } from '../domain/collocationCloze.js';
import { dayToDb, localDay, startOfLocalDay, startOfNextLocalDay } from '../domain/dates.js';
import { chooseFormat } from '../domain/format.js';
import { orderQueue, pickNewWords } from '../domain/newWords.js';
import { createScheduler, previewRatings, type FsrsScheduler } from '../domain/scheduler.js';
import { buildReviewQueue, deriveSessionStep } from '../domain/reviewQueue.js';
import { getSettings } from './settingsService.js';
import { toWordCard } from './wordService.js';

const schedulerPromise = createScheduler();

/** How far into the queue to look when confusable groups force skips. */
const QUEUE_LOOKAHEAD_FACTOR = 5;

export interface DayContext {
  now: Date;
  timezone: string;
  day: string;
  dayStart: Date;
  dayEnd: Date;
}

export async function dayContext(now = new Date()): Promise<DayContext> {
  const { timezone } = await getSettings();
  return {
    now,
    timezone,
    day: localDay(now, timezone),
    dayStart: startOfLocalDay(now, timezone),
    dayEnd: startOfNextLocalDay(now, timezone),
  };
}

/** Review-eligible cards due before the end of today (NEW cards wait for their sentence task). */
async function dueTodayIds(ctx: DayContext): Promise<string[]> {
  const rows = await prisma.word.findMany({
    where: {
      status: { in: ['LEARNING', 'LEARNED'] },
      state: { not: 'NEW' },
      due: { lt: ctx.dayEnd },
    },
    select: { id: true },
    orderBy: { due: 'asc' },
  });
  return rows.map((r) => r.id);
}

/** Today's session row, created on first access of the day. */
async function getOrCreateSession(ctx: DayContext) {
  const existing = await prisma.dailySession.findUnique({ where: { day: dayToDb(ctx.day) } });
  if (existing) return existing;

  // Introduced on an earlier day and still without a first FSRS rating → sentence task.
  const sentenceWords = await prisma.word.findMany({
    where: { status: 'LEARNING', state: 'NEW', introducedAt: { lt: ctx.dayStart } },
    select: { id: true },
    orderBy: { introducedAt: 'asc' },
  });
  const sentenceIds = new Set(sentenceWords.map((w) => w.id));
  const dueCount = (await dueTodayIds(ctx)).filter((id) => !sentenceIds.has(id)).length;
  const { newWordsPerDay } = await getSettings();
  const backlog = applyBacklogGuard(dueCount, newWordsPerDay);

  return prisma.dailySession.upsert({
    where: { day: dayToDb(ctx.day) },
    update: {},
    create: {
      day: dayToDb(ctx.day),
      sentenceWordIds: [...sentenceIds],
      newWordIds: [],
      newWordsCap: backlog.cap,
      backlogReason: backlog.reason,
    },
  });
}

/** Read-only preview of each rating's due date (shown under the rating buttons). */
function toPreviews(scheduler: FsrsScheduler, word: Word, now: Date): RatingPreviews {
  const p = previewRatings(scheduler, word.id, word, now);
  return {
    AGAIN: p.AGAIN.toISOString(),
    HARD: p.HARD.toISOString(),
    GOOD: p.GOOD.toISOString(),
    EASY: p.EASY.toISOString(),
  };
}

function toReviewCard(
  scheduler: FsrsScheduler,
  word: Word,
  isRetry: boolean,
  now: Date,
): ReviewCard {
  const oneWord = blanksOneWord(word.term, word.entryType);
  const cloze = oneWord
    ? buildWordCloze(word.examples, word.term, tokenFrequencyRank)
    : buildCloze(word.examples, word.term);
  const collocation = buildCollocationCloze(word);
  const format = chooseFormat(word, cloze !== null, collocation !== null);
  const phrase = oneWord ? buildPhraseBlank(word.term, tokenFrequencyRank) : null;
  const withAccepted = (b: Blank, base: string) => ({
    ...b,
    accepted: [...new Set([b.answer, base])],
  });
  return {
    word: toWordCard(word),
    format,
    cloze:
      format === 'CLOZE' && cloze
        ? withAccepted(cloze, oneWord ? (phrase?.answer ?? cloze.answer) : word.term)
        : format === 'COLLOCATION_CLOZE' && collocation
          ? withAccepted(collocation, collocation.base)
          : null,
    phrase: format === 'PRODUCTION' && phrase ? withAccepted(phrase, phrase.answer) : null,
    isRetry,
    // A retry already had today's (scheduling) rating, so rating it again is practice.
    previews: isRetry ? null : toPreviews(scheduler, word, now),
  };
}

function byIdOrder(words: readonly Word[], ids: readonly string[]): Word[] {
  const map = new Map(words.map((w) => [w.id, w]));
  return ids.flatMap((id) => {
    const w = map.get(id);
    return w ? [w] : [];
  });
}

/** Computes the Today screen: current step, its cards and progress. Resumable at any time. */
export async function getToday(now = new Date()): Promise<TodayResponse> {
  const ctx = await dayContext(now);
  let session = await getOrCreateSession(ctx);

  // Words introduced today only have log-only quick-recall ratings; they are not reviews.
  const introducedToday = new Set(session.newWordIds);
  const todaysLogs = (
    await prisma.reviewLog.findMany({
      where: { reviewDay: dayToDb(ctx.day) },
      select: { wordId: true, rating: true, source: true, reviewedAt: true },
    })
  ).filter((l) => !introducedToday.has(l.wordId));

  // Sentence step: words fixed at session start, minus those already rated by a sentence today.
  const sentenceDoneIds = new Set(
    todaysLogs.filter((l) => l.source === 'SENTENCE_TASK').map((l) => l.wordId),
  );
  const sentenceWords = await prisma.word.findMany({
    where: { id: { in: session.sentenceWordIds }, status: { not: 'QUEUED' } },
  });
  const sentenceOrdered = byIdOrder(sentenceWords, session.sentenceWordIds);
  const sentencePending = sentenceOrdered.filter((w) => !sentenceDoneIds.has(w.id));
  const sentencesDone = sentenceWords.length - sentencePending.length;

  // Review step.
  const queue = buildReviewQueue({
    dueToday: await dueTodayIds(ctx),
    todaysLogs,
    excludeIds: new Set(session.sentenceWordIds),
    seed: session.id,
  });
  const reviewsDone = new Set(todaysLogs.filter((l) => l.source === 'SESSION').map((l) => l.wordId))
    .size;

  // New-word step: pick lazily once reviews and sentences are done, so words added
  // during the day still count; re-pick if the queue was empty at the first pick.
  const newDone = await prisma.word.count({ where: { introducedInSessionId: session.id } });
  let pickedWords = byIdOrder(
    await prisma.word.findMany({ where: { id: { in: session.newWordIds }, status: 'QUEUED' } }),
    session.newWordIds,
  );
  const readyForNew = queue.length === 0 && sentencePending.length === 0;
  const needsPick = session.newPickedAt === null || (newDone === 0 && pickedWords.length === 0);
  if (readyForNew && needsPick && session.newWordsCap > 0) {
    const { queueOrder } = await getSettings();
    // FREQUENCY order needs the whole queue; FIFO only looks a little past the cap.
    const candidates = await prisma.word.findMany({
      where: { status: 'QUEUED' },
      orderBy: { queuedAt: 'asc' },
      ...(queueOrder === 'FIFO' ? { take: session.newWordsCap * QUEUE_LOOKAHEAD_FACTOR } : {}),
    });
    pickedWords = pickNewWords(orderQueue(candidates, queueOrder, now), session.newWordsCap);
    session = await prisma.dailySession.update({
      where: { id: session.id },
      data: { newWordIds: pickedWords.map((w) => w.id), newPickedAt: now },
    });
  }

  const queueSize = await prisma.word.count({ where: { status: 'QUEUED' } });
  const newLeft =
    session.newPickedAt === null ? Math.min(session.newWordsCap, queueSize) : pickedWords.length;

  const effectiveStep = deriveSessionStep({
    reviews: queue.length,
    sentences: sentencePending.length,
    newWords: pickedWords.length,
  });

  if (session.step !== effectiveStep) {
    await prisma.dailySession.update({
      where: { id: session.id },
      data: { step: effectiveStep, completedAt: effectiveStep === 'DONE' ? now : null },
    });
  }

  const scheduler = await schedulerPromise;
  let reviews: ReviewCard[] = [];
  if (effectiveStep === 'REVIEWS') {
    const words = await prisma.word.findMany({ where: { id: { in: queue.map((q) => q.wordId) } } });
    const map = new Map(words.map((w) => [w.id, w]));
    reviews = queue.flatMap((item) => {
      const w = map.get(item.wordId);
      return w ? [toReviewCard(scheduler, w, item.isRetry, now)] : [];
    });
  }

  return {
    day: ctx.day,
    step: effectiveStep,
    progress: {
      reviewsDone,
      reviewsLeft: queue.length,
      sentencesDone,
      sentencesLeft: sentencePending.length,
      newDone,
      newLeft,
    },
    backlogNotice: session.backlogReason,
    reviews,
    sentenceWords:
      effectiveStep === 'SENTENCES'
        ? sentenceOrdered.map((w): SentenceWord => {
            const doneToday = sentenceDoneIds.has(w.id);
            return {
              ...toWordCard(w),
              doneToday,
              previews: doneToday ? null : toPreviews(scheduler, w, now),
            };
          })
        : [],
    newWords: effectiveStep === 'NEW_WORDS' ? pickedWords.map(toWordCard) : [],
    queueSize,
  };
}

/**
 * Today's studied words for free practice: sentence-task words, words rated today and words
 * introduced today, in the order they were met. Read-only; practice ratings are never sent.
 */
export async function getPracticeWords(now = new Date()): Promise<PracticeResponse> {
  const ctx = await dayContext(now);
  const reviewDay = dayToDb(ctx.day);
  const session = await prisma.dailySession.findUnique({ where: { day: reviewDay } });
  const logs = await prisma.reviewLog.findMany({
    where: { reviewDay },
    select: { wordId: true },
    orderBy: { reviewedAt: 'asc' },
  });
  const introduced = session
    ? await prisma.word.findMany({
        where: { introducedInSessionId: session.id },
        select: { id: true },
        orderBy: { introducedAt: 'asc' },
      })
    : [];
  const ids = [
    ...new Set([
      ...(session?.sentenceWordIds ?? []),
      ...logs.map((l) => l.wordId),
      ...introduced.map((w) => w.id),
    ]),
  ];
  const words = await prisma.word.findMany({
    where: { id: { in: ids }, status: { not: 'QUEUED' } },
  });
  return { day: ctx.day, words: byIdOrder(words, ids).map(toWordCard) };
}

/**
 * Marks today's new words as introduced after the quick recall round. The round's ratings
 * are logged but do not touch FSRS: the card stays NEW until tomorrow's sentence task.
 */
export async function introduceNewWords(
  body: IntroduceBody,
  now = new Date(),
): Promise<TodayResponse> {
  const ctx = await dayContext(now);
  const session = await prisma.dailySession.findUnique({ where: { day: dayToDb(ctx.day) } });
  if (!session || session.newPickedAt === null) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'There are no new words to introduce right now');
  }
  const pending = await prisma.word.findMany({
    where: { id: { in: session.newWordIds }, status: 'QUEUED' },
    select: { id: true },
  });
  const pendingIds = new Set(pending.map((w) => w.id));
  if (pendingIds.size === 0) return getToday(now);

  const stray = body.attempts.find((a) => !pendingIds.has(a.wordId));
  if (stray) throw badRequest(`Word ${stray.wordId} is not one of today's new words`);
  const missing = [...pendingIds].filter((id) => !body.attempts.some((a) => a.wordId === id));
  if (missing.length > 0) throw badRequest('Every new word needs a recall attempt');

  const reviewDay = dayToDb(ctx.day);
  await prisma.$transaction([
    prisma.reviewLog.createMany({
      data: body.attempts.map((a, i) => ({
        wordId: a.wordId,
        rating: a.rating,
        format: 'RECOGNITION' as const,
        source: 'SESSION' as const,
        responseMs: a.responseMs ?? null,
        // Keep attempt order stable even when they share a timestamp.
        reviewedAt: new Date(now.getTime() - (body.attempts.length - i)),
        reviewDay,
        scheduled: false,
        sessionId: session.id,
      })),
    }),
    prisma.word.updateMany({
      where: { id: { in: [...pendingIds] }, status: 'QUEUED' },
      data: { status: 'LEARNING', introducedAt: now, introducedInSessionId: session.id, due: now },
    }),
  ]);
  return getToday(now);
}
