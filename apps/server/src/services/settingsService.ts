import type { Settings, UpdateSettingsBody } from '@lexi/shared';
import { env } from '../config/env.js';
import { prisma, type SettingsRow } from '../lib/prisma.js';
import type { QuietHours } from '../domain/dates.js';

const SETTINGS_ID = 1;

function toSettings(row: SettingsRow): Settings {
  return {
    newWordsPerDay: row.newWordsPerDay,
    quizTimes: row.quizTimes,
    timezone: row.timezone,
    dailyAiCallLimit: row.dailyAiCallLimit,
    quietHoursStart: row.quietHoursStart,
    quietHoursEnd: row.quietHoursEnd,
    dailySuggestLimit: row.dailySuggestLimit,
    nativeLanguage: row.nativeLanguage,
    suggestTranslation: row.suggestTranslation,
    introRecallTarget: row.introRecallTarget,
    leechThreshold: row.leechThreshold,
    queueOrder: row.queueOrder,
    dailyReadingLimit: row.dailyReadingLimit,
  };
}

/** The single settings row, created with defaults on first use. */
export async function getSettings(): Promise<Settings> {
  const row = await prisma.settings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID, timezone: env.DEFAULT_TIMEZONE },
  });
  return toSettings(row);
}

export async function updateSettings(patch: UpdateSettingsBody): Promise<Settings> {
  await getSettings();
  const data = { ...patch, ...(patch.quizTimes ? { quizTimes: [...patch.quizTimes].sort() } : {}) };
  const row = await prisma.settings.update({ where: { id: SETTINGS_ID }, data });
  return toSettings(row);
}

export function quietHoursOf(s: Settings): QuietHours | null {
  return s.quietHoursStart && s.quietHoursEnd
    ? { start: s.quietHoursStart, end: s.quietHoursEnd }
    : null;
}
