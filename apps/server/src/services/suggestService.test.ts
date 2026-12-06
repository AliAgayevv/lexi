import type { DictionaryEntry, WordSuggestionModel } from '@lexi/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AiProvider, SuggestInput, SuggestResult } from '../ai/AiProvider.js';
import type { CandidateWord } from '../domain/confusableCandidates.js';

// buildSuggestions and checkSuggestLimit take their dependencies as arguments; stub the
// modules the service imports so no database or API client is created.
vi.mock('../lib/prisma.js', () => ({ prisma: {} }));
vi.mock('../ai/index.js', () => ({ aiProvider: null }));
vi.mock('../dictionary/index.js', () => ({ dictionary: null }));

const { buildSuggestions, checkSuggestLimit } = await import('./suggestService.js');

const card = (term: string, over: Partial<WordSuggestionModel> = {}): WordSuggestionModel => ({
  term,
  found: true,
  partOfSpeech: 'verb',
  definition: `meaning of ${term}`,
  examples: [`An example with ${term}.`],
  note: null,
  senseNote: null,
  translation: 'etkilemek',
  confusableWith: [],
  entryType: 'WORD',
  collocations: [],
  l1Mismatch: false,
  collocationNote: null,
  origin: null,
  ...over,
});

function fakeProvider(make: (input: SuggestInput) => WordSuggestionModel[]) {
  const suggestWordFields = vi.fn(async (input: SuggestInput): Promise<SuggestResult> => ({
    ok: true,
    suggestions: make(input),
    model: 'claude-haiku-5-5',
    calls: 1,
    inputTokens: 500,
    outputTokens: 200,
    callLog: [{ inputTokens: 500, outputTokens: 200, success: true, errorCode: null }],
  }));
  const provider = { name: 'fake', model: 'm', suggestWordFields } as unknown as AiProvider;
  return { provider, suggestWordFields };
}

const words: CandidateWord[] = [
  {
    id: 'e1',
    term: 'effect',
    definition: 'a result',
    partOfSpeech: 'noun',
    confusableGroup: 'affect/effect',
  },
];
const entry: DictionaryEntry = {
  term: 'affect',
  phonetic: '/əˈfɛkt/',
  audioUrl: 'https://api.dictionaryapi.dev/media/pronunciations/en/affect-us.mp3',
  senses: Array.from({ length: 10 }, (_, i) => ({
    partOfSpeech: 'verb',
    definition: `sense ${i}`,
  })),
  source: 'freedictionary',
};

describe('buildSuggestions', () => {
  it('falls back to AI-only (source "AI") when the dictionary times out or errors', async () => {
    const { provider, suggestWordFields } = fakeProvider((input) =>
      input.terms.map((t) => card(t.term)),
    );
    const lookup = vi
      .fn()
      .mockResolvedValueOnce({ status: 'failed', error: 'aborted' })
      .mockRejectedValueOnce(new Error('boom'));
    const { results } = await buildSuggestions(
      { provider, lookup, words },
      ['affect', 'deter'],
      'Turkish',
    );
    expect(results?.map((r) => r.source)).toEqual(['AI', 'AI']);
    expect(results?.[0]?.suggestion?.definition).toBe('meaning of affect');
    expect(suggestWordFields.mock.calls[0]?.[0].terms[0]).not.toHaveProperty('senses');
  });

  it('passes up to 8 dictionary senses and tags the result DICTIONARY_AI', async () => {
    const { provider, suggestWordFields } = fakeProvider((input) =>
      input.terms.map((t) => card(t.term, { confusableWith: ['effect', 'banana'] })),
    );
    const lookup = vi.fn().mockResolvedValue({ status: 'found', entry });
    const { results } = await buildSuggestions({ provider, lookup, words }, ['affect'], 'Turkish');
    const sent = suggestWordFields.mock.calls[0]?.[0];
    expect(sent?.terms[0]?.senses).toHaveLength(8);
    expect(sent?.terms[0]?.candidates).toEqual([{ term: 'effect', definition: 'a result' }]);
    expect(sent?.translateTo).toBe('Turkish');
    expect(results?.[0]).toMatchObject({
      source: 'DICTIONARY_AI',
      phonetic: '/əˈfɛkt/',
      senses: entry.senses,
      similar: [{ id: 'e1', term: 'effect', confusableGroup: 'affect/effect' }],
    });
    expect(results?.[0]?.suggestion?.confusableWith).toEqual(['effect']);
  });

  it('drops the translation when translations are turned off', async () => {
    const { provider } = fakeProvider((input) => input.terms.map((t) => card(t.term)));
    const { results } = await buildSuggestions(
      { provider, lookup: null, words: [] },
      ['affect'],
      null,
    );
    expect(results?.[0]?.suggestion?.translation).toBeNull();
  });
});

describe('checkSuggestLimit', () => {
  it('returns what is left after the request', () => {
    expect(checkSuggestLimit(10, 80, 100)).toBe(10);
    expect(checkSuggestLimit(10, 90, 100)).toBe(0);
  });

  it('rejects a batch larger than what is left, with 429 and remainingToday', () => {
    expect(() => checkSuggestLimit(10, 95, 100)).toThrow(
      expect.objectContaining({
        status: 429,
        code: 'SUGGEST_LIMIT',
        details: { remainingToday: 5 },
      }),
    );
    expect(() => checkSuggestLimit(1, 120, 100)).toThrow(
      expect.objectContaining({ details: { remainingToday: 0 } }),
    );
  });
});
