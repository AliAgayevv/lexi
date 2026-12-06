import { z } from 'zod';

/** Consistent error body for every non-2xx API response. */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_PASSWORD: 'INVALID_PASSWORD',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_TERM: 'DUPLICATE_TERM',
  CONFLICT: 'CONFLICT',
  PUSH_NOT_CONFIGURED: 'PUSH_NOT_CONFIGURED',
  SUGGEST_LIMIT: 'SUGGEST_LIMIT',
  READING_LIMIT: 'READING_LIMIT',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  INTERNAL: 'INTERNAL',
} as const;

/** "HH:mm", 24-hour clock. */
export const TimeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');

export const IdParamSchema = z.object({ id: z.string().min(1).max(64) });
export const WordIdParamSchema = z.object({ wordId: z.string().min(1).max(64) });

export const IsoDateTimeSchema = z.iso.datetime();
