import { describe, expect, it } from 'vitest';
import {
  readingEncounterRows,
  selectReadingTargets,
  type ReadingCandidate,
} from './readingTargets.js';

const NOW = new Date('2026-12-06T12:00:00Z');
const DAY = 86_400_000;
const w = (
  id: string,
  over: Partial<ReadingCandidate> = {},
): ReadingCandidate & { id: string } => ({
  id,
  status: 'LEARNING',
  introducedAt: new Date(NOW.getTime() - 30 * DAY),
  due: new Date(NOW.getTime() + 20 * DAY),
  stability: 10,
  ...over,
});

describe('selectReadingTargets', () => {
  it('takes words introduced in the last 14 days or due within 3 days, never queued ones', () => {
    const picked = selectReadingTargets(
      [
        w('recent', { introducedAt: new Date(NOW.getTime() - 13 * DAY) }),
        w('due', { due: new Date(NOW.getTime() + 2 * DAY) }),
        w('overdue', { due: new Date(NOW.getTime() - 5 * DAY) }),
        w('old-and-far'),
        w('queued', { status: 'QUEUED', introducedAt: null, due: NOW }),
      ],
      NOW,
    );
    expect(picked.map((x) => x.id).sort()).toEqual(['due', 'overdue', 'recent']);
  });

  it('puts the least stable first and keeps at most 8', () => {
    const many = Array.from({ length: 12 }, (_, i) => w(`w${i}`, { due: NOW, stability: 12 - i }));
    const picked = selectReadingTargets(many, NOW);
    expect(picked).toHaveLength(8);
    expect(picked[0]?.id).toBe('w11');
    expect(picked.map((x) => x.stability)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('returns nothing with fewer than 3 targets', () => {
    expect(selectReadingTargets([w('a', { due: NOW }), w('b', { due: NOW })], NOW)).toEqual([]);
  });
});

describe('readingEncounterRows', () => {
  it('logs one READING encounter per word that appears, linked to the passage', () => {
    expect(
      readingEncounterRows({ id: 'p1', title: 'A rainy day' }, [
        { wordId: 'a', found: true },
        { wordId: 'b', found: false },
      ]),
    ).toEqual([
      { wordId: 'a', kind: 'READING', sourceTitle: 'A rainy day', readingPassageId: 'p1' },
    ]);
  });
});
