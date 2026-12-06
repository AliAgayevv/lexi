import { describe, expect, it } from 'vitest';
import { answerTokens, checkTypedAnswer, levenshtein, normalizeAnswer } from './answerCheck.js';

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

describe('multi-word answers', () => {
  it('normalizes case, whitespace and punctuation', () => {
    expect(answerTokens('  Learn   the ROPES! ')).toEqual(['learn', 'the', 'ropes']);
    expect(checkTypedAnswer('learn  the ropes.', 'Learn the ropes').result).toBe('EXACT');
    expect(checkTypedAnswer('break the ice', 'break, the ice').result).toBe('EXACT');
    expect(checkTypedAnswer('well being', 'well-being').result).toBe('EXACT');
    expect(checkTypedAnswer('on one’s toes', "on one's toes").result).toBe('EXACT');
  });

  it('applies the typo tolerance per token', () => {
    expect(checkTypedAnswer('lern the ropes', 'learn the ropes').result).toBe('TYPO');
    expect(checkTypedAnswer('make a decison', 'make a decision').rating).toBe('HARD');
    // "ropez" is one edit away and 5 letters: tolerated per token.
    expect(checkTypedAnswer('learn the ropez', 'learn the ropes').result).toBe('TYPO');
  });

  it('does not tolerate typos in short tokens or two typos in one token', () => {
    expect(checkTypedAnswer('take a breaks', 'take a break').result).toBe('TYPO');
    expect(checkTypedAnswer('tak a break', 'take a break').result).toBe('WRONG');
    expect(checkTypedAnswer('maek a decision', 'make a decision').result).toBe('WRONG');
    expect(checkTypedAnswer('make a decisoin', 'make a decision').result).toBe('WRONG');
  });

  it('needs the same number of words', () => {
    expect(checkTypedAnswer('learn ropes', 'learn the ropes').result).toBe('WRONG');
    expect(checkTypedAnswer('learn the ropes now', 'learn the ropes').result).toBe('WRONG');
  });
});
