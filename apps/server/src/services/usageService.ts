import { AI_PURPOSES, type AiPurpose, type UsageResponse, type UsageTotals } from '@lexi/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { localDay, startOfLocalMonth } from '../domain/dates.js';
import { estimateCostUsd } from '../domain/usage.js';
import { aiCallsOn, suggestTermsOn } from './aiCallService.js';
import { getSettings } from './settingsService.js';

const cost = (inputTokens: number, outputTokens: number) =>
  estimateCostUsd(
    inputTokens,
    outputTokens,
    env.AI_INPUT_PRICE_PER_MTOK,
    env.AI_OUTPUT_PRICE_PER_MTOK,
  );

/** GET /api/usage — AI calls and tokens this month, split by purpose, with estimated cost. */
export async function getUsage(now = new Date()): Promise<UsageResponse> {
  const settings = await getSettings();
  const monthStart = startOfLocalMonth(now, settings.timezone);
  const groups = await prisma.aiCall.groupBy({
    by: ['purpose'],
    where: { createdAt: { gte: monthStart } },
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true },
  });

  const byPurpose = {} as Record<AiPurpose, UsageTotals>;
  for (const purpose of AI_PURPOSES) {
    const g = groups.find((x) => x.purpose === purpose);
    const inputTokens = g?._sum.inputTokens ?? 0;
    const outputTokens = g?._sum.outputTokens ?? 0;
    byPurpose[purpose] = {
      calls: g?._count._all ?? 0,
      inputTokens,
      outputTokens,
      estimatedCostUsd: cost(inputTokens, outputTokens),
    };
  }
  const totals = Object.values(byPurpose);
  const inputTokens = totals.reduce((n, t) => n + t.inputTokens, 0);
  const outputTokens = totals.reduce((n, t) => n + t.outputTokens, 0);
  const day = localDay(now, settings.timezone);
  return {
    month: day.slice(0, 7),
    calls: totals.reduce((n, t) => n + t.calls, 0),
    inputTokens,
    outputTokens,
    estimatedCostUsd: cost(inputTokens, outputTokens),
    byPurpose,
    today: {
      calls: await aiCallsOn('SENTENCE_FEEDBACK', day),
      limit: settings.dailyAiCallLimit,
      suggestTerms: await suggestTermsOn(day),
      suggestLimit: settings.dailySuggestLimit,
    },
    model: env.AI_MODEL,
  };
}
