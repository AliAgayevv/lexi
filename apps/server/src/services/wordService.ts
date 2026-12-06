import {
  ERROR_CODES,
  normalizeGroup,
  normalizeTerm,
  snoozeUntilLapses,
  type BulkCreateResponse,
  type BulkDuplicateCheckResponse,
  type DuplicateCheckResponse,
  type SourceTitlesResponse,
  type WordCard,
  type WordCounts,
  type WordDto,
  type WordInputParsed,
  type WordListQuery,
  type WordStatus,
} from '@lexi/shared';
import { frequencyRankOf } from '@lexi/shared/frequency';
import { conflict, notFound } from '../lib/errors.js';
import { prisma, type Prisma, type Word } from '../lib/prisma.js';
import { emptyCard } from '../domain/scheduler.js';

/** A word row, optionally with its encounter count (`include: withEncounterCount`). */
export type WordWithCount = Word & { _count?: { encounters: number } };
export const withEncounterCount = { _count: { select: { encounters: true } } } as const;

export function toWordDto(w: WordWithCount): WordDto {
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
    entryType: w.entryType,
    origin: w.origin,
    collocations: w.collocations,
    l1Mismatch: w.l1Mismatch,
    collocationNote: w.collocationNote,
    frequencyRank: w.frequencyRank,
    sourceType: w.sourceType,
    sourceTitle: w.sourceTitle,
    contextSentence: w.contextSentence,
    isLeech: w.isLeech,
    mnemonic: w.mnemonic,
    encounterCount: w._count?.encounters ?? 0,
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
    entryType: w.entryType,
    origin: w.entryType === 'IDIOM' ? w.origin : null,
    collocations: w.collocations,
    collocationNote: w.collocationNote,
    sourceType: w.sourceType,
    sourceTitle: w.sourceTitle,
    contextSentence: w.contextSentence,
    // The hint is shown on the card only while the word keeps slipping.
    mnemonic: w.isLeech ? w.mnemonic : null,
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
    entryType: input.entryType ?? 'WORD',
    frequencyRank: frequencyRankOf(input.term, input.entryType ?? 'WORD'),
    origin: input.origin,
    collocations: input.collocations ?? [],
    l1Mismatch: input.l1Mismatch ?? false,
    collocationNote: input.collocationNote,
    sourceType: input.sourceType ?? (input.sourceTitle || input.contextSentence ? 'OTHER' : null),
    sourceTitle: input.sourceTitle,
    contextSentence: input.contextSentence,
    mnemonic: input.mnemonic,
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
  if (query.entryType) where.entryType = query.entryType;
  if (query.sourceTitle) where.sourceTitle = { equals: query.sourceTitle, mode: 'insensitive' };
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
    include: withEncounterCount,
  });
  return words.map(toWordDto);
}

/** Titles of the sources words were found in: the 10 most recent, and all of them A–Z. */
export async function sourceTitles(): Promise<SourceTitlesResponse> {
  const rows = await prisma.word.groupBy({
    by: ['sourceTitle'],
    where: { sourceTitle: { not: null } },
    _max: { createdAt: true },
  });
  const titles = rows.flatMap((r) =>
    r.sourceTitle ? [{ title: r.sourceTitle, at: r._max.createdAt?.getTime() ?? 0 }] : [],
  );
  return {
    recent: [...titles]
      .sort((a, b) => b.at - a.at)
      .slice(0, 10)
      .map((t) => t.title),
    all: titles.map((t) => t.title).sort((a, b) => a.localeCompare(b)),
  };
}

export async function getWord(id: string): Promise<WordWithCount> {
  const word = await prisma.word.findUnique({ where: { id }, include: withEncounterCount });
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

export async function updateWord(
  id: string,
  patch: Partial<WordInputParsed>,
): Promise<WordWithCount> {
  const current = await getWord(id);
  const data: Prisma.WordUpdateInput = {};
  if (patch.term !== undefined || patch.entryType !== undefined) {
    data.frequencyRank = frequencyRankOf(
      patch.term ?? current.term,
      patch.entryType ?? current.entryType,
    );
  }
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
  if (patch.entryType !== undefined) data.entryType = patch.entryType;
  if (patch.origin !== undefined) data.origin = patch.origin;
  if (patch.collocations !== undefined) data.collocations = patch.collocations;
  if (patch.l1Mismatch !== undefined) data.l1Mismatch = patch.l1Mismatch;
  if (patch.collocationNote !== undefined) data.collocationNote = patch.collocationNote;
  if (patch.sourceType !== undefined) data.sourceType = patch.sourceType;
  if (patch.sourceTitle !== undefined) data.sourceTitle = patch.sourceTitle;
  if (patch.contextSentence !== undefined) data.contextSentence = patch.contextSentence;
  if (patch.mnemonic !== undefined) {
    data.mnemonic = patch.mnemonic;
    // "Hint not helping?" counts lapses from the moment the hint was (re)written.
    data.mnemonicSetAtLapses = patch.mnemonic === null ? null : current.lapses;
  }
  return prisma.word.update({ where: { id }, data, include: withEncounterCount });
}

/** "Not now" on the leech banner: hidden until the next lapse. */
export async function snoozeLeech(id: string): Promise<WordWithCount> {
  const word = await getWord(id);
  return prisma.word.update({
    where: { id },
    data: { leechSnoozedUntilLapses: snoozeUntilLapses(word.lapses) },
    include: withEncounterCount,
  });
}

export async function deleteWord(id: string): Promise<void> {
  await getWord(id);
  await prisma.word.delete({ where: { id } });
}

/**
 * Moves a word back to the end of the new-word queue with a fresh FSRS card. Review
 * history is kept, but graduation only counts reviews after the next introduction.
 */
export async function requeueWord(id: string): Promise<WordWithCount> {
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
      // A fresh card starts with no lapses, so it is no longer a leech.
      isLeech: false,
      leechSnoozedUntilLapses: null,
      mnemonicSetAtLapses: null,
    },
    include: withEncounterCount,
  });
}
