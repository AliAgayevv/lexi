import { TRANSLATION_MAX } from '../schemas/words.js';
import { normalizeTerm } from './text.js';

export interface BulkWord {
  term: string;
  definition: string;
  examples: string[];
  /** Optional 4th column: native-language meaning. */
  translation: string | null;
}

export interface BulkParseError {
  line: number;
  message: string;
}

export interface BulkParseResult {
  words: BulkWord[];
  errors: BulkParseError[];
}

export const BULK_FORMAT = 'word | definition | example | turkish';

/**
 * Parses bulk input, one word per line: `word | definition | example | turkish`.
 * The 4th column (native-language meaning) is optional. Blank lines and lines starting
 * with `#` are ignored. Line numbers are 1-based.
 */
export function parseBulkLines(input: string): BulkParseResult {
  const words: BulkWord[] = [];
  const errors: BulkParseError[] = [];

  input.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const lineNo = index + 1;
    const parts = line.split('|').map((p) => p.trim());
    const [term = '', definition = '', example = '', translation = ''] = parts;

    if (parts.length > 4) {
      return errors.push({ line: lineNo, message: `Use at most 4 columns: ${BULK_FORMAT}` });
    }
    if (term === '') return errors.push({ line: lineNo, message: 'Missing term' });
    if (definition === '') return errors.push({ line: lineNo, message: 'Missing definition' });
    if (example === '') return errors.push({ line: lineNo, message: 'Missing example sentence' });
    if (translation.length > TRANSLATION_MAX) {
      return errors.push({
        line: lineNo,
        message: `Meaning is longer than ${TRANSLATION_MAX} characters`,
      });
    }
    words.push({ term, definition, examples: [example], translation: translation || null });
    return undefined;
  });

  return { words, errors };
}

/**
 * Returns the terms (as given) that already exist, or that repeat within `terms` itself.
 * `existingNormalized` must contain normalized terms (see `normalizeTerm`).
 */
export function findDuplicateTerms(
  terms: readonly string[],
  existingNormalized: ReadonlySet<string>,
): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const term of terms) {
    const key = normalizeTerm(term);
    if (existingNormalized.has(key) || seen.has(key)) duplicates.push(term);
    seen.add(key);
  }
  return duplicates;
}
