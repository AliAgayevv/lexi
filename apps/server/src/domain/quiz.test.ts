import { describe, expect, it } from 'vitest';
import { isQuizEligible, pickQuizWord, type QuizCandidate } from './quiz.js';

const now = new Date('2026-12-10T10:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const hoursAhead = (n: number) => new Date(now.getTime() + n * 3_600_000);
const word = (id: string, extra: Partial<QuizCandidate> = {}): QuizCandidate => ({
  id,
  status: 'LEARNING',
  introducedAt: daysAgo(30),
  due: hoursAhead(24 * 30),
  ...extra,
});

describe('isQuizEligible', () => {
  it('recently introduced words are eligible', () => {
    expect(isQuizEligible(word('a', { introducedAt: daysAgo(3) }), now)).toBe(true);
    expect(isQuizEligible(word('a', { introducedAt: daysAgo(8) }), now)).toBe(false);
  });
  it('words due within 24h (or overdue) are eligible', () => {
    expect(isQuizEligible(word('a', { due: hoursAhead(5) }), now)).toBe(true);
    expect(isQuizEligible(word('a', { due: daysAgo(2) }), now)).toBe(true);
    expect(isQuizEligible(word('a', { due: hoursAhead(30) }), now)).toBe(false);
  });
  it('queued words are never eligible', () => {
    expect(isQuizEligible(word('a', { status: 'QUEUED', due: daysAgo(1) }), now)).toBe(false);
  });
});

describe('pickQuizWord', () => {
  it('returns null when nothing is eligible', () => {
    expect(pickQuizWord([word('a')], new Set(), now)).toBeNull();
  });
  it('prefers words not quizzed recently', () => {
    const c = [word('a', { due: daysAgo(1) }), word('b', { due: daysAgo(1) })];
    expect(pickQuizWord(c, new Set(['a']), now, () => 0)).toBe('b');
  });
  it('falls back to recently quizzed words if they are all there is', () => {
    expect(pickQuizWord([word('a', { due: daysAgo(1) })], new Set(['a']), now)).toBe('a');
  });
});
