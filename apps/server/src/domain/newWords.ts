import {
  bandIndex,
  FREQUENCY_BANDS,
  normalizeGroup,
  type EntryType,
  type QueueOrder,
} from '@lexi/shared';

export interface QueuedWord {
  id: string;
  confusableGroup: string | null;
}

/**
 * Takes up to `cap` words from the queue in FIFO order (the caller sorts by queuedAt),
 * skipping any word whose confusable group is already among today's picks or in
 * `excludeGroups`. Skipped words stay at the front of the queue for a later day.
 */
export function pickNewWords<T extends QueuedWord>(
  queue: readonly T[],
  cap: number,
  excludeGroups: ReadonlySet<string> = new Set(),
): T[] {
  const picked: T[] = [];
  const usedGroups = new Set<string>();
  for (const g of excludeGroups) {
    const n = normalizeGroup(g);
    if (n) usedGroups.add(n);
  }
  for (const word of queue) {
    if (picked.length >= cap) break;
    const group = normalizeGroup(word.confusableGroup);
    if (group && usedGroups.has(group)) continue;
    picked.push(word);
    if (group) usedGroups.add(group);
  }
  return picked;
}

/** Queued longer than this, a word is introduced first even in FREQUENCY order. */
export const STALE_QUEUE_DAYS = 30;
const DAY_MS = 86_400_000;

export interface OrderableWord extends QueuedWord {
  queuedAt: Date;
  frequencyRank: number | null;
  entryType: EntryType;
}

const byQueuedAt = (a: OrderableWord, b: OrderableWord) =>
  a.queuedAt.getTime() - b.queuedAt.getTime();

/**
 * Orders the queue before `pickNewWords`.
 *
 * - FIFO: by queuedAt.
 * - FREQUENCY: words queued for more than 30 days come first (FIFO among themselves); the
 *   rest go by band (Top 3k → 3–5k → 5–9k → Rare), by rank within a band. The Rare band
 *   (unranked words and idioms included) is FIFO, so a missing rank never sinks a word to
 *   the very end.
 */
export function orderQueue<T extends OrderableWord>(
  queue: readonly T[],
  order: QueueOrder,
  now: Date,
): T[] {
  if (order === 'FIFO') return [...queue].sort(byQueuedAt);
  const staleBefore = now.getTime() - STALE_QUEUE_DAYS * DAY_MS;
  const stale = queue.filter((w) => w.queuedAt.getTime() < staleBefore).sort(byQueuedAt);
  const rest = queue
    .filter((w) => w.queuedAt.getTime() >= staleBefore)
    .map((w) => ({ w, band: bandIndex(w.frequencyRank, w.entryType) }))
    .sort((a, b) => {
      if (a.band !== b.band) return a.band - b.band;
      const rare = a.band === FREQUENCY_BANDS.indexOf('RARE');
      if (!rare && a.w.frequencyRank !== b.w.frequencyRank) {
        return (a.w.frequencyRank ?? 0) - (b.w.frequencyRank ?? 0);
      }
      return byQueuedAt(a.w, b.w);
    })
    .map((x) => x.w);
  return [...stale, ...rest];
}
