import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyRating,
  createScheduler,
  emptyCard,
  previewRatings,
  shouldSchedule,
  type FsrsScheduler,
} from './scheduler.js';

let scheduler: FsrsScheduler;
beforeAll(async () => {
  scheduler = await createScheduler();
});

const DAY = 86_400_000;
const t0 = new Date('2026-12-01T10:00:00Z');

describe('applyRating', () => {
  it('first GOOD moves a new card to REVIEW with a multi-day interval', () => {
    const card = applyRating(scheduler, 'w1', emptyCard(t0), 'GOOD', t0);
    expect(card.state).toBe('REVIEW');
    expect(card.reps).toBe(1);
    expect(card.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(card.due.getTime()).toBeGreaterThanOrEqual(t0.getTime() + DAY);
    expect(card.lastReview).toEqual(t0);
  });

  it('is day-based: AGAIN brings a card back no sooner than tomorrow', () => {
    const learned = applyRating(scheduler, 'w1', emptyCard(t0), 'GOOD', t0);
    const later = learned.due;
    const failed = applyRating(scheduler, 'w1', learned, 'AGAIN', later);
    expect(failed.lapses).toBe(1);
    expect(failed.due.getTime() - later.getTime()).toBeGreaterThanOrEqual(DAY - 1000);
    expect(Number.isInteger(failed.scheduledDays)).toBe(true);
  });

  it('intervals expand with successive GOOD ratings', () => {
    let card = applyRating(scheduler, 'w2', emptyCard(t0), 'GOOD', t0);
    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      card = applyRating(scheduler, 'w2', card, 'GOOD', card.due);
      intervals.push(card.scheduledDays);
    }
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeGreaterThan(intervals[i - 1] ?? 0);
    }
  });

  it('ratings order intervals: AGAIN < HARD < GOOD < EASY', () => {
    const base = applyRating(scheduler, 'w3', emptyCard(t0), 'GOOD', t0);
    const days = (['AGAIN', 'HARD', 'GOOD', 'EASY'] as const).map(
      (r) => applyRating(scheduler, 'w3', base, r, base.due).scheduledDays,
    );
    expect(days).toEqual([...days].sort((a, b) => a - b));
    expect(new Set(days).size).toBe(4);
  });

  it('does not mutate its input and is deterministic', () => {
    const card = emptyCard(t0);
    const snapshot = structuredClone(card);
    const a = applyRating(scheduler, 'w4', card, 'GOOD', t0);
    const b = applyRating(scheduler, 'w4', card, 'GOOD', t0);
    expect(card).toEqual(snapshot);
    expect(a).toEqual(b);
  });

  it('records elapsed days since the previous review', () => {
    const first = applyRating(scheduler, 'w5', emptyCard(t0), 'GOOD', t0);
    const second = applyRating(scheduler, 'w5', first, 'GOOD', new Date(t0.getTime() + 5 * DAY));
    expect(second.elapsedDays).toBe(5);
  });
});

describe('shouldSchedule', () => {
  it('only the first rating of the day schedules', () => {
    expect(shouldSchedule('SESSION', false)).toBe(true);
    expect(shouldSchedule('SESSION', true)).toBe(false);
    expect(shouldSchedule('SENTENCE_TASK', false)).toBe(true);
  });
  it('quiz answers never schedule', () => {
    expect(shouldSchedule('QUIZ_NOTIFICATION', false)).toBe(false);
  });
});

describe('previewRatings', () => {
  it('matches what applyRating would schedule for each rating', () => {
    const learned = applyRating(scheduler, 'w3', emptyCard(t0), 'GOOD', t0);
    const at = learned.due;
    const preview = previewRatings(scheduler, 'w3', learned, at);
    for (const rating of ['AGAIN', 'HARD', 'GOOD', 'EASY'] as const) {
      expect(preview[rating]).toEqual(applyRating(scheduler, 'w3', learned, rating, at).due);
    }
  });

  it('orders the due dates from AGAIN to EASY and never sooner than tomorrow', () => {
    const preview = previewRatings(scheduler, 'w4', emptyCard(t0), t0);
    expect(preview.AGAIN.getTime()).toBeGreaterThanOrEqual(t0.getTime() + DAY - 1000);
    expect(preview.HARD.getTime()).toBeGreaterThanOrEqual(preview.AGAIN.getTime());
    expect(preview.GOOD.getTime()).toBeGreaterThanOrEqual(preview.HARD.getTime());
    expect(preview.EASY.getTime()).toBeGreaterThan(preview.GOOD.getTime());
  });
});
