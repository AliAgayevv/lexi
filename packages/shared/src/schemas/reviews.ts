import { z } from 'zod';
import { RATINGS, REVIEW_FORMATS, REVIEW_SOURCES } from '../enums.js';
import { IsoDateTimeSchema } from './common.js';
import { TodayResponseSchema } from './session.js';

export const ReviewBodySchema = z.object({
  wordId: z.string().min(1).max(64),
  rating: z.enum(RATINGS),
  format: z.enum(REVIEW_FORMATS),
  /** INTRO_RECALL is logged by POST /api/session/introduce only. */
  source: z.enum(REVIEW_SOURCES).exclude(['INTRO_RECALL']),
  responseMs: z.number().int().min(0).max(3_600_000).optional(),
  typedAnswer: z.string().max(200).optional(),
  /** The user pressed "I was right" over the auto-check. */
  overridden: z.boolean().optional(),
});
export type ReviewBody = z.infer<typeof ReviewBodySchema>;

export const ReviewResultSchema = z.object({
  /** Whether this rating updated the FSRS schedule (only the first rating of the day does). */
  scheduled: z.boolean(),
  graduated: z.boolean(),
  nextDue: IsoDateTimeSchema,
});
export type ReviewResult = z.infer<typeof ReviewResultSchema>;

export const ReviewResponseSchema = z.object({
  result: ReviewResultSchema,
  /** Updated Today state for session reviews; null for quiz answers. */
  today: TodayResponseSchema.nullable(),
});
export type ReviewResponse = z.infer<typeof ReviewResponseSchema>;
