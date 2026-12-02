import type { Cloze } from '@lexi/shared';

export const CLOZE_BLANK = '_____';

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Blanks the term out of the first example sentence that contains it. Simple inflections
 * of the last word are matched too ("hesitate" → "hesitated", "carry" → "carried",
 * "meticulous" → "meticulously"); the blanked form is returned as `answer`.
 * Returns null if no example contains the term (e.g. irregular forms), in which case the
 * caller falls back to a definition → word (PRODUCTION) card.
 */
export function buildCloze(examples: readonly string[], term: string): Cloze | null {
  const words = term.trim().split(/\s+/).filter(Boolean);
  const last = words.at(-1);
  if (!last) return null;

  const stem = last.length > 3 && /[ey]$/i.test(last) ? last.slice(0, -1) : last;
  const pattern = [
    ...words.slice(0, -1).map(escapeRegExp),
    `${escapeRegExp(stem)}[\\p{L}'’-]*`,
  ].join('\\s+');
  const re = new RegExp(`(?<!\\p{L})${pattern}`, 'iu');

  for (const example of examples) {
    const match = re.exec(example);
    if (match) {
      return {
        text:
          example.slice(0, match.index) +
          CLOZE_BLANK +
          example.slice(match.index + match[0].length),
        answer: match[0],
      };
    }
  }
  return null;
}
