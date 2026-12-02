import { describe, expect, it } from 'vitest';
import type { SentenceFeedback } from '@lexi/shared';
import { perWordRatings, verdictToRating } from './sentence.js';

const feedback = (
  perWord: SentenceFeedback['perWord'],
  verdict: SentenceFeedback['verdict'] = 'CORRECT',
): SentenceFeedback => ({
  verdict,
  correctedText: '',
  explanation: '',
  perWord,
});

describe('verdictToRating', () => {
  it('maps verdicts to ratings', () => {
    expect(verdictToRating('CORRECT')).toBe('GOOD');
    expect(verdictToRating('MINOR_ISSUES')).toBe('HARD');
    expect(verdictToRating('INCORRECT')).toBe('AGAIN');
  });
});

describe('perWordRatings', () => {
  const words = [
    { id: '1', term: 'meticulous' },
    { id: '2', term: 'Wary' },
  ];

  it('uses each word’s own verdict, not the overall one', () => {
    const r = perWordRatings(
      feedback(
        [
          { term: 'Meticulous', verdict: 'CORRECT', note: '' },
          { term: 'wary', verdict: 'INCORRECT', note: '' },
        ],
        'MINOR_ISSUES',
      ),
      words,
    );
    expect(r && Object.fromEntries(r)).toEqual({ '1': 'GOOD', '2': 'AGAIN' });
  });

  it('returns null when a word is missing', () => {
    expect(
      perWordRatings(feedback([{ term: 'meticulous', verdict: 'CORRECT', note: '' }]), words),
    ).toBeNull();
  });

  it('accepts an inflected echo for a single target word', () => {
    const r = perWordRatings(feedback([{ term: 'hesitated', verdict: 'MINOR_ISSUES', note: '' }]), [
      { id: '9', term: 'hesitate' },
    ]);
    expect(r?.get('9')).toBe('HARD');
  });
});
