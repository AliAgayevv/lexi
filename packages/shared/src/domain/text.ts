/** Canonical form of a term, used for duplicate detection and answer comparison. */
export function normalizeTerm(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[‐-―]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Canonical form of a confusable-group tag, so "Reluctant / Hesitant" and
 * "reluctant/hesitant" are treated as the same group. Empty input means no group.
 */
export function normalizeGroup(input: string | null | undefined): string | null {
  if (input == null) return null;
  const normalized = normalizeTerm(input).replace(/\s*\/\s*/g, '/');
  return normalized === '' ? null : normalized;
}
