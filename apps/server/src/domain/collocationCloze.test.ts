import { describe, expect, it } from 'vitest';
import { buildCollocationCloze, collocateOf } from './collocationCloze.js';

const word = (over: Partial<Parameters<typeof buildCollocationCloze>[0]> = {}) => ({
  term: 'decision',
  l1Mismatch: true,
  collocations: ['make a decision', 'tough decision'],
  examples: ['We need to make a decision quickly.'],
  ...over,
});

describe('collocateOf', () => {
  it('picks the first content word that is not the headword', () => {
    expect(collocateOf('make a decision', 'decision')).toBe('make');
    expect(collocateOf('heavy rain', 'rain')).toBe('heavy');
    expect(collocateOf('heavy rain', 'heavy')).toBe('rain');
    expect(collocateOf('make decisions', 'decision')).toBe('make');
  });

  it('is null when only the headword and function words are left', () => {
    expect(collocateOf('the decision', 'decision')).toBeNull();
  });
});

describe('buildCollocationCloze', () => {
  it('blanks the collocate in an example that contains the collocation', () => {
    expect(buildCollocationCloze(word())).toEqual({
      text: 'We need to _____ a decision quickly.',
      answer: 'make',
      base: 'make',
    });
  });

  it('accepts inflected forms in the example', () => {
    const c = buildCollocationCloze(word({ examples: ['She is making a decision now.'] }));
    expect(c).toEqual({ text: 'She is _____ a decision now.', answer: 'making', base: 'make' });
  });

  it('uses the collocation alone when no example contains it', () => {
    const c = buildCollocationCloze(word({ examples: ['She made a quick decision.'] }));
    expect(c).toEqual({ text: '_____ a decision', answer: 'make', base: 'make' });
  });

  it('requires function words to match exactly', () => {
    const c = buildCollocationCloze(word({ examples: ['Make another decision.'] }));
    expect(c?.text).toBe('_____ a decision');
  });

  it('is not eligible without an L1 mismatch or a collocation', () => {
    expect(buildCollocationCloze(word({ l1Mismatch: false }))).toBeNull();
    expect(buildCollocationCloze(word({ collocations: [] }))).toBeNull();
    expect(buildCollocationCloze(word({ collocations: ['the decision'] }))).toBeNull();
  });

  it('only uses the first (key) collocation', () => {
    const c = buildCollocationCloze(
      word({ collocations: ['heavy rain'], term: 'rain', examples: [] }),
    );
    expect(c?.text).toBe('_____ rain');
    expect(c?.answer).toBe('heavy');
  });
});
