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
