import { z } from 'zod';

export const UsageResponseSchema = z.object({
  month: z.string(),
  calls: z.number().int(),
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  estimatedCostUsd: z.number(),
  today: z.object({ calls: z.number().int(), limit: z.number().int() }),
  model: z.string(),
});
export type UsageResponse = z.infer<typeof UsageResponseSchema>;
