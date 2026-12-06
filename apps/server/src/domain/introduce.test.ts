import { describe, expect, it } from 'vitest';
import { introAttemptsProblem, introReviewLogs } from './introduce.js';

const a = (wordId: string, rating: 'GOOD' | 'AGAIN' = 'GOOD') => ({ wordId, rating });

describe('introAttemptsProblem', () => {
  const pending = new Set(['w1', 'w2']);
  it('accepts up to 4 attempts per word', () => {
    expect(
      introAttemptsProblem(
        [a('w1', 'AGAIN'), a('w1'), a('w1', 'AGAIN'), a('w1'), a('w2')],
        pending,
      ),
    ).toBeNull();
  });
  it('rejects a 5th attempt', () => {
    const five = [a('w1'), a('w1'), a('w1'), a('w1'), a('w1'), a('w2')];
    expect(introAttemptsProblem(five, pending)).toMatch(/At most 4/);
  });
  it('rejects stray and missing words', () => {
    expect(introAttemptsProblem([a('w1'), a('x')], pending)).toMatch(/not one of today/);
    expect(introAttemptsProblem([a('w1')], pending)).toMatch(/needs a recall attempt/);
  });
});

describe('introReviewLogs', () => {
  it('logs INTRO_RECALL attempts that never schedule (no FSRS writes)', () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const rows = introReviewLogs([a('w1', 'AGAIN'), a('w1'), a('w2')], {
      now,
      reviewDay: new Date('2026-12-06'),
      sessionId: 's1',
    });
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.source).toBe('INTRO_RECALL');
      expect(r.scheduled).toBe(false);
    }
    expect(rows.map((r) => r.reviewedAt.getTime())).toEqual([
      now.getTime() - 3,
      now.getTime() - 2,
      now.getTime() - 1,
    ]);
  });
});
