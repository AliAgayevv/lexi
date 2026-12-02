import { describe, expect, it } from 'vitest';
import { findDuplicateTerms, parseBulkLines } from './bulkParse.js';

describe('parseBulkLines', () => {
  it('parses term | definition | example lines', () => {
    const result = parseBulkLines(
      'meticulous | showing great attention to detail | She kept meticulous notes.\n' +
        '\n' +
        '# a comment\n' +
        'wary | cautious about possible danger | Be wary of strangers. | He was wary of the dog.',
    );
    expect(result.errors).toEqual([]);
    expect(result.words).toEqual([
      {
        term: 'meticulous',
        definition: 'showing great attention to detail',
        examples: ['She kept meticulous notes.'],
      },
      {
        term: 'wary',
        definition: 'cautious about possible danger',
        examples: ['Be wary of strangers.', 'He was wary of the dog.'],
      },
    ]);
  });

  it('reports errors with 1-based line numbers', () => {
    const result = parseBulkLines('ok | def | ex\nno-def\n | def | ex\nterm | def\na|b|1|2|3|4');
    expect(result.words).toHaveLength(1);
    expect(result.errors).toEqual([
      { line: 2, message: 'Missing definition' },
      { line: 3, message: 'Missing term' },
      { line: 4, message: 'Missing example sentence' },
      { line: 5, message: 'At most 3 example sentences' },
    ]);
  });

  it('handles CRLF line endings', () => {
    expect(parseBulkLines('a | b | c\r\nd | e | f').words).toHaveLength(2);
  });
});

describe('findDuplicateTerms', () => {
  it('finds terms that already exist or repeat in the input', () => {
    const existing = new Set(['wary']);
    expect(findDuplicateTerms(['Wary ', 'vague', 'VAGUE', 'keen'], existing)).toEqual([
      'Wary ',
      'VAGUE',
    ]);
  });
});
