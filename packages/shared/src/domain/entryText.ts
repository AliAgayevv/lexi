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
