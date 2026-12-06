import { contentWords, isMultiWord, mostDistinctiveWord, type EntryType } from '@lexi/shared';

export const CLOZE_BLANK = '_____';

/** A sentence (or phrase) with one blank; `answer` is the blanked form as written there. */
export interface Blank {
  text: string;
  answer: string;
}

export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regex source for a word plus simple inflections ("hesitate" → "hesitated"). */
export function inflectedPattern(word: string): string {
  const stem = word.length > 3 && /[ey]$/i.test(word) ? word.slice(0, -1) : word;
  return `${escapeRegExp(stem)}[\\p{L}'’-]*`;
}

/**
 * Blanks the term out of the first example sentence that contains it. Simple inflections
 * of the last word are matched too ("hesitate" → "hesitated", "carry" → "carried",
 * "meticulous" → "meticulously"); the blanked form is returned as `answer`.
 * Returns null if no example contains the term (e.g. irregular forms), in which case the
 * caller falls back to a definition → word (PRODUCTION) card.
 */
export function buildCloze(examples: readonly string[], term: string): Blank | null {
  const words = term.trim().split(/\s+/).filter(Boolean);
  const last = words.at(-1);
  if (!last) return null;

  const pattern = [...words.slice(0, -1).map(escapeRegExp), inflectedPattern(last)].join('\\s+');
  const re = new RegExp(`(?<!\\p{L})${pattern}`, 'iu');
  return blankFirst(examples, re);
}

function blankFirst(examples: readonly string[], re: RegExp): Blank | null {
  for (const example of examples) {
    const match = re.exec(example);
    if (match) {
      return {
        text:
          example.slice(0, match.index) +
          CLOZE_BLANK +
          example.slice(match.index + match[0].length),
        answer: match[0],
      };
    }
  }
  return null;
}

/** Collocations and idioms are blanked one word at a time; plain words as a whole. */
export function blanksOneWord(term: string, entryType: EntryType): boolean {
  return entryType !== 'WORD' && isMultiWord(term, entryType) && contentWords(term).length > 0;
}

/**
 * The phrase with its most distinctive content word blanked, for PRODUCTION cards of
 * collocations and idioms: "learn the ropes" → "learn the _____" / "ropes".
 */
export function buildPhraseBlank(
  term: string,
  rankOf: (token: string) => number | null,
): Blank | null {
  const word = mostDistinctiveWord(term, rankOf);
  if (!word) return null;
  const re = new RegExp(`(?<![\\p{L}'’])${escapeRegExp(word)}(?![\\p{L}'’])`, 'iu');
  return blankFirst([term.trim().replace(/\s+/g, ' ')], re);
}

/**
 * CLOZE for collocations and idioms: blanks only the most distinctive word (inflections
 * allowed) in the first example that contains it.
 */
export function buildWordCloze(
  examples: readonly string[],
  term: string,
  rankOf: (token: string) => number | null,
): Blank | null {
  const word = mostDistinctiveWord(term, rankOf);
  if (!word) return null;
  return blankFirst(examples, new RegExp(`(?<!\\p{L})${inflectedPattern(word)}`, 'iu'));
}
