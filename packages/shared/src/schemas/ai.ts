import { z } from 'zod';
import { RATINGS, SENTENCE_MODES, VERDICTS } from '../enums.js';
import { TodayResponseSchema } from './session.js';

/**
 * The JSON the model must return. Kept free of length constraints because it is also
 * sent to the API as the structured-output schema; limits are enforced separately.
 */
export const SentenceFeedbackSchema = z.object({
  verdict: z.enum(VERDICTS),
  correctedText: z.string(),
  explanation: z.string(),
  perWord: z.array(
    z.object({
      term: z.string(),
      verdict: z.enum(VERDICTS),
      note: z.string(),
    }),
  ),
});
export type SentenceFeedback = z.infer<typeof SentenceFeedbackSchema>;

export const SentenceFeedbackBodySchema = z.object({
  wordIds: z.array(z.string().min(1).max(64)).min(1).max(20),
  text: z.string().trim().min(3, 'Write a sentence first').max(2000),
  mode: z.enum(SENTENCE_MODES).default('PER_WORD'),
});
export type SentenceFeedbackBody = z.input<typeof SentenceFeedbackBodySchema>;

export const FEEDBACK_UNAVAILABLE_REASONS = ['LIMIT', 'ERROR', 'NOT_CONFIGURED'] as const;

export const SentenceFeedbackResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('OK'),
    attemptId: z.string(),
    feedback: SentenceFeedbackSchema,
    /** FSRS rating logged per word id, derived from the per-word verdict. */
    ratings: z.record(z.string(), z.enum(RATINGS)),
    today: TodayResponseSchema,
  }),
  z.object({
    status: z.literal('UNAVAILABLE'),
    attemptId: z.string(),
    reason: z.enum(FEEDBACK_UNAVAILABLE_REASONS),
    message: z.string(),
    today: TodayResponseSchema,
  }),
]);
export type SentenceFeedbackResponse = z.infer<typeof SentenceFeedbackResponseSchema>;
