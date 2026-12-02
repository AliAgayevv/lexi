import { normalizeTerm, type Rating, type SentenceFeedback, type Verdict } from '@lexi/shared';

const VERDICT_RATING: Record<Verdict, Rating> = {
  CORRECT: 'GOOD',
  MINOR_ISSUES: 'HARD',
  INCORRECT: 'AGAIN',
};

export function verdictToRating(verdict: Verdict): Rating {
  return VERDICT_RATING[verdict];
}

export interface TargetWord {
  id: string;
  term: string;
}

/**
 * Maps the model's per-word verdicts to FSRS ratings by word id. The overall verdict is
 * display-only. Returns null if any target word is missing from `perWord`, which the
 * caller treats as an invalid response.
 */
export function perWordRatings(
  feedback: SentenceFeedback,
  words: readonly TargetWord[],
): Map<string, Rating> | null {
  const byTerm = new Map<string, Verdict>();
  for (const item of feedback.perWord) byTerm.set(normalizeTerm(item.term), item.verdict);

  const ratings = new Map<string, Rating>();
  for (const word of words) {
    let verdict = byTerm.get(normalizeTerm(word.term));
    // A single target with a single entry is unambiguous even if the model echoed an
    // inflected form ("hesitated" for "hesitate").
    if (!verdict && words.length === 1 && feedback.perWord.length === 1) {
      verdict = feedback.perWord[0]?.verdict;
    }
    if (!verdict) return null;
    ratings.set(word.id, verdictToRating(verdict));
  }
  return ratings;
}
