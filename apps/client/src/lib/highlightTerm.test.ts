import { describe, expect, it } from 'vitest';
import { highlightTerm } from './highlightTerm';

const marked = (sentence: string, term: string) =>
  highlightTerm(sentence, term)
    .filter((s) => s.mark)
    .map((s) => s.text);

describe('highlightTerm', () => {
  it('marks the term and keeps the rest of the sentence', () => {
    expect(highlightTerm('She kept meticulous records.', 'meticulous')).toEqual([
      { text: 'She kept ', mark: false },
      { text: 'meticulous', mark: true },
      { text: ' records.', mark: false },
    ]);
  });

  it('matches inflected forms and ignores case', () => {
    expect(marked('High prices deterred buyers.', 'deter')).toEqual(['deterred']);
    expect(marked('They were mitigating the risk.', 'mitigate')).toEqual(['mitigating']);
    expect(marked('Candid photos are fun.', 'candid')).toEqual(['Candid']);
  });

  it('does not match inside another word', () => {
    expect(marked('That was a rerun.', 'run')).toEqual([]);
  });

  it('matches multi-word terms as a phrase', () => {
    expect(marked('Never give  up on it.', 'give up')).toEqual(['give  up']);
  });

  it('returns the sentence unmarked when the term is absent', () => {
    expect(highlightTerm('Nothing here.', 'wary')).toEqual([
      { text: 'Nothing here.', mark: false },
    ]);
  });
});
