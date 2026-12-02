import { describe, expect, it } from 'vitest';
import { buildCloze } from './cloze.js';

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
