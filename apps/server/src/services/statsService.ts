import {
  RETENTION_WINDOW_DAYS,
  STUDY_TIME_WINDOW_DAYS,
  SUGGESTION_SNOOZE_DAYS,
  averageStudyMinutes,
  suggestNewWordsPerDay,
  trueRetention,
  type NewWordSuggestionActionBody,
  type RetentionResponse,
  type TodayResponse,
} from '@lexi/shared';
import { prisma } from '../lib/prisma.js';
import { addDays, dayToDb, dbToDay } from '../domain/dates.js';
import { createScheduler, desiredRetention } from '../domain/scheduler.js';
import { dayContext, getToday } from './sessionService.js';
import { getSettings, updateSettings } from './settingsService.js';

const schedulerPromise = createScheduler();
const DAY_MS = 86_400_000;

export async function retentionTarget(): Promise<number> {
  return desiredRetention(await schedulerPromise);
}

/** GET /api/stats/retention — true retention over the last 30 local days. */
export async function getRetention(now = new Date()): Promise<RetentionResponse> {
  const ctx = await dayContext(now);
  const fromDay = addDays(ctx.day, -(RETENTION_WINDOW_DAYS - 1));
  const logs = await prisma.reviewLog.findMany({
    where: { reviewDay: { gte: dayToDb(fromDay), lte: dayToDb(ctx.day) } },
    select: { wordId: true, rating: true, source: true, reviewDay: true, reviewedAt: true },
  });
  const before = await prisma.reviewLog.groupBy({
    by: ['wordId'],
    where: {
      wordId: { in: [...new Set(logs.map((l) => l.wordId))] },
      reviewDay: { lt: dayToDb(fromDay) },
    },
    _max: { reviewDay: true },
  });
  const lastDayBefore = new Map(
    before.flatMap((b) =>
      b._max.reviewDay ? [[b.wordId, dbToDay(b._max.reviewDay)] as const] : [],
    ),
  );
  const result = trueRetention(
    logs.map((l) => ({ ...l, reviewDay: dbToDay(l.reviewDay) })),
    { fromDay, toDay: ctx.day },
    lastDayBefore,
  );
  return { windowDays: RETENTION_WINDOW_DAYS, ...result, target: await retentionTarget() };
}

/** The Done-screen suggestion for new words per day, or null. */
export async function newWordSuggestion(
  now = new Date(),
): Promise<TodayResponse['newWordSuggestion']> {
  const ctx = await dayContext(now);
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return null;
  if (settings.newWordSuggestionSnoozedUntil && settings.newWordSuggestionSnoozedUntil > now) {
    return null;
  }
  const fromDay = addDays(ctx.day, -(STUDY_TIME_WINDOW_DAYS - 1));
  const window = { gte: dayToDb(fromDay), lte: dayToDb(ctx.day) };
  const logs = await prisma.reviewLog.findMany({
    where: { reviewDay: window },
    select: { reviewDay: true, responseMs: true },
  });
  const backlogDays = await prisma.dailySession.count({
    where: { day: window, backlogReason: { not: null } },
  });
  const retention = await getRetention(now);
  return suggestNewWordsPerDay({
    averageMinutes: averageStudyMinutes(
      logs.map((l) => ({ ...l, reviewDay: dbToDay(l.reviewDay) })),
    ),
    retention: retention.retention,
    target: retention.target,
    backlogGuardActive: backlogDays > 0,
    newWordsPerDay: settings.newWordsPerDay,
    snoozedUntil: settings.newWordSuggestionSnoozedUntil,
    now,
  });
}

/**
 * POST /api/session/new-word-suggestion. "Apply" sets newWordsPerDay; both actions hide the
 * suggestion for 7 days, so the new value gets a week before it is judged again.
 */
export async function actOnNewWordSuggestion(
  body: NewWordSuggestionActionBody,
  now = new Date(),
): Promise<TodayResponse> {
  await getSettings();
  if (body.action === 'APPLY') await updateSettings({ newWordsPerDay: body.newWordsPerDay });
  await prisma.settings.update({
    where: { id: 1 },
    data: {
      newWordSuggestionSnoozedUntil: new Date(now.getTime() + SUGGESTION_SNOOZE_DAYS * DAY_MS),
    },
  });
  return getToday(now);
}
