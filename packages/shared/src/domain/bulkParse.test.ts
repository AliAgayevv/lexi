import { describe, expect, it } from 'vitest';
import { findDuplicateTerms, parseBulkLines } from './bulkParse.js';

describe('parseBulkLines', () => {
  it('parses 3-column lines (no meaning)', () => {
    const result = parseBulkLines(
      'meticulous | showing great attention to detail | She kept meticulous notes.\n' +
        '\n' +
        '# a comment\n',
    );
    expect(result.errors).toEqual([]);
    expect(result.words).toEqual([
      {
        line: 1,
        term: 'meticulous',
        definition: 'showing great attention to detail',
        examples: ['She kept meticulous notes.'],
        translation: null,
        sourceTitle: null,
      },
    ]);
  });

  it('parses the optional 4th column as the native-language meaning', () => {
    const result = parseBulkLines(
      'lather | white bubbles from soap and water | Rub the soap into a lather. | köpük\n' +
        'reluctant | unwilling | She was reluctant to go. | isteksiz, gönülsüz\n' +
        'wary | cautious | Be wary of strangers. |',
    );
    expect(result.errors).toEqual([]);
    expect(result.words.map((w) => w.translation)).toEqual(['köpük', 'isteksiz, gönülsüz', null]);
  });

  it('parses the optional 5th column as the source title', () => {
    const result = parseBulkLines(
      'candid | frank | A candid answer. | samimi | Succession\n' +
        'wary | cautious | Be wary. | | The Wire\n' +
        'lather | | | | Dune\n' +
        'deter | discourage | It deters theft. | caydırmak',
    );
    expect(result.errors).toEqual([]);
    expect(result.words.map((w) => [w.translation, w.sourceTitle])).toEqual([
      ['samimi', 'Succession'],
      [null, 'The Wire'],
      ['caydırmak', null],
    ]);
    expect(result.incomplete[0]?.sourceTitle).toBe('Dune');
  });

  it('rejects a source title over 120 characters', () => {
    expect(parseBulkLines(`a | b | c | | ${'t'.repeat(121)}`).errors).toEqual([
      { line: 1, message: 'Source title is longer than 120 characters' },
    ]);
  });

  it('reports errors with 1-based line numbers', () => {
    const result = parseBulkLines(
      `ok | def | ex\n | def | ex\na|b|1|2|3|4\nx | d | e | ${'k'.repeat(61)}`,
    );
    expect(result.words).toHaveLength(1);
    expect(result.errors).toEqual([
      { line: 2, message: 'Missing term' },
      {
        line: 3,
        message: 'Use at most 5 columns: word | definition | example | turkish | source title',
      },
      { line: 4, message: 'Meaning is longer than 60 characters' },
    ]);
  });

  it('collects lines without a definition or example for "Fill missing"', () => {
    const result = parseBulkLines('lather\ndeter | to discourage\nwary | | | temkinli');
    expect(result.words).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.incomplete).toEqual([
      {
        line: 1,
        term: 'lather',
        definition: null,
        example: null,
        translation: null,
        sourceTitle: null,
      },
      {
        line: 2,
        term: 'deter',
        definition: 'to discourage',
        example: null,
        translation: null,
        sourceTitle: null,
      },
      {
        line: 3,
        term: 'wary',
        definition: null,
        example: null,
        translation: 'temkinli',
        sourceTitle: null,
      },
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
