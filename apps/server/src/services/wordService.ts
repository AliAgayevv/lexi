import {
  ERROR_CODES,
  normalizeGroup,
  normalizeTerm,
  type BulkCreateResponse,
  type BulkDuplicateCheckResponse,
  type DuplicateCheckResponse,
  type WordCard,
  type WordCounts,
  type WordDto,
  type WordInputParsed,
  type WordListQuery,
  type WordStatus,
} from '@lexi/shared';
import { conflict, notFound } from '../lib/errors.js';
import { prisma, type Prisma, type Word } from '../lib/prisma.js';
import { emptyCard } from '../domain/scheduler.js';

export function toWordDto(w: Word): WordDto {
  return {
    id: w.id,
    term: w.term,
    definition: w.definition,
    examples: w.examples,
    partOfSpeech: w.partOfSpeech,
    notes: w.notes,
    confusableGroup: w.confusableGroup,
    translation: w.translation,
    phonetic: w.phonetic,
    audioUrl: w.audioUrl,
    definitionSource: w.definitionSource,
    status: w.status,
    state: w.state,
    due: w.due.toISOString(),
    reps: w.reps,
    lapses: w.lapses,
    stability: w.stability,
    introducedAt: w.introducedAt?.toISOString() ?? null,
    learnedAt: w.learnedAt?.toISOString() ?? null,
    createdAt: w.createdAt.toISOString(),
  };
}

export function toWordCard(w: Word): WordCard {
  return {
    id: w.id,
    term: w.term,
    definition: w.definition,
    examples: w.examples,
    partOfSpeech: w.partOfSpeech,
    notes: w.notes,
    translation: w.translation,
    phonetic: w.phonetic,
    audioUrl: w.audioUrl,
  };
}

function wordData(input: WordInputParsed) {
  return {
    term: input.term,
    termNormalized: normalizeTerm(input.term),
    definition: input.definition,
    examples: input.examples,
    partOfSpeech: input.partOfSpeech,
    notes: input.notes,
    confusableGroup: normalizeGroup(input.confusableGroup),
    translation: input.translation,
    phonetic: input.phonetic,
    audioUrl: input.audioUrl,
    definitionSource: input.definitionSource ?? 'MANUAL',
  };
}

export async function getCounts(): Promise<WordCounts> {
  const groups = await prisma.word.groupBy({ by: ['status'], _count: { _all: true } });
  const count = (s: Word['status']) => groups.find((g) => g.status === s)?._count._all ?? 0;
  return { queued: count('QUEUED'), learning: count('LEARNING'), learned: count('LEARNED') };
}

export async function listWords(query: WordListQuery): Promise<WordDto[]> {
  const where: Prisma.WordWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.q) {
    where.OR = [
      { term: { contains: query.q, mode: 'insensitive' } },
      { definition: { contains: query.q, mode: 'insensitive' } },
      { translation: { contains: query.q, mode: 'insensitive' } },
    ];
  }
  const words = await prisma.word.findMany({
    where,
    orderBy: [{ status: 'asc' }, { due: 'asc' }, { queuedAt: 'asc' }],
    take: 1000,
  });
  return words.map(toWordDto);
}

export async function getWord(id: string): Promise<Word> {
  const word = await prisma.word.findUnique({ where: { id } });
  if (!word) throw notFound('Word');
  return word;
}

export async function findDuplicates(
  term: string,
  excludeId?: string,
): Promise<DuplicateCheckResponse> {
  const rows = await prisma.word.findMany({
    where: {
      termNormalized: normalizeTerm(term),
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, term: true, status: true },
  });
  return { duplicates: rows };
}

/** Which of the given terms already exist (one query; matched on the normalized term). */
export async function findDuplicatesBulk(
  terms: readonly string[],
): Promise<BulkDuplicateCheckResponse> {
  const byKey = new Map<string, string[]>();
  for (const term of terms) {
    const key = normalizeTerm(term);
    byKey.set(key, [...(byKey.get(key) ?? []), term]);
  }
  const rows = await prisma.word.findMany({
    where: { termNormalized: { in: [...byKey.keys()] } },
    select: { id: true, term: true, status: true, termNormalized: true },
    orderBy: { createdAt: 'asc' },
  });
  const matchesByKey = new Map<string, { id: string; term: string; status: WordStatus }[]>();
  for (const { termNormalized, ...row } of rows) {
    matchesByKey.set(termNormalized, [...(matchesByKey.get(termNormalized) ?? []), row]);
  }
  return {
    duplicates: terms.flatMap((term) => {
      const matches = matchesByKey.get(normalizeTerm(term));
      return matches ? [{ term, matches }] : [];
    }),
  };
}

export async function createWord(input: WordInputParsed, allowDuplicate: boolean): Promise<Word> {
  if (!allowDuplicate) {
    const { duplicates } = await findDuplicates(input.term);
    if (duplicates.length > 0) {
      throw conflict(
        `"${input.term}" is already in your list`,
        ERROR_CODES.DUPLICATE_TERM,
        duplicates,
      );
    }
  }
  return prisma.word.create({ data: wordData(input) });
}

export async function bulkCreate(
  inputs: readonly WordInputParsed[],
  allowDuplicates: boolean,
): Promise<BulkCreateResponse> {
  const existing = new Set(
    (await prisma.word.findMany({ select: { termNormalized: true } })).map((w) => w.termNormalized),
  );
  const toCreate: WordInputParsed[] = [];
  const skipped: string[] = [];
  for (const input of inputs) {
    const key = normalizeTerm(input.term);
    if (!allowDuplicates && existing.has(key)) {
      skipped.push(input.term);
      continue;
    }
    existing.add(key);
    toCreate.push(input);
  }
  // Stagger queuedAt by a millisecond so the queue keeps the pasted order.
  const base = Date.now();
  await prisma.word.createMany({
    data: toCreate.map((input, i) => ({ ...wordData(input), queuedAt: new Date(base + i) })),
  });
  const queueSize = await prisma.word.count({ where: { status: 'QUEUED' } });
  return { created: toCreate.length, skippedDuplicates: skipped, queueSize };
}

export async function updateWord(id: string, patch: Partial<WordInputParsed>): Promise<Word> {
  await getWord(id);
  const data: Prisma.WordUpdateInput = {};
  if (patch.term !== undefined) {
    data.term = patch.term;
    data.termNormalized = normalizeTerm(patch.term);
  }
  if (patch.definition !== undefined) data.definition = patch.definition;
  if (patch.examples !== undefined) data.examples = patch.examples;
  if (patch.partOfSpeech !== undefined) data.partOfSpeech = patch.partOfSpeech;
  if (patch.notes !== undefined) data.notes = patch.notes;
  if (patch.confusableGroup !== undefined)
    data.confusableGroup = normalizeGroup(patch.confusableGroup);
  if (patch.translation !== undefined) data.translation = patch.translation;
  if (patch.phonetic !== undefined) data.phonetic = patch.phonetic;
  if (patch.audioUrl !== undefined) data.audioUrl = patch.audioUrl;
  if (patch.definitionSource !== undefined) data.definitionSource = patch.definitionSource;
  return prisma.word.update({ where: { id }, data });
}

export async function deleteWord(id: string): Promise<void> {
  await getWord(id);
  await prisma.word.delete({ where: { id } });
}

/**
 * Moves a word back to the end of the new-word queue with a fresh FSRS card. Review
 * history is kept, but graduation only counts reviews after the next introduction.
 */
export async function requeueWord(id: string): Promise<Word> {
  await getWord(id);
  const now = new Date();
  return prisma.word.update({
    where: { id },
    data: {
      ...emptyCard(now),
      status: 'QUEUED',
      queuedAt: now,
      introducedAt: null,
      learnedAt: null,
      introducedInSessionId: null,
    },
  });
}
