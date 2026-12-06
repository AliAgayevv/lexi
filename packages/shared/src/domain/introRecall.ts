import type { Rating } from '../enums.js';

/** Attempts per word in the introduction-day recall round before it leaves anyway. */
export const INTRO_MAX_ATTEMPTS = 4;
/** Other cards shown before a word comes back (when that many are left). */
export const INTRO_MIN_GAP = 2;

export interface IntroAttempt {
  wordId: string;
  /** GOOD = "Knew it", AGAIN = "Not yet". Logged only; never an FSRS rating. */
  rating: Extract<Rating, 'GOOD' | 'AGAIN'>;
  responseMs?: number;
}

export interface IntroRecallState {
  /** Cards still to show; the first is the current one. */
  queue: string[];
  attempts: IntroAttempt[];
}

export function startIntroRecall(wordIds: readonly string[]): IntroRecallState {
  return { queue: [...wordIds], attempts: [] };
}

export function introStats(
  attempts: readonly IntroAttempt[],
  wordId: string,
): { tries: number; correct: number } {
  let tries = 0;
  let correct = 0;
  for (const a of attempts) {
    if (a.wordId !== wordId) continue;
    tries += 1;
    if (a.rating === 'GOOD') correct += 1;
  }
  return { tries, correct };
}

/**
 * Answers the current card. A word leaves the round once it was recalled `target` times or
 * after 4 attempts (no frustration loop). Otherwise — "Not yet", or still below the target —
 * it goes back with at least 2 other cards in between; with fewer cards left it goes to the
 * end, so a word that is the only one left is shown again right away.
 */
export function answerIntroRecall(
  state: IntroRecallState,
  knewIt: boolean,
  target: number,
  responseMs?: number,
): IntroRecallState {
  const [wordId, ...rest] = state.queue;
  if (wordId === undefined) return state;
  const attempts: IntroAttempt[] = [
    ...state.attempts,
    {
      wordId,
      rating: knewIt ? 'GOOD' : 'AGAIN',
      ...(responseMs !== undefined ? { responseMs } : {}),
    },
  ];
  const { tries, correct } = introStats(attempts, wordId);
  if (correct >= target || tries >= INTRO_MAX_ATTEMPTS) return { queue: rest, attempts };
  const at = Math.min(INTRO_MIN_GAP, rest.length);
  return { queue: [...rest.slice(0, at), wordId, ...rest.slice(at)], attempts };
}

/** Share of the round done: each word counts as done once it has left the round. */
export function introProgress(state: IntroRecallState, wordIds: readonly string[]): number {
  if (wordIds.length === 0) return 1;
  const left = new Set(state.queue);
  return wordIds.filter((id) => !left.has(id)).length / wordIds.length;
}
