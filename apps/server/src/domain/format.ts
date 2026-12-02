import type { ReviewFormat } from '@lexi/shared';

/** Below these, a card is still young and is reviewed by recognition. */
export const PRODUCTION_MIN_REPS = 2;
export const PRODUCTION_MIN_STABILITY_DAYS = 3;

/**
 * Young cards (reps < 2 or stability < 3 days) → RECOGNITION (word → meaning).
 * Mature cards alternate PRODUCTION (definition → type the word) and CLOZE (sentence with
 * a blank → type the word), by reps parity. CLOZE needs an example that contains the word.
 */
export function chooseFormat(
  card: { reps: number; stability: number },
  hasCloze: boolean,
): ReviewFormat {
  if (card.reps < PRODUCTION_MIN_REPS || card.stability < PRODUCTION_MIN_STABILITY_DAYS) {
    return 'RECOGNITION';
  }
  if (card.reps % 2 === 0 || !hasCloze) return 'PRODUCTION';
  return 'CLOZE';
}
