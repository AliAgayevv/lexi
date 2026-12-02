import { describe, expect, it } from 'vitest';
import {
  buildReviewQueue,
  deriveSessionStep,
  seededShuffle,
  type QueueLog,
} from './reviewQueue.js';

const at = (min: number) => new Date(Date.UTC(2026, 11, 2, 8, min));
const log = (
  wordId: string,
  rating: QueueLog['rating'],
  min: number,
  source: QueueLog['source'] = 'SESSION',
): QueueLog => ({
  wordId,
  rating,
  source,
  reviewedAt: at(min),
});

describe('seededShuffle', () => {
  it('is deterministic per seed and keeps all items', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const one = seededShuffle(items, 'session-1');
    expect(seededShuffle(items, 'session-1')).toEqual(one);
    expect([...one].sort()).toEqual(items);
    expect(seededShuffle(items, 'session-2')).not.toEqual(one);
  });
});

describe('buildReviewQueue', () => {
  const base = { excludeIds: new Set<string>(), seed: 's' };

  it('returns due cards not yet reviewed today', () => {
    const q = buildReviewQueue({
      ...base,
      dueToday: ['a', 'b', 'c'],
      todaysLogs: [log('b', 'GOOD', 1)],
    });
    expect(q.map((i) => i.wordId).sort()).toEqual(['a', 'c']);
    expect(q.every((i) => !i.isRetry)).toBe(true);
  });

  it('brings AGAIN cards back at the end until answered correctly', () => {
    const q = buildReviewQueue({
      ...base,
      dueToday: ['a', 'b'],
      todaysLogs: [
        log('x', 'AGAIN', 1),
        log('y', 'AGAIN', 2),
        log('y', 'GOOD', 3),
        log('z', 'AGAIN', 4),
      ],
    });
    expect(q.slice(-2)).toEqual([
      { wordId: 'x', isRetry: true },
      { wordId: 'z', isRetry: true },
    ]);
    expect(q.map((i) => i.wordId)).not.toContain('y');
  });

  it('excludes sentence-task words', () => {
    const q = buildReviewQueue({
      ...base,
      dueToday: ['a', 'b'],
      todaysLogs: [],
      excludeIds: new Set(['a']),
    });
    expect(q.map((i) => i.wordId)).toEqual(['b']);
  });

  it('ignores quiz and sentence logs', () => {
    const q = buildReviewQueue({
      ...base,
      dueToday: ['a'],
      todaysLogs: [
        log('a', 'AGAIN', 1, 'QUIZ_NOTIFICATION'),
        log('b', 'AGAIN', 2, 'SENTENCE_TASK'),
      ],
    });
    expect(q).toEqual([{ wordId: 'a', isRetry: false }]);
  });

  it('keeps the same order across calls (resumable)', () => {
    const input = { ...base, dueToday: ['a', 'b', 'c', 'd', 'e'], todaysLogs: [] };
    expect(buildReviewQueue(input)).toEqual(buildReviewQueue(input));
  });
});

describe('deriveSessionStep', () => {
  it('follows Reviews → Sentences → New words → Done', () => {
    expect(deriveSessionStep({ reviews: 2, sentences: 3, newWords: 6 })).toBe('REVIEWS');
    expect(deriveSessionStep({ reviews: 0, sentences: 3, newWords: 6 })).toBe('SENTENCES');
    expect(deriveSessionStep({ reviews: 0, sentences: 0, newWords: 6 })).toBe('NEW_WORDS');
    expect(deriveSessionStep({ reviews: 0, sentences: 0, newWords: 0 })).toBe('DONE');
  });
});
