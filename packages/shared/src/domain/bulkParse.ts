import { normalizeTerm } from './text.js';

export interface BulkWord {
  term: string;
  definition: string;
  examples: string[];
}

export interface BulkParseError {
  line: number;
  message: string;
}

export interface BulkParseResult {
  words: BulkWord[];
  errors: BulkParseError[];
}

/**
 * Parses bulk input, one word per line: `term | definition | example`.
 * Extra `|`-separated fields are treated as additional examples (max 3).
 * Blank lines and lines starting with `#` are ignored. Line numbers are 1-based.
 */
export function parseBulkLines(input: string): BulkParseResult {
  const words: BulkWord[] = [];
  const errors: BulkParseError[] = [];

  input.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const lineNo = index + 1;
    const parts = line.split('|').map((p) => p.trim());
    const [term = '', definition = '', ...rest] = parts;
    const examples = rest.filter((e) => e !== '');

    if (term === '') return errors.push({ line: lineNo, message: 'Missing term' });
    if (definition === '') return errors.push({ line: lineNo, message: 'Missing definition' });
    if (examples.length === 0) {
      return errors.push({ line: lineNo, message: 'Missing example sentence' });
    }
    if (examples.length > 3) {
      return errors.push({ line: lineNo, message: 'At most 3 example sentences' });
    }
    words.push({ term, definition, examples });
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
