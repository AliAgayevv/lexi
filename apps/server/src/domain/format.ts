import type { ReviewFormat } from '@lexi/shared';

/** Below these, a card is still young and is reviewed by recognition. */
export const PRODUCTION_MIN_REPS = 2;
export const PRODUCTION_MIN_STABILITY_DAYS = 3;

export function isProductionStage(card: { reps: number; stability: number }): boolean {
  return card.reps >= PRODUCTION_MIN_REPS && card.stability >= PRODUCTION_MIN_STABILITY_DAYS;
}

/**
 * Young cards (reps < 2 or stability < 3 days) → RECOGNITION (word → meaning).
 * Mature cards rotate by reps: PRODUCTION (definition → type the word) and CLOZE (sentence
 * with a blank → type the word) alternate by parity; words with a collocation mismatch
 * rotate through PRODUCTION / CLOZE / COLLOCATION_CLOZE instead. A format whose card cannot
 * be built (no example with the word) falls back to PRODUCTION.
 */
export function chooseFormat(
  card: { reps: number; stability: number },
  hasCloze: boolean,
  hasCollocationCloze = false,
): ReviewFormat {
  if (!isProductionStage(card)) return 'RECOGNITION';
  if (hasCollocationCloze) {
    const turn = card.reps % 3;
    if (turn === 2) return 'COLLOCATION_CLOZE';
    if (turn === 1 && hasCloze) return 'CLOZE';
    return 'PRODUCTION';
  }
  if (card.reps % 2 === 0 || !hasCloze) return 'PRODUCTION';
  return 'CLOZE';
}
