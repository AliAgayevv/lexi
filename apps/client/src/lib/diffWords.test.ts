import { describe, expect, it } from 'vitest';
import { diffWords } from './diffWords';

const marked = (a: string, b: string) =>
  diffWords(a, b)
    .filter((s) => s.mark)
    .map((s) => s.text);

describe('diffWords', () => {
  it('marks the changed words as one segment', () => {
    const original = 'He was reluctant for joining the meeting because he was tired.';
    const corrected = 'He was reluctant to join the meeting because he was tired.';
    expect(diffWords(original, corrected)).toEqual([
      { text: 'He was reluctant ', mark: false },
      { text: 'to join', mark: true },
      { text: ' the meeting because he was tired.', mark: false },
    ]);
  });

  it('marks nothing when only case or punctuation differs', () => {
    expect(marked('she is candid', 'She is candid.')).toEqual([]);
  });

  it('marks separate changes separately', () => {
    expect(marked('I goes to school yesterday', 'I went to school yesterday too')).toEqual([
      'went',
      'too',
    ]);
  });

  it('rebuilds the corrected text exactly', () => {
    const corrected = 'A  short,\nmulti-line text.';
    expect(
      diffWords('a text', corrected)
        .map((s) => s.text)
        .join(''),
    ).toBe(corrected);
  });
});
