import {
  ERROR_CODES,
  ReadingPayloadSchema,
  generateWithTargetRetry,
  pickTopic,
  readingQuestions,
  surfaceFormsFor,
  type GenerateResult,
  type ReadingPassage,
  type ReadingTodayResponse,
} from '@lexi/shared';
import { aiProvider } from '../ai/index.js';
import type { AiCallRecord } from '../ai/AiProvider.js';
import { AppError, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { dayToDb, dbToDay } from '../domain/dates.js';
import { readingEncounterRows, selectReadingTargets } from '../domain/readingTargets.js';
import { readingsOn, recordAiCalls } from './aiCallService.js';
import { dayContext, type DayContext } from './sessionService.js';
import { getSettings } from './settingsService.js';

const DAY_MS = 86_400_000;

type PassageRow = NonNullable<Awaited<ReturnType<typeof prisma.readingPassage.findFirst>>>;

function toPassage(row: PassageRow): ReadingPassage | null {
  const payload = ReadingPayloadSchema.safeParse(row.payload);
  if (!payload.success) return null;
  return {
    ...payload.data,
    id: row.id,
    day: dbToDay(row.day),
    topic: row.topic,
    completed: row.completedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

async function candidates() {
  return prisma.word.findMany({
    where: { status: { not: 'QUEUED' } },
    select: {
      id: true,
      term: true,
      definition: true,
      partOfSpeech: true,
      translation: true,
      status: true,
      introducedAt: true,
      due: true,
      stability: true,
    },
  });
}

async function todayState(ctx: DayContext): Promise<ReadingTodayResponse> {
  const settings = await getSettings();
  const row = await prisma.readingPassage.findFirst({
    where: { day: dayToDb(ctx.day) },
    orderBy: { createdAt: 'desc' },
  });
  const used = await readingsOn(ctx.day);
  return {
    passage: row ? toPassage(row) : null,
    available: selectReadingTargets(await candidates(), ctx.now).length > 0,
    remainingToday: Math.max(0, settings.dailyReadingLimit - used),
    aiConfigured: aiProvider !== null,
  };
}

/** GET /api/reading/today — the cached passage of the day, if any (no AI call). */
export async function getTodayReading(now = new Date()): Promise<ReadingTodayResponse> {
  return todayState(await dayContext(now));
}

/**
 * POST /api/reading/today — generates a passage (first one or "New text") within the daily
 * limit. One READING request; a second generation when a target word is missing counts as
 * part of the same request. Every API call is logged in AiCall.
 */
export async function generateReading(now = new Date()): Promise<ReadingTodayResponse> {
  const provider = aiProvider;
  if (!provider) throw new AppError(503, ERROR_CODES.AI_UNAVAILABLE, 'AI is turned off');
  const ctx = await dayContext(now);
  const settings = await getSettings();
  if ((await readingsOn(ctx.day)) >= settings.dailyReadingLimit) {
    throw new AppError(429, ERROR_CODES.READING_LIMIT, "Today's reading limit is reached.");
  }
  const targets = selectReadingTargets(await candidates(), now);
  if (targets.length === 0) {
    throw new AppError(409, ERROR_CODES.CONFLICT, 'Not enough recent words for a reading yet.');
  }
  const passagesToday = await prisma.readingPassage.count({ where: { day: dayToDb(ctx.day) } });
  const topic = pickTopic(Math.floor(Date.parse(ctx.day) / DAY_MS), passagesToday);

  const callLog: AiCallRecord[] = [];
  const generate = async (): Promise<GenerateResult> => {
    const r = await provider.readingPassage(
      {
        topic,
        targets: targets.map((t) => ({
          term: t.term,
          definition: t.definition,
          partOfSpeech: t.partOfSpeech,
        })),
      },
      { maxAttempts: 2 },
    );
    callLog.push(...r.callLog);
    return r.ok ? { ok: true, model: r.reading } : { ok: false, errorCode: r.errorCode };
  };
  const result = await generateWithTargetRetry(
    generate,
    targets.map((t) => t.term),
  );
  await recordAiCalls(
    'READING',
    ctx.day,
    {
      model: provider.model,
      calls: callLog.length,
      inputTokens: callLog.reduce((n, c) => n + c.inputTokens, 0),
      outputTokens: callLog.reduce((n, c) => n + c.outputTokens, 0),
      callLog,
    },
    1,
  );
  if ('error' in result) {
    throw new AppError(502, ERROR_CODES.AI_UNAVAILABLE, 'The reading is unavailable right now.');
  }

  const payload = ReadingPayloadSchema.parse({
    title: result.model.title.trim(),
    paragraphs: result.model.paragraphs.map((p) => p.trim()).filter(Boolean),
    targets: targets.map((t) => ({
      wordId: t.id,
      term: t.term,
      definition: t.definition,
      translation: t.translation,
      surfaceForms: surfaceFormsFor(result.model, t.term),
      found: !result.missing.includes(t.term),
    })),
    questions: readingQuestions(result.model),
  });
  await prisma.readingPassage.create({
    data: {
      day: dayToDb(ctx.day),
      topic,
      wordIds: targets.map((t) => t.id),
      payload,
    },
  });
  return todayState(ctx);
}

/**
 * POST /api/reading/:id/complete — logs one READING encounter per target word that appears
 * in the text. Idempotent: (wordId, readingPassageId) is unique, so a second call adds
 * nothing. Never touches FSRS.
 */
export async function completeReading(id: string, now = new Date()): Promise<ReadingTodayResponse> {
  const row = await prisma.readingPassage.findUnique({ where: { id } });
  if (!row) throw notFound('Reading');
  const passage = toPassage(row);
  if (!passage) throw notFound('Reading');
  const existing = new Set(
    (await prisma.word.findMany({ where: { id: { in: row.wordIds } }, select: { id: true } })).map(
      (w) => w.id,
    ),
  );
  await prisma.$transaction([
    prisma.encounter.createMany({
      data: readingEncounterRows(passage, passage.targets).filter((r) => existing.has(r.wordId)),
      skipDuplicates: true,
    }),
    prisma.readingPassage.updateMany({
      where: { id, completedAt: null },
      data: { completedAt: now },
    }),
  ]);
  return todayState(await dayContext(now));
}
