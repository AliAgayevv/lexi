import type { DictionaryEntry } from '@lexi/shared';

/**
 * A dictionary source. `lookup` resolves to null when the word is not in the dictionary
 * and rejects on any other failure (network, timeout, unexpected response).
 *
 * Planned: MerriamWebsterLearnersProvider (env MW_LEARNERS_KEY), not implemented yet.
 */
export interface DictionaryProvider {
  readonly name: DictionaryEntry['source'];
  lookup(term: string, signal: AbortSignal): Promise<DictionaryEntry | null>;
}
