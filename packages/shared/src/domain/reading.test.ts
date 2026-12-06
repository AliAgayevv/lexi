import { describe, expect, it, vi } from 'vitest';
import type { ReadingModel } from '../schemas/reading.js';
import {
  appearsIn,
  generateWithTargetRetry,
  isWellFormedReading,
  missingTargets,
  pickTopic,
  READING_TOPICS,
  segmentParagraph,
  type GenerateResult,
} from './reading.js';

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
const model = (paragraphs: string[], targets: ReadingModel['targets'] = []): ReadingModel => ({
  title: 'A day out',
  paragraphs,
  targets,
  questions: [
    { question: 'Q1?', options: ['a', 'b', 'c'], answerIndex: 0 },
    { question: 'Q2?', options: ['a', 'b', 'c'], answerIndex: 2 },
  ],
});

describe('surface-form validation', () => {
  it('matches whole words, any case, including the given inflections', () => {
    expect(appearsIn(['She Hesitated at the door.'], ['hesitate', 'hesitated'])).toBe(true);
    expect(appearsIn(['She hesitated.'], ['hesitate'])).toBe(false);
    expect(appearsIn(['The scatter plot'], ['cat'])).toBe(false);
    expect(
      appearsIn(['He took the plunge, finally.'], ['take the plunge', 'took the plunge']),
    ).toBe(true);
    expect(appearsIn(['wary-eyed'], ['wary'])).toBe(false);
  });

  it('lists targets missing from the text, using the model forms plus the term', () => {
    const m = model(
      ['He was reluctant, then he hesitated.'],
      [{ term: 'hesitate', surfaceForms: ['hesitated'] }],
    );
    expect(missingTargets(m, ['reluctant', 'hesitate', 'candid'])).toEqual(['candid']);
  });
});

describe('generateWithTargetRetry', () => {
  const ok = (paragraphs: string[]): GenerateResult => ({ ok: true, model: model(paragraphs) });

  it('does not retry when every target appears', async () => {
    const gen = vi.fn(async () => ok(['wary and candid']));
    const r = await generateWithTargetRetry(gen, ['wary', 'candid']);
    expect(gen).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ missing: [], attempts: 1 });
  });

  it('retries exactly once when a target is missing, and keeps the better text', async () => {
    const gen = vi
      .fn<() => Promise<GenerateResult>>()
      .mockResolvedValueOnce(ok(['only wary']))
      .mockResolvedValueOnce(ok(['wary and candid']));
    const r = await generateWithTargetRetry(gen, ['wary', 'candid']);
    expect(gen).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ missing: [], attempts: 2 });
  });

  it('shows the text anyway after the retry, without the missing words', async () => {
    const gen = vi
      .fn<() => Promise<GenerateResult>>()
      .mockResolvedValueOnce(ok(['only wary']))
      .mockResolvedValueOnce(ok(['nothing here']));
    const r = await generateWithTargetRetry(gen, ['wary', 'candid']);
    expect(gen).toHaveBeenCalledTimes(2);
    expect(r).toMatchObject({ missing: ['candid'], attempts: 2 });
    expect('model' in r && r.model.paragraphs).toEqual(['only wary']);
  });

  it('does not generate again after a failed call', async () => {
    const gen = vi.fn(async (): Promise<GenerateResult> => ({ ok: false, errorCode: 'TIMEOUT' }));
    expect(await generateWithTargetRetry(gen, ['wary'])).toEqual({ error: 'TIMEOUT', attempts: 1 });
    expect(gen).toHaveBeenCalledTimes(1);
  });
});

describe('isWellFormedReading', () => {
  it('needs ~120–180 words and exactly 2 questions with 3 options', () => {
    expect(isWellFormedReading(model([words(80), words(70)]))).toBe(true);
    expect(isWellFormedReading(model([words(40)]))).toBe(false);
    expect(isWellFormedReading(model([words(260)]))).toBe(false);
    const bad = model([words(150)]);
    bad.questions = bad.questions.slice(0, 1);
    expect(isWellFormedReading(bad)).toBe(false);
  });
});

describe('segmentParagraph', () => {
  it('marks found targets only, without overlaps', () => {
    const segs = segmentParagraph('Wary of the candid wary man.', [
      { surfaceForms: ['wary'], found: true },
      { surfaceForms: ['candid'], found: false },
    ]);
    expect(segs).toEqual([
      { text: 'Wary', target: 0 },
      { text: ' of the candid ', target: null },
      { text: 'wary', target: 0 },
      { text: ' man.', target: null },
    ]);
  });
});

describe('pickTopic', () => {
  it('rotates through the fixed list by day and by passages already made today', () => {
    expect(READING_TOPICS).toContain(pickTopic(20000, 0));
    expect(pickTopic(20000, 0)).not.toBe(pickTopic(20001, 0));
    expect(pickTopic(20000, 0)).not.toBe(pickTopic(20000, 1));
  });
});
