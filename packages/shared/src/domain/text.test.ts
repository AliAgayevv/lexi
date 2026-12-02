import { describe, expect, it } from 'vitest';
import { normalizeGroup, normalizeTerm } from './text.js';

describe('normalizeTerm', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalizeTerm('  Give   UP ')).toBe('give up');
  });
});

describe('normalizeGroup', () => {
  it('treats spacing and case variants as the same group', () => {
    expect(normalizeGroup('Reluctant / Hesitant')).toBe('reluctant/hesitant');
    expect(normalizeGroup('reluctant/hesitant')).toBe('reluctant/hesitant');
  });
  it('returns null for empty input', () => {
    expect(normalizeGroup('   ')).toBeNull();
    expect(normalizeGroup(null)).toBeNull();
    expect(normalizeGroup(undefined)).toBeNull();
  });
});
