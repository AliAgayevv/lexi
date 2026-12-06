import { z } from 'zod';
import { ENTRY_TYPES, REVIEW_FORMATS, SESSION_STEPS, SOURCE_TYPES } from '../enums.js';
import { IsoDateTimeSchema } from './common.js';
import { NewWordSuggestionSchema } from './stats.js';

/** The parts of a word the study screens show. */
export const WordCardSchema = z.object({
  id: z.string(),
  term: z.string(),
  definition: z.string(),
  examples: z.array(z.string()),
  partOfSpeech: z.string().nullable(),
  notes: z.string().nullable(),
  /** Native-language meaning; the study screens show it only after the answer. */
  translation: z.string().nullable(),
  phonetic: z.string().nullable(),
  audioUrl: z.string().nullable(),
  entryType: z.enum(ENTRY_TYPES),
  /** IDIOM only. */
  origin: z.string().nullable(),
  collocations: z.array(z.string()),
  /** May quote the native language: only after the answer, like `translation`. */
  collocationNote: z.string().nullable(),
  sourceType: z.enum(SOURCE_TYPES).nullable(),
  sourceTitle: z.string().nullable(),
  /** Contains the word: only after the answer. */
  contextSentence: z.string().nullable(),
  /** Set only while the word is a leech; only after the answer. */
  mnemonic: z.string().nullable(),
});
export type WordCard = z.infer<typeof WordCardSchema>;

export const ClozeSchema = z.object({
  /** Example sentence (or the phrase itself) with one part replaced by "_____". */
  text: z.string(),
  /** The form that was blanked out (may be inflected, e.g. "hesitated"). */
  answer: z.string(),
  /** Every typed answer that counts as correct (the blanked form and its base form). */
  accepted: z.array(z.string()).min(1),
});
export type Cloze = z.infer<typeof ClozeSchema>;

/** When the card would be due again for each rating, if rated now (FSRS preview). */
export const RatingPreviewsSchema = z.object({
  AGAIN: IsoDateTimeSchema,
  HARD: IsoDateTimeSchema,
  GOOD: IsoDateTimeSchema,
  EASY: IsoDateTimeSchema,
});
export type RatingPreviews = z.infer<typeof RatingPreviewsSchema>;

export const ReviewCardSchema = z.object({
  word: WordCardSchema,
  format: z.enum(REVIEW_FORMATS),
  /** CLOZE and COLLOCATION_CLOZE: the sentence with its blank. */
  cloze: ClozeSchema.nullable(),
  /**
   * PRODUCTION of a collocation or idiom: the phrase with its most distinctive word blanked
   * ("learn the _____"); the user types only that word.
   */
  phrase: ClozeSchema.nullable(),
  /** True if this card was answered "Again" earlier today and came back. */
  isRetry: z.boolean(),
  /**
   * Due date per rating. Null when the card already had its first rating today: further
   * ratings are practice and do not change the schedule.
   */
  previews: RatingPreviewsSchema.nullable(),
  /**
   * For leeches, after the answer: BANNER = "add a memory hint?", EDIT_HINT = "Hint not
   * helping? Edit it". Null otherwise.
   */
  leech: z.enum(['BANNER', 'EDIT_HINT']).nullable(),
});
export type ReviewCard = z.infer<typeof ReviewCardSchema>;

/** A word of today's sentence task. */
export const SentenceWordSchema = WordCardSchema.extend({
  /** Already has a sentence-task rating today. */
  doneToday: z.boolean(),
  /** Due date per rating for its first (scheduling) sentence; null once done today. */
  previews: RatingPreviewsSchema.nullable(),
});
export type SentenceWord = z.infer<typeof SentenceWordSchema>;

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
  /** DONE only: a suggested change to new words per day (never applied automatically). */
  newWordSuggestion: NewWordSuggestionSchema.nullable(),
  /** Correct answers each new word needs in the quick recall round (Settings). */
  introRecallTarget: z.number().int().min(1).max(4),
  /** Remaining review cards in order; the first is the current one. Empty unless step = REVIEWS. */
  reviews: z.array(ReviewCardSchema),
  /** All of today's sentence-task words in order, done ones flagged. Empty unless step = SENTENCES. */
  sentenceWords: z.array(SentenceWordSchema),
  /** Today's new words in order. Empty unless step = NEW_WORDS. */
  newWords: z.array(WordCardSchema),
  queueSize: z.number().int(),
});
export type TodayResponse = z.infer<typeof TodayResponseSchema>;

export const IntroduceBodySchema = z.object({
  /** Every answer in the quick recall round (repeats included, ≤ 4 per word). Never FSRS. */
  attempts: z
    .array(
      z.object({
        wordId: z.string().min(1),
        /** "Knew it" = GOOD, "Not yet" = AGAIN. */
        rating: z.enum(['GOOD', 'AGAIN']),
        responseMs: z.number().int().min(0).max(3_600_000).optional(),
      }),
    )
    .min(1)
    .max(200),
});
export type IntroduceBody = z.infer<typeof IntroduceBodySchema>;

/**
 * Every word studied today (reviews, sentences, new words) for free practice. Practice is
 * client-only: it never logs a rating or touches the FSRS schedule, so it can be repeated.
 */
export const PracticeResponseSchema = z.object({
  day: z.string(),
  words: z.array(WordCardSchema),
});
export type PracticeResponse = z.infer<typeof PracticeResponseSchema>;
