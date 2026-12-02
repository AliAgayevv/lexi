export const BACKLOG_SOFT_LIMIT = 50;
export const BACKLOG_HARD_LIMIT = 100;
export const BACKLOG_REDUCED_NEW_WORDS = 3;

export interface BacklogDecision {
  cap: number;
  reason: string | null;
}

/**
 * Limits new words when reviews pile up: more than 50 due → at most 3 new words,
 * more than 100 due → none. Returns the reason to show the user, if any.
 */
export function applyBacklogGuard(dueCount: number, newWordsPerDay: number): BacklogDecision {
  if (dueCount > BACKLOG_HARD_LIMIT && newWordsPerDay > 0) {
    return {
      cap: 0,
      reason: `${dueCount} reviews are due, so there are no new words today. Clearing the backlog first keeps every word on schedule.`,
    };
  }
  if (dueCount > BACKLOG_SOFT_LIMIT && newWordsPerDay > BACKLOG_REDUCED_NEW_WORDS) {
    return {
      cap: BACKLOG_REDUCED_NEW_WORDS,
      reason: `${dueCount} reviews are due, so today brings only ${BACKLOG_REDUCED_NEW_WORDS} new words instead of ${newWordsPerDay}.`,
    };
  }
  return { cap: newWordsPerDay, reason: null };
}
