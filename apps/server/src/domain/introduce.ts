import { INTRO_MAX_ATTEMPTS, type IntroduceBody } from '@lexi/shared';

/** Why an introduce request is invalid, or null. */
export function introAttemptsProblem(
  attempts: IntroduceBody['attempts'],
  pendingIds: ReadonlySet<string>,
): string | null {
  const stray = attempts.find((a) => !pendingIds.has(a.wordId));
  if (stray) return `Word ${stray.wordId} is not one of today's new words`;
  const counts = new Map<string, number>();
  for (const a of attempts) counts.set(a.wordId, (counts.get(a.wordId) ?? 0) + 1);
  if ([...pendingIds].some((id) => !counts.has(id))) return 'Every new word needs a recall attempt';
  if ([...counts.values()].some((n) => n > INTRO_MAX_ATTEMPTS)) {
    return `At most ${INTRO_MAX_ATTEMPTS} recall attempts per word`;
  }
  return null;
}

/**
 * ReviewLog rows for the quick recall round: source INTRO_RECALL and never scheduled, so
 * they do not touch FSRS, graduation or retention. Timestamps keep the attempt order.
 */
export function introReviewLogs(
  attempts: IntroduceBody['attempts'],
  ctx: { now: Date; reviewDay: Date; sessionId: string },
) {
  return attempts.map((a, i) => ({
    wordId: a.wordId,
    rating: a.rating,
    format: 'RECOGNITION' as const,
    source: 'INTRO_RECALL' as const,
    responseMs: a.responseMs ?? null,
    reviewedAt: new Date(ctx.now.getTime() - (attempts.length - i)),
    reviewDay: ctx.reviewDay,
    scheduled: false,
    sessionId: ctx.sessionId,
  }));
}
