import type { UsageResponse } from '@lexi/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { localDay, startOfLocalMonth } from '../domain/dates.js';
import { estimateCostUsd } from '../domain/usage.js';
import { aiCallsOn } from './sentenceService.js';
import { getSettings } from './settingsService.js';

/** GET /api/usage — AI calls and tokens this month, with an estimated cost. */
export async function getUsage(now = new Date()): Promise<UsageResponse> {
  const settings = await getSettings();
  const monthStart = startOfLocalMonth(now, settings.timezone);
  const agg = await prisma.sentenceAttempt.aggregate({
    where: { createdAt: { gte: monthStart } },
    _sum: { aiCalls: true, inputTokens: true, outputTokens: true },
  });
  const inputTokens = agg._sum.inputTokens ?? 0;
  const outputTokens = agg._sum.outputTokens ?? 0;
  const day = localDay(now, settings.timezone);
  return {
    month: day.slice(0, 7),
    calls: agg._sum.aiCalls ?? 0,
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateCostUsd(
      inputTokens,
      outputTokens,
      env.AI_INPUT_PRICE_PER_MTOK,
      env.AI_OUTPUT_PRICE_PER_MTOK,
    ),
    today: { calls: await aiCallsOn(day), limit: settings.dailyAiCallLimit },
    model: env.AI_MODEL,
  };
}
