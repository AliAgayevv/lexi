import type { Rating, ReviewSource, SessionStep } from '@lexi/shared';

export interface QueueLog {
  wordId: string;
  rating: Rating;
  source: ReviewSource;
  reviewedAt: Date;
}

export interface QueueItem {
  wordId: string;
  isRetry: boolean;
}

/** FNV-1a hash → 32-bit seed. */
function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32 PRNG: deterministic for a given seed. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle with a seeded PRNG: same seed, same order (keeps sessions resumable). */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const rand = mulberry32(hashSeed(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/**
 * Today's remaining review queue.
 *
 * - Fresh cards: due today and not yet reviewed in a session today, shuffled with a stable
 *   seed (the order survives reloads).
 * - Retry cards: their latest session rating today was AGAIN; they come back after the
 *   fresh cards, oldest failure first, until answered correctly.
 *
 * `dueToday` must already exclude NEW cards and queued words; `excludeIds` holds the words
 * whose review today is the sentence task.
 */
export function buildReviewQueue(input: {
  dueToday: readonly string[];
  todaysLogs: readonly QueueLog[];
  excludeIds: ReadonlySet<string>;
  seed: string;
}): QueueItem[] {
  const latest = new Map<string, QueueLog>();
  for (const log of input.todaysLogs) {
    if (log.source !== 'SESSION') continue;
    const prev = latest.get(log.wordId);
    if (!prev || prev.reviewedAt <= log.reviewedAt) latest.set(log.wordId, log);
  }

  const fresh = input.dueToday.filter((id) => !input.excludeIds.has(id) && !latest.has(id));
  const retry = [...latest.values()]
    .filter((log) => log.rating === 'AGAIN' && !input.excludeIds.has(log.wordId))
    .sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime())
    .map((log) => log.wordId);

  return [
    ...seededShuffle([...new Set(fresh)], input.seed).map((wordId) => ({ wordId, isRetry: false })),
    ...retry.map((wordId) => ({ wordId, isRetry: true })),
  ];
}

/** The session moves through its steps in a fixed order; a step ends when nothing is left. */
export function deriveSessionStep(left: {
  reviews: number;
  sentences: number;
  newWords: number;
}): SessionStep {
  if (left.reviews > 0) return 'REVIEWS';
  if (left.sentences > 0) return 'SENTENCES';
  if (left.newWords > 0) return 'NEW_WORDS';
  return 'DONE';
}
