import { describe, expect, it } from 'vitest';
import { blanksOneWord, buildCloze, buildPhraseBlank, buildWordCloze } from './cloze.js';

describe('buildCloze', () => {
  it('blanks the exact term', () => {
    expect(buildCloze(['She kept meticulous records.'], 'meticulous')).toEqual({
      text: 'She kept _____ records.',
      answer: 'meticulous',
    });
  });

  it('matches case-insensitively and keeps the original form as the answer', () => {
    expect(buildCloze(['Meticulous planning paid off.'], 'meticulous')?.answer).toBe('Meticulous');
  });

  it('matches simple inflections', () => {
    expect(buildCloze(['He hesitated at the door.'], 'hesitate')?.answer).toBe('hesitated');
    expect(buildCloze(['She carried the box.'], 'carry')?.answer).toBe('carried');
    expect(buildCloze(['He works meticulously.'], 'meticulous')?.answer).toBe('meticulously');
  });

  it('does not match inside another word', () => {
    expect(buildCloze(['That was unwary of him.'], 'wary')).toBeNull();
  });

  it('handles multi-word terms', () => {
    expect(buildCloze(['Never give   up on it.'], 'give up')).toEqual({
      text: 'Never _____ on it.',
      answer: 'give   up',
    });
  });

  it('uses the first example that contains the term', () => {
    expect(buildCloze(['No match here.', 'A wary cat.'], 'wary')?.text).toBe('A _____ cat.');
  });

  it('returns null when no example contains the term', () => {
    expect(buildCloze(['The sun arose.'], 'arise')).toBeNull();
    expect(buildCloze(['Anything.'], '   ')).toBeNull();
  });

  it('escapes regex characters in the term', () => {
    expect(buildCloze(['Use a.k.a. sparingly.'], 'a.k.a.')?.answer).toBe('a.k.a.');
  });
});

describe('one-word blanks for collocations and idioms', () => {
  const ranks: Record<string, number> = {
    learn: 680,
    the: 3,
    ropes: 6755,
    rope: 2610,
    make: 107,
    decision: 1039,
    break: 300,
    ice: 1200,
  };
  const rankOf = (t: string) => ranks[t] ?? null;

  it('blanks the most distinctive word of the phrase', () => {
    expect(buildPhraseBlank('learn the ropes', rankOf)).toEqual({
      text: 'learn the _____',
      answer: 'ropes',
    });
    expect(buildPhraseBlank('break the ice', rankOf)).toEqual({
      text: 'break the _____',
      answer: 'ice',
    });
    expect(buildPhraseBlank('make a decision', rankOf)?.answer).toBe('decision');
  });

  it('treats a word outside the list as the rarest', () => {
    expect(buildPhraseBlank('spill the beans', rankOf)?.answer).toBe('beans');
  });

  it('blanks only that word in an example sentence', () => {
    expect(
      buildWordCloze(['It took me weeks to learn the ropes here.'], 'learn the ropes', rankOf),
    ).toEqual({
      text: 'It took me weeks to learn the _____ here.',
      answer: 'ropes',
    });
  });

  it('only applies to multi-word collocations and idioms', () => {
    expect(blanksOneWord('learn the ropes', 'IDIOM')).toBe(true);
    expect(blanksOneWord('heavy rain', 'COLLOCATION')).toBe(true);
    expect(blanksOneWord('give up', 'WORD')).toBe(false);
  });
});
