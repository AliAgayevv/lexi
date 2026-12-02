import { describe, expect, it } from 'vitest';
import { pickNewWords } from './newWords.js';

const w = (id: string, confusableGroup: string | null = null) => ({ id, confusableGroup });

describe('pickNewWords', () => {
  it('takes words in FIFO order up to the cap', () => {
    expect(pickNewWords([w('a'), w('b'), w('c')], 2).map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('skips a word whose confusable group was already picked today', () => {
    const queue = [
      w('reluctant', 'reluctant/hesitant'),
      w('hesitant', 'Reluctant / Hesitant'),
      w('vague'),
      w('ambiguous'),
    ];
    expect(pickNewWords(queue, 3).map((x) => x.id)).toEqual(['reluctant', 'vague', 'ambiguous']);
  });

  it('honours extra excluded groups', () => {
    const queue = [w('affect', 'affect/effect'), w('wary')];
    expect(pickNewWords(queue, 2, new Set(['affect/effect'])).map((x) => x.id)).toEqual(['wary']);
  });

  it('handles a zero cap and an empty queue', () => {
    expect(pickNewWords([w('a')], 0)).toEqual([]);
    expect(pickNewWords([], 6)).toEqual([]);
  });
});
