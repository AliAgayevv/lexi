import { SESSION_STEPS, type SessionStep } from '@lexi/shared';
import { cx } from './ui';

const LABELS: Record<SessionStep, string> = {
  REVIEWS: 'Reviews',
  SENTENCES: 'Sentences',
  NEW_WORDS: 'New words',
  DONE: 'Done',
};

export function Stepper({ step }: { step: SessionStep }) {
  const current = SESSION_STEPS.indexOf(step);
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Today's steps">
      {SESSION_STEPS.map((s, i) => (
        <li
          key={s}
          className="flex items-center gap-2"
          aria-current={i === current ? 'step' : undefined}
        >
          {i > 0 && <span className="text-stone-300 dark:text-stone-700">→</span>}
          <span
            className={cx(
              i === current && 'font-semibold text-stone-900 dark:text-stone-100',
              i < current && 'text-stone-400 line-through decoration-stone-300',
              i > current && 'text-stone-400',
            )}
          >
            {LABELS[s]}
          </span>
        </li>
      ))}
    </ol>
  );
}
