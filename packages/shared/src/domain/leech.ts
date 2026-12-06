/** Lapses after saving a hint before "Hint not helping? Edit it" appears. */
export const HINT_NOT_HELPING_LAPSES = 2;

export interface LeechFields {
  isLeech: boolean;
  lapses: number;
  leechSnoozedUntilLapses: number | null;
  mnemonic: string | null;
  mnemonicSetAtLapses: number | null;
}

/** A word becomes a leech at `threshold` lapses and stays one (until moved back to the queue). */
export function isLeechAfter(wasLeech: boolean, lapses: number, threshold: number): boolean {
  return wasLeech || lapses >= threshold;
}

/** "Not now": hide the banner until the next lapse. */
export function snoozeUntilLapses(lapses: number): number {
  return lapses + 1;
}

export type LeechPrompt = 'BANNER' | 'EDIT_HINT';

/**
 * What a leech's review shows after the answer: the "add a memory hint?" banner (no hint
 * yet, not snoozed), a small "Hint not helping? Edit it" link (the hint is saved but the
 * word lapsed 2 more times since), or nothing.
 */
export function leechPrompt(w: LeechFields): LeechPrompt | null {
  if (!w.isLeech) return null;
  if (w.mnemonic) {
    const since = w.mnemonicSetAtLapses ?? w.lapses;
    return w.lapses >= since + HINT_NOT_HELPING_LAPSES ? 'EDIT_HINT' : null;
  }
  if (w.leechSnoozedUntilLapses !== null && w.lapses < w.leechSnoozedUntilLapses) return null;
  return 'BANNER';
}
