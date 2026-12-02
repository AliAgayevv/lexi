import { describe, expect, it } from 'vitest';
import {
  findConfusableCandidates,
  levenshtein,
  stem,
  type CandidateWord,
} from './confusableCandidates.js';

const w = (term: string, partOfSpeech: string | null = null): CandidateWord => ({
  id: term,
  term,
  definition: `definition of ${term}`,
  partOfSpeech,
  confusableGroup: null,
});

describe('levenshtein', () => {
  it('computes edit distance and stops early past the maximum', () => {
    expect(levenshtein('affect', 'effect')).toBe(1);
    expect(levenshtein('adapt', 'adopt')).toBe(1);
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('a', 'abcdef', 2)).toBe(3);
  });
});

describe('stem', () => {
  it('drops one common suffix', () => {
    expect(stem('reluctantly')).toBe('reluctant');
    expect(stem('elaboration')).toBe('elabor');
    expect(stem('cat')).toBe('cat');
  });
});

describe('findConfusableCandidates', () => {
  it('finds words by spelling, prefix/stem and part of speech; never the word itself', () => {
    const words = [
      w('effect', 'noun'),
      w('Affect', 'verb'),
      w('affection', 'noun'),
      w('afford', 'verb'),
      w('banana', 'noun'),
      w('table', 'noun'),
    ];
    const terms = findConfusableCandidates('affect', 'verb', words).map((c) => c.term);
    expect(terms).toContain('effect'); // Levenshtein 1
    expect(terms).toContain('affection'); // shared prefix "affect"
    expect(terms).toContain('afford'); // same POS, shared stem "aff"
    expect(terms).not.toContain('Affect');
    expect(terms).not.toContain('banana');
    expect(terms).not.toContain('table');
    expect(terms[0]).toBe('effect');
  });

  it('needs the same part of speech for a short shared stem', () => {
    expect(findConfusableCandidates('afflict', 'noun', [w('afford', 'verb')])).toEqual([]);
  });

  it('returns at most 20 candidates, closest first', () => {
    const many = Array.from({ length: 40 }, (_, i) => w(`compartment${i}`));
    const result = findConfusableCandidates('compared', null, [w('compere'), ...many]);
    expect(result).toHaveLength(20);
    expect(result[0]?.term).toBe('compere');
  });

  it('skips very short terms', () => {
    expect(findConfusableCandidates('go', null, [w('got')])).toEqual([]);
  });
});
