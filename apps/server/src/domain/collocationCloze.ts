import { STOPWORDS, sameWordFamily, tokenize } from '@lexi/shared';
import { CLOZE_BLANK, escapeRegExp, inflectedPattern, type Blank } from './cloze.js';

export interface CollocationWord {
  term: string;
  l1Mismatch: boolean;
  collocations: readonly string[];
  examples: readonly string[];
}

export interface CollocationBlank extends Blank {
  /** The collocate in its base form, as written in the collocation ("make"). */
  base: string;
}

/**
 * The collocate to blank in a collocation: its first content word that is not a form of
 * the headword. "make a decision" for "decision" → "make". Null if there is none.
 */
export function collocateOf(collocation: string, term: string): string | null {
  const head = tokenize(term);
  for (const token of tokenize(collocation)) {
    if (STOPWORDS.has(token)) continue;
    if (head.some((h) => sameWordFamily(h, token))) continue;
    return token;
  }
  return null;
}

/**
 * The COLLOCATION_CLOZE card for a word, or null if it is not eligible: the word must have
 * an L1 mismatch and a collocation (the first is the key one) with a collocate to blank.
 * Uses the first example containing the collocation ("We need to make a decision." →
 * "We need to _____ a decision."), else the collocation alone ("_____ a decision").
 */
export function buildCollocationCloze(word: CollocationWord): CollocationBlank | null {
  if (!word.l1Mismatch) return null;
  const collocation = word.collocations[0]?.trim().replace(/\s+/g, ' ');
  if (!collocation) return null;
  const collocate = collocateOf(collocation, word.term);
  if (!collocate) return null;

  const parts = collocation.split(' ');
  const index = parts.findIndex((p) => tokenize(p)[0] === collocate);
  if (index < 0) return null;

  // Content words may be inflected ("decisions", "making"); function words must match.
  const pattern = parts
    .map((p) => `(${STOPWORDS.has(tokenize(p)[0] ?? '') ? escapeRegExp(p) : inflectedPattern(p)})`)
    .join('\\s+');
  const re = new RegExp(`(?<!\\p{L})${pattern}`, 'iu');
  for (const example of word.examples) {
    const match = re.exec(example);
    if (!match) continue;
    const answer = match[index + 1] ?? collocate;
    const start = match.index + match[0].indexOf(answer, offsetOf(match, index));
    return {
      text: example.slice(0, start) + CLOZE_BLANK + example.slice(start + answer.length),
      answer,
      base: collocate,
    };
  }
  return {
    text: parts.map((p, i) => (i === index ? CLOZE_BLANK : p)).join(' '),
    answer: collocate,
    base: collocate,
  };
}

/** Position in match[0] where capture group `index + 1` can start (after earlier groups). */
function offsetOf(match: RegExpExecArray, index: number): number {
  let offset = 0;
  for (let i = 1; i <= index; i++) offset += (match[i] ?? '').length;
  return offset;
}
