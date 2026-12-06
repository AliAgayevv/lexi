import type { AiPurpose } from '@lexi/shared';
import type { AiUsage } from '../ai/AiProvider.js';
import { dayToDb } from '../domain/dates.js';
import { prisma } from '../lib/prisma.js';

/**
 * Stores one AiCall row per API call (retries included). `termCount` goes on the first
 * call only, so the suggest limit counts the terms of a request once.
 */
export async function recordAiCalls(
  purpose: AiPurpose,
  day: string,
  usage: AiUsage,
  termCount = 0,
): Promise<void> {
  if (usage.callLog.length === 0) return;
  await prisma.aiCall.createMany({
    data: usage.callLog.map((call, i) => ({
      purpose,
      model: usage.model,
      inputTokens: call.inputTokens,
      outputTokens: call.outputTokens,
      success: call.success,
      errorCode: call.errorCode,
      termCount: i === 0 ? termCount : 0,
      day: dayToDb(day),
    })),
  });
}

/** API calls of one purpose on a local day, retries included (sentence-feedback limit). */
export function aiCallsOn(purpose: AiPurpose, day: string): Promise<number> {
  return prisma.aiCall.count({ where: { purpose, day: dayToDb(day) } });
}

/** Terms requested from word-suggest and memory-hint suggestions on a local day (suggest limit). */
export async function suggestTermsOn(day: string): Promise<number> {
  const agg = await prisma.aiCall.aggregate({
    where: { purpose: { in: ['WORD_SUGGEST', 'MNEMONIC'] }, day: dayToDb(day) },
    _sum: { termCount: true },
  });
  return agg._sum.termCount ?? 0;
}

/** Reading passages requested on a local day ("New text" included; retries count once). */
export async function readingsOn(day: string): Promise<number> {
  const agg = await prisma.aiCall.aggregate({
    where: { purpose: 'READING', day: dayToDb(day) },
    _sum: { termCount: true },
  });
  return agg._sum.termCount ?? 0;
}
