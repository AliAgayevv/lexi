import { normalizeTerm, SUGGEST_MAX_CANDIDATES } from '@lexi/shared';

export interface CandidateWord {
  id: string;
  term: string;
  definition: string;
  partOfSpeech: string | null;
  confusableGroup: string | null;
}

/** Levenshtein distance; stops early once it exceeds `max` (returns max + 1). */
export function levenshtein(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      row.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev = row;
  }
  return prev[b.length] ?? 0;
}

const SUFFIXES = [
  'ations',
  'ation',
  'ments',
  'ment',
  'ness',
  'ities',
  'ity',
  'ions',
  'ion',
  'ingly',
  'ings',
  'ing',
  'edly',
  'ed',
  'ers',
  'er',
  'est',
  'ables',
  'able',
  'ibles',
  'ible',
  'ful',
  'ously',
  'ous',
  'ively',
  'ive',
  'ally',
  'al',
  'ly',
  'ies',
  'es',
  's',
  'y',
  'e',
];

/** A crude English stem: drops one common suffix, keeping at least 3 letters. */
export function stem(word: string): string {
  const w = normalizeTerm(word);
  for (const suffix of SUFFIXES) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 3) return w.slice(0, -suffix.length);
  }
  return w;
}

function sharedPrefix(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

const shortPos = (pos: string | null | undefined) => pos?.trim().toLowerCase().split(/\s+/)[0];

/**
 * Existing words the new term could be confused with, for the AI to choose from. Never
 * the whole list: a word qualifies by spelling (Levenshtein ≤ 2), a shared prefix or stem
 * of 4+ letters, or the same part of speech with a shared 3-letter stem. Closest first,
 * at most 20.
 */
export function findConfusableCandidates(
  term: string,
  partOfSpeech: string | null | undefined,
  words: readonly CandidateWord[],
  max = SUGGEST_MAX_CANDIDATES,
): CandidateWord[] {
  const key = normalizeTerm(term);
  if (key.length < 3) return [];
  const keyStem = stem(key);
  const pos = shortPos(partOfSpeech);

  const scored: { word: CandidateWord; score: number }[] = [];
  const seen = new Set<string>([key]);
  for (const word of words) {
    const other = normalizeTerm(word.term);
    if (seen.has(other)) continue;
    const distance = levenshtein(key, other, 2);
    const prefix = sharedPrefix(key, other);
    const stemPrefix = sharedPrefix(keyStem, stem(other));
    const samePos = pos !== undefined && pos === shortPos(word.partOfSpeech);

    let score: number | null = null;
    if (distance <= 2) score = distance;
    else if (prefix >= 4 || stemPrefix >= 4) score = 10 - Math.min(prefix, stemPrefix, 6) / 10;
    else if (samePos && stemPrefix >= 3) score = 20;
    if (score === null) continue;
    seen.add(other);
    scored.push({ word, score: score - Math.max(prefix, stemPrefix) / 100 });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.word.term.localeCompare(b.word.term))
    .slice(0, max)
    .map((s) => s.word);
}
