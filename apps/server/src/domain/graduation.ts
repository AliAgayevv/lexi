import type { Rating, ReviewSource, WordStatus } from '@lexi/shared';

/** Distinct days with a correct recall needed before a word is labelled LEARNED. */
export const GRADUATION_SUCCESS_DAYS = 3;

export interface GraduationLog {
  rating: Rating;
  /** Local day "YYYY-MM-DD". */
  reviewDay: string;
  scheduled: boolean;
  source: ReviewSource;
  reviewedAt: Date;
}

/**
 * Counts distinct days on which the day's scheduling rating (the first of the day) was
 * GOOD or EASY. Quiz answers and in-session repeats are not scheduling ratings, so they do
 * not count. Logs before `since` (the word's current introduction) are ignored, so a word
 * moved back to the queue starts over.
 */
export function countSuccessDays(logs: readonly GraduationLog[], since: Date | null): number {
  const days = new Set<string>();
  for (const log of logs) {
    if (!log.scheduled || log.source === 'QUIZ_NOTIFICATION') continue;
    if (since && log.reviewedAt < since) continue;
    if (log.rating === 'GOOD' || log.rating === 'EASY') days.add(log.reviewDay);
  }
  return days.size;
}

/** A LEARNING word graduates once it has correct recalls on 3+ distinct days. */
export function shouldGraduate(
  status: WordStatus,
  logs: readonly GraduationLog[],
  introducedAt: Date | null,
): boolean {
  return status === 'LEARNING' && countSuccessDays(logs, introducedAt) >= GRADUATION_SUCCESS_DAYS;
}
