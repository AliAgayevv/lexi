/** Estimated USD cost from token counts and per-million-token prices. */
export function estimateCostUsd(
  inputTokens: number,
  outputTokens: number,
  inputPricePerMTok: number,
  outputPricePerMTok: number,
): number {
  const cost = (inputTokens * inputPricePerMTok + outputTokens * outputPricePerMTok) / 1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
