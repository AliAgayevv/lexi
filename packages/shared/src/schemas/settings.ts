import { z } from 'zod';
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
});
export type Settings = z.infer<typeof SettingsSchema>;

export const UpdateSettingsBodySchema = SettingsSchema.partial();
export type UpdateSettingsBody = z.infer<typeof UpdateSettingsBodySchema>;

export const SettingsResponseSchema = z.object({
  settings: SettingsSchema,
  /** VAPID public key for PushManager.subscribe; null if push is not configured. */
  vapidPublicKey: z.string().nullable(),
  aiConfigured: z.boolean(),
});
export type SettingsResponse = z.infer<typeof SettingsResponseSchema>;
