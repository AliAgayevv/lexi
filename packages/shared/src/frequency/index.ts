/**
 * Local English frequency lookup: the bundled subtitle list plus a lemmatizer. A separate
 * entry point (`@lexi/shared/frequency`) so the client can load it lazily.
 */
import nlp from 'compromise';
import type { EntryType } from '../enums.js';
import {
  entryFrequencyRank,
  frequencyBand,
  tokenRank,
  type FrequencyBand,
} from '../domain/frequency.js';
import data from './en-subtitles-20k.json' with { type: 'json' };

const RANKS: Readonly<Record<string, number>> = data.ranks;

/** Base forms of a single word ("running" → "run", "children" → "child"); may be empty. */
export function lemmasOf(token: string): string[] {
  const out = new Set<string>();
  try {
    const doc = nlp(token);
    const verb = doc.verbs().toInfinitive().text().trim().toLowerCase();
    if (verb) out.add(verb);
    const noun = nlp(token).nouns().toSingular().text().trim().toLowerCase();
    if (noun) out.add(noun);
  } catch {
    // Fall back to the raw form.
  }
  out.delete(token);
  return [...out];
}

/** Rank of one word token (surface form or lemma, whichever is more common), or null. */
export function tokenFrequencyRank(token: string): number | null {
  return tokenRank(token.toLowerCase(), RANKS, lemmasOf);
}

export function frequencyRankOf(term: string, entryType: EntryType = 'WORD'): number | null {
  return entryFrequencyRank(term, entryType, RANKS, lemmasOf);
}

export function frequencyBandOf(term: string, entryType: EntryType = 'WORD'): FrequencyBand | null {
  return frequencyBand(frequencyRankOf(term, entryType), entryType);
}

export const FREQUENCY_SOURCE = {
  name: 'FrequencyWords (OpenSubtitles 2018)',
  author: 'Hermit Dave',
  url: 'https://github.com/hermitdave/FrequencyWords',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
} as const;
