import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadingModel, ReadingPayload } from '@lexi/shared';
import type { ReadingResult } from '../ai/AiProvider.js';

const NOW = new Date('2026-12-06T12:00:00Z');
const DAY = 86_400_000;

const state = {
  used: 0,
  limit: 3,
  passages: [] as { id: string; payload: ReadingPayload; completedAt: Date | null }[],
  encounters: [] as { wordId: string; readingPassageId: string }[],
};
const words = ['wary', 'candid', 'hesitate'].map((term, i) => ({
  id: `w${i}`,
  term,
  definition: `meaning of ${term}`,
  partOfSpeech: 'adjective',
  translation: null,
  status: 'LEARNING',
  introducedAt: new Date(NOW.getTime() - DAY),
  due: NOW,
  stability: i + 1,
}));

const readingPassage = vi.fn<(input: unknown, o: unknown) => Promise<ReadingResult>>();
const createMany = vi.fn(
  async ({
    data,
    skipDuplicates,
  }: {
    data: { wordId: string; readingPassageId: string }[];
    skipDuplicates: boolean;
  }) => {
    // Mirrors the unique (wordId, readingPassageId) index.
    const fresh = data.filter(
      (d) =>
        !state.encounters.some(
          (e) => e.wordId === d.wordId && e.readingPassageId === d.readingPassageId,
        ),
    );
    if (!skipDuplicates && fresh.length < data.length) throw new Error('unique violation');
    state.encounters.push(...fresh);
    return { count: fresh.length };
  },
);

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    word: {
      findMany: vi.fn(async ({ where }: { where: { id?: { in: string[] } } }) =>
        where.id
          ? words.filter((w) => where.id?.in.includes(w.id)).map((w) => ({ id: w.id }))
          : words,
      ),
    },
    readingPassage: {
      findFirst: vi.fn(async () => {
        const p = state.passages.at(-1);
        return p
          ? {
              ...p,
              day: new Date('2026-12-06'),
              topic: 't',
              createdAt: NOW,
              wordIds: words.map((w) => w.id),
            }
          : null;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const p = state.passages.find((x) => x.id === where.id);
        return p
          ? {
              ...p,
              day: new Date('2026-12-06'),
              topic: 't',
              createdAt: NOW,
              wordIds: words.map((w) => w.id),
            }
          : null;
      }),
      count: vi.fn(async () => state.passages.length),
      create: vi.fn(async ({ data }: { data: { payload: ReadingPayload } }) => {
        state.passages.push({
          id: `p${state.passages.length + 1}`,
          payload: data.payload,
          completedAt: null,
        });
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    encounter: { createMany },
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  },
}));
vi.mock('../ai/index.js', () => ({ aiProvider: { name: 'fake', model: 'm', readingPassage } }));
vi.mock('./sessionService.js', () => ({
  dayContext: async (now: Date) => ({ now, day: '2026-12-06', timezone: 'UTC' }),
}));
vi.mock('./settingsService.js', () => ({
  getSettings: async () => ({ dailyReadingLimit: state.limit }),
}));
const recordAiCalls = vi.fn(async () => {
  state.used += 1;
});
vi.mock('./aiCallService.js', () => ({
  readingsOn: async () => state.used,
  recordAiCalls: (...args: unknown[]) => recordAiCalls(...(args as [])),
}));

const { completeReading, generateReading } = await import('./readingService.js');

const filler = Array.from({ length: 140 }, () => 'and').join(' ');
const model = (text: string): ReadingModel => ({
  title: 'A walk',
  paragraphs: [`${text} ${filler}`],
  targets: [{ term: 'hesitate', surfaceForms: ['hesitated'] }],
  questions: [
    { question: 'Q1?', options: ['a', 'b', 'c'], answerIndex: 0 },
    { question: 'Q2?', options: ['a', 'b', 'c'], answerIndex: 1 },
  ],
});
const ok = (text: string): ReadingResult => ({
  ok: true,
  reading: model(text),
  model: 'm',
  calls: 1,
  inputTokens: 10,
  outputTokens: 10,
  callLog: [{ inputTokens: 10, outputTokens: 10, success: true, errorCode: null }],
});

beforeEach(() => {
  Object.assign(state, { used: 0, limit: 3, passages: [], encounters: [] });
  readingPassage.mockReset();
  recordAiCalls.mockClear();
  createMany.mockClear();
});

describe('generateReading', () => {
  it('retries once for a missing word, logs every call as one READING request', async () => {
    readingPassage
      .mockResolvedValueOnce(ok('wary only'))
      .mockResolvedValueOnce(ok('wary, candid, he hesitated'));
    const res = await generateReading(NOW);
    expect(readingPassage).toHaveBeenCalledTimes(2);
    expect(recordAiCalls).toHaveBeenCalledTimes(1);
    const [purpose, , usage, termCount] = recordAiCalls.mock.calls[0] as unknown as [
      string,
      string,
      { callLog: unknown[] },
      number,
    ];
    expect([purpose, usage.callLog.length, termCount]).toEqual(['READING', 2, 1]);
    expect(res.passage?.targets.every((t) => t.found)).toBe(true);
    expect(res.remainingToday).toBe(2);
  });

  it('stops at the daily limit without calling the AI', async () => {
    state.used = 3;
    await expect(generateReading(NOW)).rejects.toMatchObject({ code: 'READING_LIMIT' });
    expect(readingPassage).not.toHaveBeenCalled();
  });
});

describe('completeReading', () => {
  it('logs READING encounters for words in the text, and is idempotent', async () => {
    readingPassage.mockResolvedValue(ok('wary and candid'));
    const res = await generateReading(NOW);
    const id = res.passage?.id ?? '';
    await completeReading(id, NOW);
    await completeReading(id, NOW);
    expect(createMany).toHaveBeenCalledTimes(2);
    expect(createMany.mock.calls.every(([arg]) => arg.skipDuplicates)).toBe(true);
    expect(state.encounters.map((e) => e.wordId).sort()).toEqual(['w0', 'w1']);
  });
});
