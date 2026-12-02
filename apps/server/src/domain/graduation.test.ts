import { describe, expect, it } from 'vitest';
import { countSuccessDays, shouldGraduate, type GraduationLog } from './graduation.js';

const log = (
  reviewDay: string,
  rating: GraduationLog['rating'],
  extra: Partial<GraduationLog> = {},
): GraduationLog => ({
  reviewDay,
  rating,
  scheduled: true,
  source: 'SESSION',
  reviewedAt: new Date(`${reviewDay}T10:00:00Z`),
  ...extra,
});

describe('countSuccessDays', () => {
  it('counts distinct days with GOOD or EASY', () => {
    expect(
      countSuccessDays(
        [log('2026-12-01', 'GOOD'), log('2026-12-01', 'EASY'), log('2026-12-03', 'EASY')],
        null,
      ),
    ).toBe(2);
  });

  it('ignores AGAIN and HARD', () => {
    expect(countSuccessDays([log('2026-12-01', 'AGAIN'), log('2026-12-02', 'HARD')], null)).toBe(0);
  });

  it('ignores unscheduled repeats and quiz answers', () => {
    expect(
      countSuccessDays(
        [
          log('2026-12-01', 'GOOD', { scheduled: false }),
          log('2026-12-02', 'GOOD', { scheduled: false, source: 'QUIZ_NOTIFICATION' }),
        ],
        null,
      ),
    ).toBe(0);
  });

  it('ignores logs from before the current introduction', () => {
    expect(
      countSuccessDays(
        [log('2026-11-01', 'GOOD'), log('2026-12-05', 'GOOD')],
        new Date('2026-12-01T00:00:00Z'),
      ),
    ).toBe(1);
  });

  it('counts sentence-task successes', () => {
    expect(countSuccessDays([log('2026-12-01', 'GOOD', { source: 'SENTENCE_TASK' })], null)).toBe(
      1,
    );
  });
});

describe('shouldGraduate', () => {
  const three = [log('2026-12-01', 'GOOD'), log('2026-12-04', 'GOOD'), log('2026-12-12', 'EASY')];
  it('graduates a LEARNING word after 3 success days', () => {
    expect(shouldGraduate('LEARNING', three, null)).toBe(true);
    expect(shouldGraduate('LEARNING', three.slice(0, 2), null)).toBe(false);
  });
  it('only LEARNING words graduate', () => {
    expect(shouldGraduate('LEARNED', three, null)).toBe(false);
    expect(shouldGraduate('QUEUED', three, null)).toBe(false);
  });
});
