import type { WordStatus } from '@lexi/shared';

export const QUIZ_RECENT_INTRO_DAYS = 7;
export const QUIZ_DUE_SOON_HOURS = 24;

export interface QuizCandidate {
  id: string;
  status: WordStatus;
  introducedAt: Date | null;
  due: Date;
}

/** Eligible: introduced in the last 7 days, or due within the next 24 hours (or overdue). */
export function isQuizEligible(word: QuizCandidate, now: Date): boolean {
  if (word.status === 'QUEUED') return false;
  const recentIntro =
    word.introducedAt !== null &&
    now.getTime() - word.introducedAt.getTime() <= QUIZ_RECENT_INTRO_DAYS * 86_400_000;
  const dueSoon = word.due.getTime() - now.getTime() <= QUIZ_DUE_SOON_HOURS * 3_600_000;
  return recentIntro || dueSoon;
}

/**
 * Picks one eligible word at random, preferring words not quizzed recently.
 * Returns null when nothing is eligible (then no notification is sent).
 */
export function pickQuizWord(
  candidates: readonly QuizCandidate[],
  recentlyQuizzed: ReadonlySet<string>,
  now: Date,
  rand: () => number = Math.random,
): string | null {
  const eligible = candidates.filter((w) => isQuizEligible(w, now));
  if (eligible.length === 0) return null;
  const fresh = eligible.filter((w) => !recentlyQuizzed.has(w.id));
  const pool = fresh.length > 0 ? fresh : eligible;
  return pool[Math.floor(rand() * pool.length)]?.id ?? null;
}
