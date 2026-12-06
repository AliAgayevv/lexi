import type { EntryType } from '../enums.js';
import { normalizeTerm } from './text.js';

/**
 * Function words and placeholders that never carry the meaning of a phrase. Used to find
 * the content words of collocations and idioms (frequency band, which word to blank).
 */
export const STOPWORDS: ReadonlySet<string> = new Set(
  (
    'a an the and or but nor so yet of to in on at by for from with without into onto upon ' +
    'off out up down over under about as than then that this these those there here it its ' +
    "it's is am are was were be been being do does did have has had will would shall should " +
    'can could may might must not no i me my mine you your yours he him his she her hers we ' +
    'us our ours they them their theirs one oneself someone somebody something sb sth ' +
    "one's someone's somebody's who whom whose which what when where why how all any each " +
    'every some such very too just'
  ).split(' '),
);

/** Lowercase word tokens of a term: punctuation dropped, inner ' and - kept. */
export function tokenize(term: string): string[] {
  return normalizeTerm(term)
    .split(/[^\p{L}'-]+/u)
    .map((t) => t.replace(/^['-]+|['-]+$/g, ''))
    .filter(Boolean);
}

/** Tokens that are not stopwords (all tokens if every one is a stopword). */
export function contentWords(term: string): string[] {
  const tokens = tokenize(term);
  const content = tokens.filter((t) => !STOPWORDS.has(t));
  return content.length > 0 ? content : tokens;
}

/** True for entries that are studied as phrases (COLLOCATION / IDIOM, or any multi-word term). */
export function isMultiWord(term: string, entryType: EntryType = 'WORD'): boolean {
  return entryType !== 'WORD' || tokenize(term).length > 1;
}

/**
 * The word to blank in a collocation or idiom: its rarest content word by frequency rank
 * (not in the list = rarest; on a tie, the later word). "learn the ropes" → "ropes".
 */
export function mostDistinctiveWord(
  term: string,
  rankOf: (token: string) => number | null,
): string | null {
  let best: string | null = null;
  let bestRank = -1;
  for (const token of contentWords(term)) {
    const rank = rankOf(token) ?? Number.POSITIVE_INFINITY;
    if (rank >= bestRank) {
      best = token;
      bestRank = rank;
    }
  }
  return best;
}

const INFLECTION = /(?:ies|ied|ying|es|ed|ing|s|d)$/;

/** Crude stem for matching inflections: "decisions" → "decision", "made" stays "made". */
export function roughStem(token: string): string {
  const t = token.toLowerCase();
  if (t.length <= 4) return t.replace(/s$/, '');
  return t.replace(INFLECTION, '').replace(/e$/, '');
}

/** True if two tokens look like forms of the same word ("decision"/"decisions"). */
export function sameWordFamily(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || roughStem(x) === roughStem(y);
}
