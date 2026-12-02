import type { WordStatus } from '@lexi/shared';
import { cx } from './cx';

const PILL: Record<WordStatus, { label: string; className: string }> = {
  LEARNING: { label: 'Learning', className: 'bg-accent-soft text-accent' },
  LEARNED: { label: 'Learned', className: 'bg-good-bg text-good' },
  QUEUED: { label: 'Queued', className: 'bg-chip text-text-2' },
};

export const STATUS_LABEL: Record<WordStatus, string> = {
  LEARNING: PILL.LEARNING.label,
  LEARNED: PILL.LEARNED.label,
  QUEUED: PILL.QUEUED.label,
};

export function StatusPill({ status }: { status: WordStatus }) {
  const pill = PILL[status];
  return (
    <span
      className={cx(
        'rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        pill.className,
      )}
    >
      {pill.label}
    </span>
  );
}
