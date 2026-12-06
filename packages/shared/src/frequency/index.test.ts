import { describe, expect, it } from 'vitest';
import data from './en-subtitles-20k.json' with { type: 'json' };
import { frequencyBandOf, frequencyRankOf, lemmasOf } from './index.js';

const ranks: Record<string, number> = data.ranks;
const r = (form: string): number => ranks[form] ?? Number.NaN;

describe('bundled frequency lookup', () => {
  it('lemmatizes before lookup', () => {
    expect(lemmasOf('running')).toContain('run');
    expect(lemmasOf('ropes')).toContain('rope');
    expect(lemmasOf('children')).toContain('child');
  });

  it('takes min(rank(surface), rank(lemma))', () => {
    expect(frequencyRankOf('ropes')).toBe(Math.min(r('ropes'), r('rope')));
    expect(frequencyRankOf('ropes')).toBe(r('rope'));
    expect(frequencyRankOf('running')).toBe(Math.min(r('running'), r('run')));
    expect(frequencyRankOf('running')).toBe(r('run'));
    // "children" is more common than "child" in subtitles: the surface form wins.
    expect(r('children')).toBeLessThan(r('child'));
    expect(frequencyRankOf('children')).toBe(r('children'));
  });

  it('falls back to the raw form when lemmatizing gives nothing in the list', () => {
    expect(lemmasOf('meticulous')).toEqual([]);
    expect(frequencyRankOf('meticulous')).toBe(r('meticulous'));
  });

  it('is Rare outside the list, and has no band for idioms', () => {
    expect(frequencyBandOf('sesquipedalian')).toBe('RARE');
    expect(frequencyBandOf('learn the ropes', 'IDIOM')).toBeNull();
    expect(frequencyBandOf('make a decision', 'COLLOCATION')).toBe('TOP_3K');
  });
});
