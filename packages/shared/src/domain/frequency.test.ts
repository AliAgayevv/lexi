import { describe, expect, it } from 'vitest';
import { bandIndex, entryFrequencyRank, frequencyBand, tokenRank } from './frequency.js';

const RANKS = {
  run: 300,
  running: 550,
  child: 460,
  children: 450,
  make: 100,
  decision: 1000,
  rain: 1300,
  heavy: 1400,
  torrential: 19000,
};
const LEMMAS: Record<string, string[]> = { running: ['run'], children: ['child'], ran: ['run'] };
const lemmas = (t: string) => (Object.hasOwn(LEMMAS, t) ? (LEMMAS[t] ?? []) : []);

describe('frequencyBand', () => {
  it.each([
    [1, 'TOP_3K'],
    [3000, 'TOP_3K'],
    [3001, 'K3_5'],
    [5000, 'K3_5'],
    [5001, 'K5_9'],
    [9000, 'K5_9'],
    [9001, 'RARE'],
    [null, 'RARE'],
  ] as const)('rank %s → %s', (rank, band) => {
    expect(frequencyBand(rank, 'WORD')).toBe(band);
    expect(frequencyBand(rank, 'COLLOCATION')).toBe(band);
  });

  it('gives idioms no band', () => {
    expect(frequencyBand(100, 'IDIOM')).toBeNull();
    expect(frequencyBand(null, 'IDIOM')).toBeNull();
  });

  it('orders bands, idioms with Rare', () => {
    expect(bandIndex(10, 'WORD')).toBe(0);
    expect(bandIndex(4000, 'WORD')).toBe(1);
    expect(bandIndex(6000, 'WORD')).toBe(2);
    expect(bandIndex(null, 'WORD')).toBe(3);
    expect(bandIndex(10, 'IDIOM')).toBe(3);
  });
});

describe('tokenRank', () => {
  it('takes the more common of surface form and lemma', () => {
    expect(tokenRank('running', RANKS, lemmas)).toBe(300);
    expect(tokenRank('children', RANKS, lemmas)).toBe(450);
  });
  it('falls back to the lemma or the raw form', () => {
    expect(tokenRank('ran', RANKS, lemmas)).toBe(300);
    expect(tokenRank('make', RANKS, lemmas)).toBe(100);
    expect(tokenRank('zzz', RANKS, lemmas)).toBeNull();
  });
  it('ignores inherited object keys', () => {
    expect(tokenRank('constructor', RANKS, lemmas)).toBeNull();
  });
});

describe('entryFrequencyRank', () => {
  it('uses the rarest content word of a collocation', () => {
    expect(entryFrequencyRank('make a decision', 'COLLOCATION', RANKS, lemmas)).toBe(1000);
    expect(entryFrequencyRank('heavy rain', 'COLLOCATION', RANKS, lemmas)).toBe(1400);
  });
  it('is null (Rare) when a content word is not in the list', () => {
    expect(entryFrequencyRank('torrential downpour', 'COLLOCATION', RANKS, lemmas)).toBeNull();
  });
  it('is null for idioms', () => {
    expect(entryFrequencyRank('make a decision', 'IDIOM', RANKS, lemmas)).toBeNull();
  });
  it('handles a single word', () => {
    expect(entryFrequencyRank('Running', 'WORD', RANKS, lemmas)).toBe(300);
  });
});
