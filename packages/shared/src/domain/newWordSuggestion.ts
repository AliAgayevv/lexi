/** Rolling window for the daily study-time average (days with reviews only). */
export const STUDY_TIME_WINDOW_DAYS = 7;
/** Longer answers count as this much, so idle time does not count. */
export const RESPONSE_CAP_MS = 60_000;
export const RAISE_BELOW_MINUTES = 20;
export const LOWER_ABOVE_MINUTES = 30;
/** Raise only with retention ≥ target − 3 percentage points. */
export const RAISE_RETENTION_SLACK = 0.03;
/** Lower when retention < target − 5 percentage points. */
export const LOWER_RETENTION_SLACK = 0.05;
export const NEW_WORDS_STEP = 2;
export const NEW_WORDS_SUGGEST_MAX = 15;
export const NEW_WORDS_SUGGEST_MIN = 3;
/** "Not now" (and "Apply") hide the suggestion this long. */
export const SUGGESTION_SNOOZE_DAYS = 7;

/**
 * Average minutes of study per day over the days that had any reviews: per day the sum of
 * `responseMs`, each capped at 60 s. Null when no day had reviews.
 */
export function averageStudyMinutes(
  logs: readonly { reviewDay: string; responseMs: number | null }[],
): number | null {
  const perDay = new Map<string, number>();
  for (const log of logs) {
    const ms = Math.min(Math.max(log.responseMs ?? 0, 0), RESPONSE_CAP_MS);
    perDay.set(log.reviewDay, (perDay.get(log.reviewDay) ?? 0) + ms);
  }
  if (perDay.size === 0) return null;
  const total = [...perDay.values()].reduce((a, b) => a + b, 0);
  return total / perDay.size / 60_000;
}

export interface NewWordSuggestionInput {
  /** From `averageStudyMinutes`. */
  averageMinutes: number | null;
  /** True retention (0–1), or null when there is not enough data. */
  retention: number | null;
  /** FSRS desired retention (0–1). */
  target: number;
  /** The backlog guard cut new words on any day of the last 7. */
  backlogGuardActive: boolean;
  newWordsPerDay: number;
  snoozedUntil: Date | null;
  now: Date;
}

export interface NewWordSuggestion {
  direction: 'RAISE' | 'LOWER';
  from: number;
  to: number;
  /** Rounded average minutes per day. */
  minutes: number;
  /** Retention as a whole percentage, when known. */
  retentionPercent: number | null;
  message: string;
}

/**
 * Suggests a new-words-per-day change; never changes the setting itself.
 * - Raise by 2 (max 15): reviews take < 20 min a day, retention ≥ target − 3 pp and the
 *   backlog guard was not active in the last 7 days.
 * - Lower by 2 (min 3): reviews take > 30 min a day, or retention < target − 5 pp.
 */
export function suggestNewWordsPerDay(input: NewWordSuggestionInput): NewWordSuggestion | null {
  const { averageMinutes, retention, target, newWordsPerDay: n } = input;
  if (input.snoozedUntil && input.snoozedUntil > input.now) return null;
  if (averageMinutes === null) return null;
  const minutes = Math.round(averageMinutes);
  const retentionPercent = retention === null ? null : Math.round(retention * 100);

  const lowRetention = retention !== null && retention < target - LOWER_RETENTION_SLACK;
  if ((averageMinutes > LOWER_ABOVE_MINUTES || lowRetention) && n > NEW_WORDS_SUGGEST_MIN) {
    const to = Math.max(NEW_WORDS_SUGGEST_MIN, n - NEW_WORDS_STEP);
    const why = lowRetention
      ? `You remember ${retentionPercent}% of your reviews, below your ${Math.round(target * 100)}% target.`
      : `Your reviews take about ${minutes} min a day.`;
    return {
      direction: 'LOWER',
      from: n,
      to,
      minutes,
      retentionPercent,
      message: `${why} You could lower new words to ${to}.`,
    };
  }

  const retentionOk = retention !== null && retention >= target - RAISE_RETENTION_SLACK;
  if (
    averageMinutes < RAISE_BELOW_MINUTES &&
    retentionOk &&
    !input.backlogGuardActive &&
    n < NEW_WORDS_SUGGEST_MAX
  ) {
    const to = Math.min(NEW_WORDS_SUGGEST_MAX, n + NEW_WORDS_STEP);
    return {
      direction: 'RAISE',
      from: n,
      to,
      minutes,
      retentionPercent,
      message: `Your reviews take about ${minutes} min a day. You could raise new words to ${to}.`,
    };
  }
  return null;
}
