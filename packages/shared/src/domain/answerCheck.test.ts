import { describe, expect, it } from 'vitest';
import { checkTypedAnswer, levenshtein, normalizeAnswer } from './answerCheck.js';

describe('levenshtein', () => {
  it.each([
    ['', '', 0],
    ['abc', '', 3],
    ['kitten', 'sitting', 3],
    ['flaw', 'lawn', 2],
    ['meticulous', 'meticulous', 0],
    ['meticulous', 'meticulus', 1],
  ])('%s vs %s = %i', (a, b, d) => {
    expect(levenshtein(a, b)).toBe(d);
  });
});

describe('normalizeAnswer', () => {
  it('trims, lowercases and strips surrounding punctuation', () => {
    expect(normalizeAnswer('  Meticulous!  ')).toBe('meticulous');
    expect(normalizeAnswer('"Give   Up."')).toBe('give up');
  });
  it('normalizes curly apostrophes', () => {
    expect(normalizeAnswer('don’t')).toBe("don't");
  });
});

describe('checkTypedAnswer', () => {
  it('exact match (case-insensitive, trimmed) is GOOD', () => {
    expect(checkTypedAnswer('  METICULOUS ', 'meticulous')).toMatchObject({
      result: 'EXACT',
      rating: 'GOOD',
    });
  });

  it('one typo on a 5+ letter word is HARD', () => {
    expect(checkTypedAnswer('meticulus', 'meticulous')).toMatchObject({
      result: 'TYPO',
      rating: 'HARD',
    });
    expect(checkTypedAnswer('vagge', 'vague')).toMatchObject({ result: 'TYPO' });
  });

  it('no typo tolerance for words of 4 letters or fewer', () => {
    expect(checkTypedAnswer('wary', 'warz').result).toBe('WRONG');
    expect(checkTypedAnswer('ire', 'irk').result).toBe('WRONG');
  });

  it('two edits is WRONG', () => {
    expect(checkTypedAnswer('meticulos', 'meticulous').result).toBe('TYPO');
    expect(checkTypedAnswer('meticlos', 'meticulous')).toMatchObject({
      result: 'WRONG',
      rating: 'AGAIN',
    });
  });

  it('empty input is WRONG', () => {
    expect(checkTypedAnswer('   ', 'meticulous').result).toBe('WRONG');
  });

  it('accepts any of several forms and picks the best one', () => {
    const check = checkTypedAnswer('hesitate', ['hesitated', 'hesitate']);
    expect(check).toMatchObject({ result: 'EXACT', matched: 'hesitate' });
    expect(checkTypedAnswer('hesitatd', ['hesitated', 'hesitate']).result).toBe('TYPO');
  });
});
