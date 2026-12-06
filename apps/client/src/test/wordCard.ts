import type { WordCard } from '@lexi/shared';

/** A WordCard for component tests; pass only what the test cares about. */
export function wordCard(over: Partial<WordCard> = {}): WordCard {
  return {
    id: 'w1',
    term: 'reluctant',
    definition: 'unwilling and hesitant',
    examples: ['She was reluctant to admit it.'],
    partOfSpeech: 'adjective',
    notes: null,
    translation: null,
    phonetic: null,
    audioUrl: null,
    entryType: 'WORD',
    origin: null,
    collocations: [],
    collocationNote: null,
    sourceType: null,
    sourceTitle: null,
    contextSentence: null,
    mnemonic: null,
    ...over,
  };
}
