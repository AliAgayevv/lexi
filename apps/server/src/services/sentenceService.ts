import {
  normalizeTerm,
  type Rating,
  type SentenceFeedbackBody,
  type SentenceFeedbackResponse,
  type SentenceMode,
} from '@lexi/shared';
import { aiProvider } from '../ai/index.js';
import type { SentenceFeedbackResult } from '../ai/AiProvider.js';
import { AppError, badRequest } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { dayToDb } from '../domain/dates.js';
import { perWordRatings } from '../domain/sentence.js';
import { recordReview } from './reviewService.js';
import { dayContext, getToday } from './sessionService.js';
import { getSettings } from './settingsService.js';

const UNAVAILABLE_MESSAGE =
  'Feedback unavailable — your sentence was saved. Rate yourself instead.';

/** AI calls made today (retries included), for the daily limit. */
export async function aiCallsOn(day: string): Promise<number> {
  const agg = await prisma.sentenceAttempt.aggregate({
    where: { day: dayToDb(day) },
    _sum: { aiCalls: true },
  });
  return agg._sum.aiCalls ?? 0;
}

/**
 * POST /api/ai/sentence-feedback: asks the AI to judge the sentence, stores the attempt with
 * token usage, and logs one SENTENCE review per word with the rating derived from that word's
 * own verdict. If feedback is unavailable (limit, error, no key) the attempt is still stored
 * and the client asks the user to rate themselves.
 */
export async function sentenceFeedback(
  body: { wordIds: string[]; text: string; mode: SentenceMode },
  now = new Date(),
): Promise<SentenceFeedbackResponse> {
  const wordIds = [...new Set(body.wordIds)];
  const words = await prisma.word.findMany({ where: { id: { in: wordIds } } });
  if (words.length !== wordIds.length) throw badRequest('Unknown word id');
  if (words.some((w) => w.status === 'QUEUED')) {
    throw new AppError(409, 'CONFLICT', 'Sentences are written for words already introduced');
  }
  const ordered = wordIds
    .map((id) => words.find((w) => w.id === id))
    .filter((w) => w !== undefined);

  const ctx = await dayContext(now);
  const settings = await getSettings();
  const used = await aiCallsOn(ctx.day);
  const remaining = settings.dailyAiCallLimit - used;

  let result: SentenceFeedbackResult | null = null;
  let reason: 'LIMIT' | 'ERROR' | 'NOT_CONFIGURED' | null = null;
  if (!aiProvider) reason = 'NOT_CONFIGURED';
  else if (remaining <= 0) reason = 'LIMIT';
  else {
    result = await aiProvider.sentenceFeedback(
      {
        words: ordered.map((w) => ({
          term: w.term,
          definition: w.definition,
          partOfSpeech: w.partOfSpeech,
        })),
        text: body.text,
        mode: body.mode,
      },
      {
        maxAttempts: Math.min(2, remaining),
        isAcceptable: (fb) => perWordRatings(fb, ordered) !== null,
      },
    );
    if (!result.ok) reason = 'ERROR';
  }

  const feedback = result?.ok ? result.feedback : null;
  const ratings = feedback ? perWordRatings(feedback, ordered) : null;
  const perWordByTerm = new Map(feedback?.perWord.map((p) => [normalizeTerm(p.term), p]) ?? []);
  const perWordFor = (term: string) =>
    perWordByTerm.get(normalizeTerm(term)) ??
    (ordered.length === 1 && feedback?.perWord.length === 1 ? feedback.perWord[0] : undefined);

  const attempt = await prisma.sentenceAttempt.create({
    data: {
      mode: body.mode,
      text: body.text,
      day: dayToDb(ctx.day),
      verdict: feedback?.verdict ?? null,
      correctedText: feedback?.correctedText ?? null,
      explanation: feedback?.explanation ?? null,
      model: result?.model ?? null,
      inputTokens: result?.inputTokens ?? 0,
      outputTokens: result?.outputTokens ?? 0,
      aiCalls: result?.calls ?? 0,
      errorCode: result && !result.ok ? result.errorCode : reason,
      words: {
        create: ordered.map((w) => {
          const item = perWordFor(w.term);
          return { wordId: w.id, verdict: item?.verdict ?? null, note: item?.note ?? null };
        }),
      },
    },
  });

  if (!feedback || !ratings) {
    return {
      status: 'UNAVAILABLE',
      attemptId: attempt.id,
      reason: reason ?? 'ERROR',
      message:
        reason === 'LIMIT'
          ? "Today's AI feedback limit is reached — your sentence was saved. Rate yourself instead."
          : UNAVAILABLE_MESSAGE,
      today: await getToday(now),
    };
  }

  const ratingRecord: Record<string, Rating> = {};
  for (const word of ordered) {
    const rating = ratings.get(word.id);
    if (!rating) continue;
    ratingRecord[word.id] = rating;
    await recordReview(
      {
        wordId: word.id,
        rating,
        format: 'SENTENCE',
        source: 'SENTENCE_TASK',
        sentenceAttemptId: attempt.id,
      },
      ctx,
    );
  }

  return {
    status: 'OK',
    attemptId: attempt.id,
    feedback,
    ratings: ratingRecord,
    today: await getToday(now),
  };
}

export type { SentenceFeedbackBody };
