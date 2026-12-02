export interface TextSegment {
  text: string;
  /** True for the part to emphasise. */
  mark: boolean;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Splits `sentence` so the first occurrence of `term` is marked, including simple
 * inflections ("deter" → "deterred", "mitigate" → "mitigating"). Multi-word terms match
 * as a phrase. Returns one unmarked segment when the term is not found.
 */
export function highlightTerm(sentence: string, term: string): TextSegment[] {
  const t = term.trim();
  if (t === '') return [{ text: sentence, mark: false }];
  let pattern: RegExp;
  if (/\s/.test(t)) {
    pattern = new RegExp(t.split(/\s+/).map(escapeRegExp).join('\\s+'), 'i');
  } else {
    // Drop a final "e" so "-ing"/"-ed" forms still match ("hesitate" → "hesitating").
    const stem = t.length > 3 && /e$/i.test(t) ? t.slice(0, -1) : t;
    pattern = new RegExp(`(?<![\\p{L}])${escapeRegExp(stem)}[\\p{L}'-]*`, 'iu');
  }
  const match = pattern.exec(sentence);
  if (!match) return [{ text: sentence, mark: false }];
  const start = match.index;
  const end = start + match[0].length;
  return [
    { text: sentence.slice(0, start), mark: false },
    { text: sentence.slice(start, end), mark: true },
    { text: sentence.slice(end), mark: false },
  ].filter((s) => s.text !== '');
}
