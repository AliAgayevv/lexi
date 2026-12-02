import { RATINGS, RATING_LABELS, type Rating } from '@lexi/shared';
import { useHotkeys } from '../hooks/useHotkeys';

/** Again / Hard / Good / Easy. Keys 1–4 on desktop. */
export function RatingBar({
  onRate,
  disabled,
}: {
  onRate: (rating: Rating) => void;
  disabled?: boolean;
}) {
  useHotkeys(
    Object.fromEntries(RATINGS.map((r, i) => [String(i + 1), () => onRate(r)])),
    !disabled,
  );
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="How well did you remember?">
      {RATINGS.map((rating, i) => (
        <button
          key={rating}
          type="button"
          disabled={disabled}
          onClick={() => onRate(rating)}
          className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-stone-300 bg-white text-base font-medium hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800"
        >
          {RATING_LABELS[rating]}
          <kbd className="hidden text-xs font-normal text-stone-400 sm:block">{i + 1}</kbd>
        </button>
      ))}
    </div>
  );
}
