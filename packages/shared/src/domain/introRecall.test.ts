import { describe, expect, it } from 'vitest';
import {
  INTRO_MAX_ATTEMPTS,
  answerIntroRecall,
  introProgress,
  introStats,
  startIntroRecall,
  type IntroRecallState,
} from './introRecall.js';

/** Answers the current card with a fixed script per word (true = knew it). */
function run(ids: string[], target: number, answer: (id: string, n: number) => boolean) {
  let state: IntroRecallState = startIntroRecall(ids);
  const shown: string[] = [];
  const seen = new Map<string, number>();
  for (let guard = 0; state.queue.length > 0 && guard < 100; guard++) {
    const id = state.queue[0] as string;
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    shown.push(id);
    state = answerIntroRecall(state, answer(id, n), target);
  }
  return { state, shown };
}

describe('intro recall round', () => {
  it('needs `target` correct answers per word', () => {
    const { state, shown } = run(['a', 'b', 'c'], 2, () => true);
    expect(state.queue).toEqual([]);
    for (const id of ['a', 'b', 'c'])
      expect(introStats(state.attempts, id)).toEqual({ tries: 2, correct: 2 });
    expect(shown).toHaveLength(6);
  });

  it('target 1 takes each word once when known', () => {
    expect(run(['a', 'b'], 1, () => true).shown).toEqual(['a', 'b']);
  });

  it('puts a word back with at least 2 other cards in between', () => {
    let s = startIntroRecall(['a', 'b', 'c', 'd']);
    s = answerIntroRecall(s, false, 2);
    expect(s.queue).toEqual(['b', 'c', 'a', 'd']);
    // Known but still below the target: also spaced.
    s = answerIntroRecall(s, true, 2);
    expect(s.queue).toEqual(['c', 'a', 'b', 'd']);
  });

  it('goes to the end when fewer than 2 others are left, and repeats a lone word at once', () => {
    let s = startIntroRecall(['a', 'b']);
    s = answerIntroRecall(s, false, 2);
    expect(s.queue).toEqual(['b', 'a']);
    s = { queue: ['a'], attempts: [] };
    s = answerIntroRecall(s, false, 2);
    expect(s.queue).toEqual(['a']);
  });

  it('never shows the same word twice in a row while others are left', () => {
    const { shown } = run(['a', 'b', 'c', 'd'], 3, (_id, n) => n % 2 === 0);
    for (let i = 1; i < shown.length; i++) {
      if (shown[i] === shown[i - 1]) {
        // Only allowed once every other word has left the round.
        expect(new Set(shown.slice(i)).size).toBe(1);
      }
    }
  });

  it('lets a word leave after 4 attempts even if never recalled', () => {
    const { state, shown } = run(['a', 'b'], 2, (id) => id === 'b');
    expect(state.queue).toEqual([]);
    expect(introStats(state.attempts, 'a')).toEqual({ tries: INTRO_MAX_ATTEMPTS, correct: 0 });
    expect(shown.filter((x) => x === 'a')).toHaveLength(4);
  });

  it('caps at 4 attempts with target 4 and one miss', () => {
    const { state } = run(['a'], 4, (_id, n) => n !== 1);
    expect(introStats(state.attempts, 'a')).toEqual({ tries: 4, correct: 3 });
    expect(state.queue).toEqual([]);
  });

  it('only records GOOD / AGAIN attempts (log-only, no FSRS rating) and progress', () => {
    let s = startIntroRecall(['a', 'b']);
    s = answerIntroRecall(s, true, 1, 1200);
    expect(s.attempts).toEqual([{ wordId: 'a', rating: 'GOOD', responseMs: 1200 }]);
    expect(introProgress(s, ['a', 'b'])).toBe(0.5);
    s = answerIntroRecall(s, false, 1);
    expect(s.attempts.at(-1)?.rating).toBe('AGAIN');
    expect(introProgress(s, ['a', 'b'])).toBe(0.5);
  });
});
