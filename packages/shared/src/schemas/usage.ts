import { z } from 'zod';
import { AI_PURPOSES } from '../enums.js';

export const UsageTotalsSchema = z.object({
  calls: z.number().int(),
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  estimatedCostUsd: z.number(),
});
export type UsageTotals = z.infer<typeof UsageTotalsSchema>;

export const UsageResponseSchema = z.object({
  month: z.string(),
  /** Totals over all purposes; kept flat for the usage card. */
  calls: z.number().int(),
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  estimatedCostUsd: z.number(),
  byPurpose: z.record(z.enum(AI_PURPOSES), UsageTotalsSchema),
  today: z.object({
    calls: z.number().int(),
    limit: z.number().int(),
    suggestTerms: z.number().int(),
    suggestLimit: z.number().int(),
  }),
  model: z.string(),
});
export type UsageResponse = z.infer<typeof UsageResponseSchema>;
