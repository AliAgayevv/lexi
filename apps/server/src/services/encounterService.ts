import type { Encounter, EncountersResponse } from '@lexi/shared';
import { prisma, type EncounterRow } from '../lib/prisma.js';
import { getWord } from './wordService.js';

const LIST_LIMIT = 20;

function toEncounter(e: EncounterRow): Encounter {
  return {
    id: e.id,
    kind: e.kind,
    sourceTitle: e.sourceTitle,
    contextSentence: e.contextSentence,
    createdAt: e.createdAt.toISOString(),
  };
}

/** GET /api/words/:id/encounters */
export async function listEncounters(wordId: string): Promise<EncountersResponse> {
  await getWord(wordId);
  const [count, rows] = await Promise.all([
    prisma.encounter.count({ where: { wordId } }),
    prisma.encounter.findMany({
      where: { wordId },
      orderBy: { createdAt: 'desc' },
      take: LIST_LIMIT,
    }),
  ]);
  return { count, encounters: rows.map(toEncounter) };
}

/** POST /api/words/:id/encounters — "I met it again". Never touches FSRS. */
export async function logWildEncounter(
  wordId: string,
  body: { sourceTitle: string | null; contextSentence: string | null },
): Promise<EncountersResponse> {
  await getWord(wordId);
  await prisma.encounter.create({ data: { wordId, kind: 'WILD', ...body } });
  return listEncounters(wordId);
}
