import { describe, expect, it } from 'vitest';
import {
  averageStudyMinutes,
  suggestNewWordsPerDay,
  type NewWordSuggestionInput,
} from './newWordSuggestion.js';

const NOW = new Date('2026-12-06T18:00:00Z');
const input = (over: Partial<NewWordSuggestionInput> = {}): NewWordSuggestionInput => ({
  averageMinutes: 12,
  retention: 0.9,
  target: 0.9,
  backlogGuardActive: false,
  newWordsPerDay: 6,
  snoozedUntil: null,
  now: NOW,
  ...over,
});

describe('averageStudyMinutes', () => {
  it('sums capped response times per day and averages over days with reviews', () => {
    const logs = [
      { reviewDay: '2026-12-01', responseMs: 30_000 },
      { reviewDay: '2026-12-01', responseMs: 600_000 }, // capped at 60 s
      { reviewDay: '2026-12-03', responseMs: 90_000 }, // capped at 60 s
      { reviewDay: '2026-12-03', responseMs: null },
    ];
    expect(averageStudyMinutes(logs)).toBeCloseTo(((30 + 60) / 60 + 60 / 60) / 2);
    expect(averageStudyMinutes([])).toBeNull();
  });
});

describe('suggestNewWordsPerDay', () => {
  it('suggests +2 when reviews are quick and retention is near target', () => {
    const s = suggestNewWordsPerDay(input({ retention: 0.87 }));
    expect(s).toMatchObject({ direction: 'RAISE', from: 6, to: 8, minutes: 12 });
    expect(s?.message).toBe(
      'Your reviews take about 12 min a day. You could raise new words to 8.',
    );
  });

  it('caps a raise at 15', () => {
    expect(suggestNewWordsPerDay(input({ newWordsPerDay: 14 }))?.to).toBe(15);
    expect(suggestNewWordsPerDay(input({ newWordsPerDay: 15 }))).toBeNull();
  });

  it('does not raise after the backlog guard, below target − 3 pp, or without data', () => {
    expect(suggestNewWordsPerDay(input({ backlogGuardActive: true }))).toBeNull();
    expect(suggestNewWordsPerDay(input({ retention: 0.86 }))).toBeNull();
    expect(suggestNewWordsPerDay(input({ retention: null }))).toBeNull();
    expect(suggestNewWordsPerDay(input({ averageMinutes: 20 }))).toBeNull();
  });

  it('suggests −2 when reviews take over 30 minutes', () => {
    const s = suggestNewWordsPerDay(input({ averageMinutes: 34, newWordsPerDay: 8 }));
    expect(s).toMatchObject({ direction: 'LOWER', to: 6 });
    expect(s?.message).toBe(
      'Your reviews take about 34 min a day. You could lower new words to 6.',
    );
  });

  it('suggests −2 when retention is below target − 5 pp, even if reviews are quick', () => {
    const s = suggestNewWordsPerDay(input({ retention: 0.84, averageMinutes: 10 }));
    expect(s).toMatchObject({ direction: 'LOWER', to: 4, retentionPercent: 84 });
  });

  it('never lowers below 3', () => {
    expect(suggestNewWordsPerDay(input({ averageMinutes: 40, newWordsPerDay: 4 }))?.to).toBe(3);
    expect(suggestNewWordsPerDay(input({ averageMinutes: 40, newWordsPerDay: 3 }))).toBeNull();
  });

  it('suggests nothing in between', () => {
    expect(suggestNewWordsPerDay(input({ averageMinutes: 25 }))).toBeNull();
    expect(suggestNewWordsPerDay(input({ averageMinutes: null }))).toBeNull();
  });

  it('stays hidden while snoozed', () => {
    expect(suggestNewWordsPerDay(input({ snoozedUntil: new Date(NOW.getTime() + 1) }))).toBeNull();
    expect(
      suggestNewWordsPerDay(input({ snoozedUntil: new Date(NOW.getTime() - 1) })),
    ).not.toBeNull();
  });
});
