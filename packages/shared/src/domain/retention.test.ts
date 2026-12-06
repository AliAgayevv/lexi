import { describe, expect, it } from 'vitest';
import type { Rating, ReviewSource } from '../enums.js';
import { RETENTION_MIN_REVIEWS, trueRetention, type RetentionLog } from './retention.js';

let clock = 0;
const log = (
  wordId: string,
  reviewDay: string,
  rating: Rating = 'GOOD',
  source: ReviewSource = 'SESSION',
): RetentionLog => ({
  wordId,
  reviewDay,
  rating,
  source,
  reviewedAt: new Date(Date.UTC(2026, 0, 1) + clock++),
});
const window = { fromDay: '2026-11-07', toDay: '2026-12-06' };

describe('trueRetention', () => {
  it('counts the first SESSION / SENTENCE_TASK rating a day after a previous review', () => {
    const r = trueRetention(
      [
        log('a', '2026-12-01', 'GOOD', 'INTRO_RECALL'),
        log('a', '2026-12-02', 'HARD', 'SENTENCE_TASK'),
        log('a', '2026-12-05', 'AGAIN'),
      ],
      window,
    );
    expect(r).toMatchObject({ reviews: 2, passed: 1 });
  });

  it('ignores same-day retries and practice', () => {
    const r = trueRetention(
      [
        log('a', '2026-12-01'),
        log('a', '2026-12-03', 'AGAIN'),
        log('a', '2026-12-03', 'GOOD'),
        log('a', '2026-12-03', 'EASY'),
      ],
      window,
    );
    expect(r).toMatchObject({ reviews: 1, passed: 0 });
  });

  it('never counts quiz answers or the intro recall round', () => {
    const r = trueRetention(
      [
        log('a', '2026-12-01'),
        log('a', '2026-12-02', 'GOOD', 'QUIZ_NOTIFICATION'),
        log('b', '2026-12-01', 'GOOD', 'INTRO_RECALL'),
        log('b', '2026-12-01', 'GOOD', 'INTRO_RECALL'),
      ],
      window,
    );
    expect(r.reviews).toBe(0);
  });

  it('needs a review on an earlier day (a quiz earlier the same day counts as previous)', () => {
    expect(trueRetention([log('a', '2026-12-03')], window).reviews).toBe(0);
    expect(
      trueRetention([log('a', '2026-12-03')], window, new Map([['a', '2026-10-01']])).reviews,
    ).toBe(1);
    const sameDayQuiz = trueRetention(
      [
        log('a', '2026-12-01'),
        log('a', '2026-12-03', 'GOOD', 'QUIZ_NOTIFICATION'),
        log('a', '2026-12-03'),
      ],
      window,
    );
    expect(sameDayQuiz.reviews).toBe(0);
  });

  it('only counts days inside the window', () => {
    const r = trueRetention(
      [log('a', '2026-11-05'), log('a', '2026-11-06'), log('a', '2026-11-07')],
      window,
    );
    expect(r.reviews).toBe(1);
  });

  it('reports "not enough data" below 30 reviews', () => {
    const logs = (n: number) =>
      Array.from({ length: n }, (_, i) => [
        log(`w${i}`, '2026-11-20'),
        log(`w${i}`, '2026-12-01', i % 10 === 0 ? 'AGAIN' : 'GOOD'),
      ]).flat();
    expect(trueRetention(logs(RETENTION_MIN_REVIEWS - 1), window).retention).toBeNull();
    const full = trueRetention(logs(RETENTION_MIN_REVIEWS), window);
    expect(full).toEqual({ reviews: 30, passed: 27, retention: 0.9 });
  });
});
