import { describe, expect, it } from 'vitest';
import { suggestionFromModel, type WordSuggestionModel } from './suggest.js';
import { WordInputSchema } from './words.js';

const raw = (over: Partial<WordSuggestionModel> = {}): WordSuggestionModel => ({
  term: 'affect',
  found: true,
  partOfSpeech: 'verb',
  definition: 'to change or influence something',
  examples: ['The weather affects my mood.', 'Prices were affected.', 'A third one.'],
  note: 'affect someone deeply',
  senseNote: '',
  translation: 'etkilemek',
  confusableWith: [],
  entryType: 'WORD',
  collocations: [],
  l1Mismatch: false,
  collocationNote: null,
  origin: null,
  ...over,
});

describe('suggestionFromModel', () => {
  it('drops confusableWith values outside the candidates and keeps the rest of the answer', () => {
    const s = suggestionFromModel(
      raw({ confusableWith: ['Effect', 'banana', 'effect', 'infect'] }),
      ['effect', 'infect'],
    );
    expect(s).not.toBeNull();
    expect(s?.confusableWith).toEqual(['effect', 'infect']);
    expect(s?.definition).toBe('to change or influence something');
    expect(s?.translation).toBe('etkilemek');
  });

  it('returns no confusables when there were no candidates', () => {
    expect(suggestionFromModel(raw({ confusableWith: ['effect'] }), [])?.confusableWith).toEqual(
      [],
    );
  });

  it('keeps at most two examples and turns blank optional fields into null', () => {
    const s = suggestionFromModel(raw(), []);
    expect(s?.examples).toHaveLength(2);
    expect(s?.senseNote).toBeNull();
  });

  it('drops a translation over 60 characters instead of failing', () => {
    const s = suggestionFromModel(raw({ translation: 'x'.repeat(61) }), []);
    expect(s).not.toBeNull();
    expect(s?.translation).toBeNull();
  });

  it('rejects a found word without a definition or an example', () => {
    expect(suggestionFromModel(raw({ definition: ' ' }), [])).toBeNull();
    expect(suggestionFromModel(raw({ examples: [] }), [])).toBeNull();
  });

  it('accepts an unknown word with empty fields', () => {
    const s = suggestionFromModel(
      raw({ found: false, definition: '', examples: [], partOfSpeech: '', translation: null }),
      [],
    );
    expect(s).toMatchObject({ found: false, partOfSpeech: null, translation: null });
  });
});

describe('WordInputSchema.translation', () => {
  const base = { term: 'lather', definition: 'soap bubbles', examples: ['Lather the soap.'] };

  it('accepts up to 60 characters and stores empty as null', () => {
    expect(WordInputSchema.parse({ ...base, translation: 'köpük' }).translation).toBe('köpük');
    expect(WordInputSchema.parse({ ...base, translation: '' }).translation).toBeNull();
  });

  it('rejects more than 60 characters', () => {
    expect(WordInputSchema.safeParse({ ...base, translation: 'k'.repeat(61) }).success).toBe(false);
  });
});

describe('collocations, L1 mismatch and origin', () => {
  it('cleans collocations: trims, dedupes, drops long ones, keeps 3', () => {
    const s = suggestionFromModel(
      raw({
        collocations: [
          ' affect  deeply ',
          'affect deeply',
          'x'.repeat(41),
          'adversely affect',
          'affect sb',
          'one more',
        ],
      }),
      [],
    );
    expect(s?.collocations).toEqual(['affect deeply', 'adversely affect', 'affect sb']);
  });

  it('keeps an L1 mismatch only with a note and a collocation', () => {
    const note = "make a decision — not 'give a decision' (Turkish: karar vermek)";
    const ok = suggestionFromModel(
      raw({ collocations: ['make a decision'], l1Mismatch: true, collocationNote: note }),
      [],
    );
    expect(ok?.l1Mismatch).toBe(true);
    expect(ok?.collocationNote).toBe(note);

    expect(
      suggestionFromModel(raw({ collocations: ['make a decision'], l1Mismatch: true }), [])
        ?.l1Mismatch,
    ).toBe(false);
    expect(
      suggestionFromModel(raw({ l1Mismatch: true, collocationNote: note }), [])?.l1Mismatch,
    ).toBe(false);
    const long = suggestionFromModel(
      raw({
        collocations: ['make a decision'],
        l1Mismatch: true,
        collocationNote: 'x'.repeat(121),
      }),
      [],
    );
    expect(long?.l1Mismatch).toBe(false);
    expect(long?.collocationNote).toBeNull();
  });

  it('drops the L1 fields when there is no native language', () => {
    const s = suggestionFromModel(
      raw({ collocations: ['make a decision'], l1Mismatch: true, collocationNote: 'note' }),
      [],
      { l1: false },
    );
    expect(s?.l1Mismatch).toBe(false);
    expect(s?.collocationNote).toBeNull();
  });

  it('keeps an origin only for idioms and within 30 words / 200 chars', () => {
    const origin = 'new sailors had to learn which rope does what';
    expect(suggestionFromModel(raw({ entryType: 'IDIOM', origin }), [])?.origin).toBe(origin);
    expect(suggestionFromModel(raw({ entryType: 'WORD', origin }), [])?.origin).toBeNull();
    expect(
      suggestionFromModel(raw({ entryType: 'IDIOM', origin: 'word '.repeat(31) }), [])?.origin,
    ).toBeNull();
    expect(suggestionFromModel(raw({ entryType: 'IDIOM', origin: '  ' }), [])?.origin).toBeNull();
  });
});
