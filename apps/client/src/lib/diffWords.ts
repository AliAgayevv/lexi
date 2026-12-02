import type { TextSegment } from './highlightTerm';

/** Words compare case-insensitively and without surrounding punctuation. */
const norm = (token: string) =>
  token.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/**
 * Marks the words of `corrected` that are not in `original` (word-level LCS), so the
 * AI's fix can be highlighted. Adjacent changed words merge into one segment.
 */
export function diffWords(original: string, corrected: string): TextSegment[] {
  const a = original.split(/\s+/).filter(Boolean).map(norm);
  const parts = corrected.split(/(\s+)/).filter((p) => p !== '');
  const words = parts.filter((p) => !/^\s+$/.test(p));
  const b = words.map(norm);

  // LCS table over words.
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const row = dp[i] as number[];
      row[j] =
        a[i] === b[j]
          ? ((dp[i + 1] as number[])[j + 1] as number) + 1
          : Math.max((dp[i + 1] as number[])[j] as number, row[j + 1] as number);
    }
  }
  const kept = new Array<boolean>(b.length).fill(false);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) {
      kept[j] = true;
      i++;
      j++;
    } else if (((dp[i + 1] as number[])[j] as number) >= ((dp[i] as number[])[j + 1] as number)) {
      i++;
    } else {
      j++;
    }
  }

  const segments: TextSegment[] = [];
  let wordIndex = 0;
  parts.forEach((part, k) => {
    const isSpace = /^\s+$/.test(part);
    let mark: boolean;
    if (isSpace) {
      // A space is marked only between two changed words.
      const prevWord = wordIndex - 1;
      const nextIsChanged = parts[k + 1] !== undefined && kept[wordIndex] === false;
      mark = prevWord >= 0 && kept[prevWord] === false && nextIsChanged;
    } else {
      mark = kept[wordIndex] === false && b[wordIndex] !== '';
      wordIndex++;
    }
    const last = segments[segments.length - 1];
    if (last && last.mark === mark) last.text += part;
    else segments.push({ text: part, mark });
  });
  return segments;
}
