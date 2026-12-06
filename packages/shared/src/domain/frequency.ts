import type { EntryType } from '../enums.js';
import { contentWords, tokenize } from './entryText.js';

export const FREQUENCY_BANDS = ['TOP_3K', 'K3_5', 'K5_9', 'RARE'] as const;
export type FrequencyBand = (typeof FREQUENCY_BANDS)[number];

export const FREQUENCY_BAND_LABELS: Record<FrequencyBand, string> = {
  TOP_3K: 'Top 3k',
  K3_5: '3–5k',
  K5_9: '5–9k',
  RARE: 'Rare',
};

export const FREQUENCY_HINT = 'Approximate: based on word-form frequency';

/** Upper rank bound of each band (inclusive); anything above or not found is RARE. */
export const BAND_LIMITS = { TOP_3K: 3000, K3_5: 5000, K5_9: 9000 } as const;

/**
 * The band of a stored frequency rank. IDIOMs have no band: how common their words are says
 * nothing about the idiom. For words and collocations, a missing rank means "Rare".
 */
export function frequencyBand(rank: number | null, entryType: EntryType): FrequencyBand | null {
  if (entryType === 'IDIOM') return null;
  if (rank === null) return 'RARE';
  if (rank <= BAND_LIMITS.TOP_3K) return 'TOP_3K';
  if (rank <= BAND_LIMITS.K3_5) return 'K3_5';
  if (rank <= BAND_LIMITS.K5_9) return 'K5_9';
  return 'RARE';
}

/** Rank lookup for one token: the more common of its surface form and its lemmas. */
export function tokenRank(
  token: string,
  ranks: Readonly<Record<string, number>>,
  lemmas: (token: string) => readonly string[],
): number | null {
  let best: number | null = null;
  for (const form of [token, ...lemmas(token)]) {
    const rank = Object.hasOwn(ranks, form) ? ranks[form] : undefined;
    if (rank !== undefined && (best === null || rank < best)) best = rank;
  }
  return best;
}

/**
 * The rank to store for an entry: min(rank(surface), rank(lemma)) for a word; for a
 * collocation, the rank of its rarest content word (null if any content word is not in the
 * list, i.e. "Rare"); null for an idiom. Never uses AI.
 */
export function entryFrequencyRank(
  term: string,
  entryType: EntryType,
  ranks: Readonly<Record<string, number>>,
  lemmas: (token: string) => readonly string[],
): number | null {
  if (entryType === 'IDIOM') return null;
  const tokens = tokenize(term).length > 1 ? contentWords(term) : tokenize(term);
  if (tokens.length === 0) return null;
  let rarest = 0;
  for (const token of tokens) {
    const rank = tokenRank(token, ranks, lemmas);
    if (rank === null) return null;
    rarest = Math.max(rarest, rank);
  }
  return rarest;
}

/** Index used to order bands: Top 3k = 0 … Rare = 3 (idioms count as Rare). */
export function bandIndex(rank: number | null, entryType: EntryType): number {
  return FREQUENCY_BANDS.indexOf(frequencyBand(rank, entryType) ?? 'RARE');
}
