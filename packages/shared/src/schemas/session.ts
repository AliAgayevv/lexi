import { z } from 'zod';
import { RATINGS, REVIEW_FORMATS, SESSION_STEPS } from '../enums.js';

/** The parts of a word the study screens show. */
export const WordCardSchema = z.object({
  id: z.string(),
  term: z.string(),
  definition: z.string(),
  examples: z.array(z.string()),
  partOfSpeech: z.string().nullable(),
  notes: z.string().nullable(),
});
export type WordCard = z.infer<typeof WordCardSchema>;

export const ClozeSchema = z.object({
  /** Example sentence with the word replaced by "_____". */
  text: z.string(),
  /** The form that was blanked out (may be inflected, e.g. "hesitated"). */
  answer: z.string(),
});
export type Cloze = z.infer<typeof ClozeSchema>;

export const ReviewCardSchema = z.object({
  word: WordCardSchema,
  format: z.enum(REVIEW_FORMATS),
  cloze: ClozeSchema.nullable(),
  /** True if this card was answered "Again" earlier today and came back. */
  isRetry: z.boolean(),
});
export type ReviewCard = z.infer<typeof ReviewCardSchema>;

export const TodayProgressSchema = z.object({
  reviewsDone: z.number().int(),
  reviewsLeft: z.number().int(),
  sentencesDone: z.number().int(),
  sentencesLeft: z.number().int(),
  newDone: z.number().int(),
  newLeft: z.number().int(),
});
export type TodayProgress = z.infer<typeof TodayProgressSchema>;

export const TodayResponseSchema = z.object({
  day: z.string(),
  step: z.enum(SESSION_STEPS),
  progress: TodayProgressSchema,
  /** Shown when the backlog guard reduced today's new words. */
  backlogNotice: z.string().nullable(),
  /** Remaining review cards in order; the first is the current one. Empty unless step = REVIEWS. */
  reviews: z.array(ReviewCardSchema),
  /** Words still waiting for a sentence. Empty unless step = SENTENCES. */
  sentenceWords: z.array(WordCardSchema),
  /** Today's new words in order. Empty unless step = NEW_WORDS. */
  newWords: z.array(WordCardSchema),
  queueSize: z.number().int(),
});
export type TodayResponse = z.infer<typeof TodayResponseSchema>;

export const IntroduceBodySchema = z.object({
  /** Every rating given in the quick recall round (repeats included). Not used for FSRS. */
  attempts: z
    .array(
      z.object({
        wordId: z.string().min(1),
        rating: z.enum(RATINGS),
        responseMs: z.number().int().min(0).max(3_600_000).optional(),
      }),
    )
    .min(1)
    .max(200),
});
export type IntroduceBody = z.infer<typeof IntroduceBodySchema>;
