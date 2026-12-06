import { describe, expect, it } from 'vitest';
import { orderQueue, pickNewWords, type OrderableWord } from './newWords.js';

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

describe('orderQueue', () => {
  const NOW = new Date('2026-12-06T12:00:00Z');
  const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
  const q = (
    id: string,
    queuedDaysAgo: number,
    frequencyRank: number | null,
    entryType: OrderableWord['entryType'] = 'WORD',
    confusableGroup: string | null = null,
  ): OrderableWord => ({
    id,
    queuedAt: daysAgo(queuedDaysAgo),
    frequencyRank,
    entryType,
    confusableGroup,
  });
  const ids = (words: readonly OrderableWord[]) => words.map((x) => x.id);

  it('FIFO orders by queuedAt only', () => {
    const queue = [q('b', 2, 10), q('a', 5, 9000), q('c', 1, null)];
    expect(ids(orderQueue(queue, 'FIFO', NOW))).toEqual(['a', 'b', 'c']);
  });

  it('FREQUENCY puts the most common first, by rank within a band', () => {
    const queue = [q('rare', 3, 15000), q('k4', 2, 4000), q('top2', 1, 2000), q('top1', 4, 500)];
    expect(ids(orderQueue(queue, 'FREQUENCY', NOW))).toEqual(['top1', 'top2', 'k4', 'rare']);
  });

  it('puts words queued over 30 days first, FIFO among themselves', () => {
    const queue = [
      q('fresh-top', 1, 10),
      q('old-rare', 31, null),
      q('older-rare', 40, 20000),
      q('old-top', 35, 50),
    ];
    expect(ids(orderQueue(queue, 'FREQUENCY', NOW))).toEqual([
      'older-rare',
      'old-top',
      'old-rare',
      'fresh-top',
    ]);
  });

  it('sorts unranked words and idioms inside the Rare band (FIFO), not after it', () => {
    const queue = [
      q('rare-ranked-new', 1, 12000),
      q('unranked-old', 5, null),
      q('idiom', 3, null, 'IDIOM'),
      q('k5', 2, 6000),
    ];
    expect(ids(orderQueue(queue, 'FREQUENCY', NOW))).toEqual([
      'k5',
      'unranked-old',
      'idiom',
      'rare-ranked-new',
    ]);
  });

  it('still applies the confusable-group rule after ordering', () => {
    const queue = [
      q('hesitant', 1, 4000, 'WORD', 'reluctant/hesitant'),
      q('reluctant', 2, 1500, 'WORD', 'reluctant/hesitant'),
      q('vague', 3, 2500),
      q('frugal', 4, 9500),
    ];
    const ordered = orderQueue(queue, 'FREQUENCY', NOW);
    expect(ids(ordered)).toEqual(['reluctant', 'vague', 'hesitant', 'frugal']);
    expect(ids(pickNewWords(ordered, 3))).toEqual(['reluctant', 'vague', 'frugal']);
  });
});
