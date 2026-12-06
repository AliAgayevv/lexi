import { z } from 'zod';
import { QUEUE_ORDERS } from '../enums.js';
import { TimeOfDaySchema } from './common.js';

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const SettingsSchema = z.object({
  newWordsPerDay: z.number().int().min(0).max(30),
  quizTimes: z
    .array(TimeOfDaySchema)
    .max(12)
    .refine((times) => new Set(times).size === times.length, 'Quiz times must be unique'),
  timezone: z.string().min(1).max(64).refine(isValidTimeZone, 'Unknown timezone'),
  dailyAiCallLimit: z.number().int().min(0).max(1000),
  quietHoursStart: TimeOfDaySchema.nullable(),
  quietHoursEnd: TimeOfDaySchema.nullable(),
  /** Word-suggest limit per day, counted in terms. */
  dailySuggestLimit: z.number().int().min(0).max(1000),
  /** ISO 639 code of the optional translation field, e.g. "tr". */
  nativeLanguage: z.string().regex(/^[a-z]{2,3}$/, 'Use a language code like "tr"'),
  suggestTranslation: z.boolean(),
  /** Correct answers each new word needs in the introduction-day recall round. */
  introRecallTarget: z.number().int().min(1).max(4),
  /** Lapses after which a word counts as a leech and offers a memory hint. */
  leechThreshold: z.number().int().min(2).max(20),
  /** Which queued words are introduced next. */
  queueOrder: z.enum(QUEUE_ORDERS),
  /** Mini-reading passages per day, "New text" included. */
  dailyReadingLimit: z.number().int().min(0).max(20),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const UpdateSettingsBodySchema = SettingsSchema.partial();
export type UpdateSettingsBody = z.infer<typeof UpdateSettingsBodySchema>;

export const SettingsResponseSchema = z.object({
  settings: SettingsSchema,
  /** VAPID public key for PushManager.subscribe; null if push is not configured. */
  vapidPublicKey: z.string().nullable(),
  aiConfigured: z.boolean(),
  /** Dictionary used for suggestions and pronunciation; null when turned off. */
  dictionaryProvider: z.enum(['freedictionary']).nullable(),
});
export type SettingsResponse = z.infer<typeof SettingsResponseSchema>;
