import { RATINGS, RATING_LABELS, type Rating, type RatingPreviews } from '@lexi/shared';
import { useHotkeys } from '../../hooks/useHotkeys';
import { intervalLabel } from '../../lib/format';
import { cx } from './cx';

const LABEL_COLOR: Record<Rating, string> = {
  AGAIN: 'text-again',
  HARD: 'text-hard',
  GOOD: 'text-good',
  EASY: 'text-easy',
};

export const PRACTICE_NOTE = "Practice — doesn't change your schedule";

/**
 * Again / Hard / Good / Easy with the next interval under each label (keys 1–4).
 * `previews: null` means the rating is practice: no intervals, a note instead.
 * `compact` is the Quiz variant: 52px, labels only.
 */
export function RatingBar({
  onRate,
  disabled,
  previews,
  compact,
}: {
  onRate: (rating: Rating) => void;
  disabled?: boolean;
  previews?: RatingPreviews | null;
  compact?: boolean;
}) {
  useHotkeys(
    Object.fromEntries(RATINGS.map((r, i) => [String(i + 1), () => onRate(r)])),
    !disabled,
  );
  const now = new Date();
  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate your recall">
        {RATINGS.map((rating) => {
          const interval = !compact && previews ? intervalLabel(previews[rating], now) : null;
          return (
            <button
              key={rating}
              type="button"
              disabled={disabled}
              onClick={() => onRate(rating)}
              aria-label={interval ? `${RATING_LABELS[rating]}, next in ${interval}` : undefined}
              className={cx(
                'flex flex-col items-center justify-center gap-0.5 rounded-[14px] border border-border bg-surface transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50',
                compact ? 'h-13' : 'h-16',
              )}
            >
              <span className={cx('text-[15px] font-semibold', LABEL_COLOR[rating])}>
                {RATING_LABELS[rating]}
              </span>
              {interval && <span className="text-xs text-muted">{interval}</span>}
            </button>
          );
        })}
      </div>
      {!compact && previews === null && (
        <p className="m-0 text-center text-[13px] text-muted">{PRACTICE_NOTE}</p>
      )}
    </div>
  );
}
