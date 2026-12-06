import { READING_MAX_TARGETS, READING_MIN_TARGETS } from '@lexi/shared';

export const READING_RECENT_DAYS = 14;
export const READING_DUE_AHEAD_DAYS = 3;
const DAY_MS = 86_400_000;

export interface ReadingCandidate {
  id: string;
  status: 'QUEUED' | 'LEARNING' | 'LEARNED';
  introducedAt: Date | null;
  due: Date;
  stability: number;
}

/**
 * Target words for the daily reading: words introduced in the last 14 days and words due in
 * the next 3 days, never queued ones; the least stable first, up to 8. Fewer than 3 → none.
 */
export function selectReadingTargets<T extends ReadingCandidate>(
  words: readonly T[],
  now: Date,
): T[] {
  const recentSince = now.getTime() - READING_RECENT_DAYS * DAY_MS;
  const dueBefore = now.getTime() + READING_DUE_AHEAD_DAYS * DAY_MS;
  const picked = words
    .filter((w) => w.status !== 'QUEUED')
    .filter(
      (w) =>
        (w.introducedAt !== null && w.introducedAt.getTime() >= recentSince) ||
        w.due.getTime() <= dueBefore,
    )
    .sort((a, b) => a.stability - b.stability || a.due.getTime() - b.due.getTime())
    .slice(0, READING_MAX_TARGETS);
  return picked.length >= READING_MIN_TARGETS ? picked : [];
}

/** One READING encounter per target word that appears in the passage. */
export function readingEncounterRows(
  passage: { id: string; title: string },
  targets: readonly { wordId: string; found: boolean }[],
) {
  return targets
    .filter((t) => t.found)
    .map((t) => ({
      wordId: t.wordId,
      kind: 'READING' as const,
      sourceTitle: passage.title,
      readingPassageId: passage.id,
    }));
}
