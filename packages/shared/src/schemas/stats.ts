import { z } from 'zod';

export const RetentionResponseSchema = z.object({
  windowDays: z.number().int(),
  /** Qualifying reviews in the window. */
  reviews: z.number().int(),
  passed: z.number().int(),
  /** 0–1, or null when there are fewer than 30 reviews ("Not enough data yet"). */
  retention: z.number().nullable(),
  /** FSRS desired retention (0–1). */
  target: z.number(),
});
export type RetentionResponse = z.infer<typeof RetentionResponseSchema>;

export const NewWordSuggestionSchema = z.object({
  direction: z.enum(['RAISE', 'LOWER']),
  from: z.number().int(),
  to: z.number().int(),
  minutes: z.number().int(),
  retentionPercent: z.number().int().nullable(),
  message: z.string(),
});

export const NewWordSuggestionActionBodySchema = z.discriminatedUnion('action', [
  /** Sets newWordsPerDay to the suggested value and hides the suggestion for 7 days. */
  z.object({ action: z.literal('APPLY'), newWordsPerDay: z.number().int().min(0).max(30) }),
  /** "Not now": hides it for 7 days. */
  z.object({ action: z.literal('SNOOZE') }),
]);
export type NewWordSuggestionActionBody = z.infer<typeof NewWordSuggestionActionBodySchema>;
