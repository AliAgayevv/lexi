import type { Rating } from '../enums.js';
import { normalizeTerm } from './text.js';

export type AnswerResult = 'EXACT' | 'TYPO' | 'WRONG';

export interface AnswerCheck {
  result: AnswerResult;
  rating: Rating;
  /** The expected form the input was compared against (useful when several were accepted). */
  matched: string;
}

/** Answers of this length or shorter get no typo tolerance. */
export const TYPO_TOLERANCE_MIN_LENGTH = 5;

const RESULT_RATING: Record<AnswerResult, Rating> = {
  EXACT: 'GOOD',
  TYPO: 'HARD',
  WRONG: 'AGAIN',
};

/** Classic Levenshtein edit distance (insert / delete / substitute, each cost 1). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    prev = curr;
  }
  return prev[b.length] ?? 0;
}

/** Normalizes a typed answer: case, whitespace, quotes and surrounding punctuation. */
export function normalizeAnswer(input: string): string {
  return normalizeTerm(input).replace(/^[\s"'.,;:!?()]+|[\s"'.,;:!?()]+$/g, '');
}

/**
 * Word tokens of an answer for multi-word comparison: case and punctuation dropped,
 * hyphens and runs of whitespace treated as one separator, inner apostrophes kept
 * ("one's"). "Learn the ropes!" → ["learn", "the", "ropes"].
 */
export function answerTokens(input: string): string[] {
  return normalizeTerm(input)
    .split(/[^\p{L}\p{N}']+/u)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

function checkToken(a: string, e: string): AnswerResult {
  if (a === e) return 'EXACT';
  if (e.length >= TYPO_TOLERANCE_MIN_LENGTH && levenshtein(a, e) <= 1) return 'TYPO';
  return 'WRONG';
}

/**
 * Single words: exact, or one typo on 5+ letters. Multi-word answers: same number of
 * tokens, each exact or within the typo tolerance on its own; any typo makes it TYPO.
 */
function checkOne(input: string, expected: string): AnswerResult {
  const a = answerTokens(input);
  const e = answerTokens(expected);
  if (a.length === 0 || e.length === 0 || a.length !== e.length) return 'WRONG';
  let result: AnswerResult = 'EXACT';
  for (let i = 0; i < e.length; i++) {
    const r = checkToken(a[i] ?? '', e[i] ?? '');
    if (r === 'WRONG') return 'WRONG';
    if (r === 'TYPO') result = 'TYPO';
  }
  return result;
}

const RANK: Record<AnswerResult, number> = { EXACT: 2, TYPO: 1, WRONG: 0 };

/**
 * Auto-checks a typed answer. Several expected forms may be accepted (e.g. the
 * inflected form in a cloze sentence and the base term); the best match wins.
 *
 * Exact match → GOOD, one-character typo (answers of 5+ chars only) → HARD, else AGAIN.
 * For multi-word answers the typo tolerance applies per token.
 */
export function checkTypedAnswer(input: string, expected: string | readonly string[]): AnswerCheck {
  const forms = typeof expected === 'string' ? [expected] : expected;
  let best: AnswerCheck = { result: 'WRONG', rating: 'AGAIN', matched: forms[0] ?? '' };
  for (const form of forms) {
    const result = checkOne(input, form);
    if (RANK[result] > RANK[best.result]) {
      best = { result, rating: RESULT_RATING[result], matched: form };
    }
  }
  return best;
}
