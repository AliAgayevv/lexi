import { SOURCE_TITLE_MAX, TRANSLATION_MAX } from '../schemas/words.js';
import { normalizeTerm } from './text.js';

export interface BulkWord {
  /** 1-based line number in the paste. */
  line: number;
  term: string;
  definition: string;
  examples: string[];
  /** Optional 4th column: native-language meaning. */
  translation: string | null;
  /** Optional 5th column: where the word was found (source type defaults to OTHER). */
  sourceTitle: string | null;
}

export interface BulkParseError {
  line: number;
  message: string;
}

/** A line with a term but without a definition or example: "Fill missing" can complete it. */
export interface BulkIncomplete {
  line: number;
  term: string;
  definition: string | null;
  example: string | null;
  translation: string | null;
  sourceTitle: string | null;
}

export interface BulkParseResult {
  words: BulkWord[];
  incomplete: BulkIncomplete[];
  errors: BulkParseError[];
}

export const BULK_FORMAT = 'word | definition | example | turkish | source title';
const MAX_COLUMNS = 5;

/**
 * Parses bulk input, one word per line: `word | definition | example | turkish | source title`.
 * The 4th column (native-language meaning) and the 5th (source title) are optional; leave
 * the 4th empty to give only a title (`word | definition | example | | Dune`). Lines without a definition or
 * example (e.g. just a term) go to `incomplete`, to be filled by suggestions. Blank lines and lines starting
 * with `#` are ignored. Line numbers are 1-based.
 */
export function parseBulkLines(input: string): BulkParseResult {
  const words: BulkWord[] = [];
  const incomplete: BulkIncomplete[] = [];
  const errors: BulkParseError[] = [];

  input.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const lineNo = index + 1;
    const parts = line.split('|').map((p) => p.trim());
    const [term = '', definition = '', example = '', translation = '', sourceTitle = ''] = parts;

    if (parts.length > MAX_COLUMNS) {
      return errors.push({
        line: lineNo,
        message: `Use at most ${MAX_COLUMNS} columns: ${BULK_FORMAT}`,
      });
    }
    if (term === '') return errors.push({ line: lineNo, message: 'Missing term' });
    if (translation.length > TRANSLATION_MAX) {
      return errors.push({
        line: lineNo,
        message: `Meaning is longer than ${TRANSLATION_MAX} characters`,
      });
    }
    if (sourceTitle.length > SOURCE_TITLE_MAX) {
      return errors.push({
        line: lineNo,
        message: `Source title is longer than ${SOURCE_TITLE_MAX} characters`,
      });
    }
    if (definition === '' || example === '') {
      return incomplete.push({
        line: lineNo,
        term,
        definition: definition || null,
        example: example || null,
        translation: translation || null,
        sourceTitle: sourceTitle || null,
      });
    }
    words.push({
      line: lineNo,
      term,
      definition,
      examples: [example],
      translation: translation || null,
      sourceTitle: sourceTitle || null,
    });
    return undefined;
  });

  return { words, incomplete, errors };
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
