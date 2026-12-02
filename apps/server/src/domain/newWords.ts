import { normalizeGroup } from '@lexi/shared';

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
