import type { Rating, ReviewSource } from '../enums.js';

export const RETENTION_WINDOW_DAYS = 30;
/** Below this many qualifying reviews the card says "Not enough data yet". */
export const RETENTION_MIN_REVIEWS = 30;

const RETENTION_SOURCES: ReadonlySet<ReviewSource> = new Set(['SESSION', 'SENTENCE_TASK']);

export interface RetentionLog {
  wordId: string;
  rating: Rating;
  source: ReviewSource;
  /** Local day "YYYY-MM-DD". */
  reviewDay: string;
  reviewedAt: Date;
}

export interface RetentionResult {
  /** Qualifying reviews in the window. */
  reviews: number;
  /** Of those, rated Hard / Good / Easy. */
  passed: number;
  /** passed / reviews, or null when there are fewer than 30 reviews. */
  retention: number | null;
}

/**
 * True retention: how often a word was remembered when it came back after at least a day.
 *
 * Counts, per word and day in [fromDay, toDay], only the first SESSION or SENTENCE_TASK
 * rating, and only if the word's previous review of any kind (from `logs`, or
 * `lastDayBefore` = its last review day before the window) was at least a day earlier.
 * Quiz answers and the introduction-day recall round never count themselves (but are
 * previous reviews); same-day retries and practice are not first ratings. Retention is the
 * share not rated Again.
 */
export function trueRetention(
  logs: readonly RetentionLog[],
  window: { fromDay: string; toDay: string },
  lastDayBefore: ReadonlyMap<string, string> = new Map(),
): RetentionResult {
  const sorted = [...logs].sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
  const lastDay = new Map(lastDayBefore);
  const counted = new Set<string>();
  let reviews = 0;
  let passed = 0;
  for (const log of sorted) {
    const previous = lastDay.get(log.wordId);
    const key = `${log.wordId}|${log.reviewDay}`;
    const inWindow = log.reviewDay >= window.fromDay && log.reviewDay <= window.toDay;
    if (
      inWindow &&
      RETENTION_SOURCES.has(log.source) &&
      !counted.has(key) &&
      previous !== undefined &&
      previous < log.reviewDay
    ) {
      counted.add(key);
      reviews += 1;
      if (log.rating !== 'AGAIN') passed += 1;
    }
    // Only the first SESSION / SENTENCE_TASK rating of a day can count.
    if (RETENTION_SOURCES.has(log.source)) counted.add(key);
    if (previous === undefined || previous < log.reviewDay) lastDay.set(log.wordId, log.reviewDay);
  }
  return { reviews, passed, retention: reviews >= RETENTION_MIN_REVIEWS ? passed / reviews : null };
}
