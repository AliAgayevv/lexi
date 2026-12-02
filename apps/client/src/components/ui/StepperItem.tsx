import { Check } from 'lucide-react';
import { cx } from './cx';

export type StepState = 'done' | 'current' | 'pending';

/** One row of the Today stepper: number circle, title + subtitle, count on the right. */
export function StepperItem({
  number,
  title,
  subtitle,
  count,
  state,
}: {
  number: number;
  title: string;
  subtitle: string;
  count: string;
  state: StepState;
}) {
  return (
    <li
      aria-current={state === 'current' ? 'step' : undefined}
      className={cx(
        'flex items-center gap-3.5 rounded-2xl bg-surface p-4',
        state === 'current' ? 'border-[1.5px] border-accent' : 'border border-border',
      )}
    >
      <span
        className={cx(
          'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
          state === 'current' && 'bg-accent text-white',
          state === 'pending' && 'bg-chip text-text-2',
          state === 'done' && 'bg-good-bg text-good',
        )}
      >
        {state === 'done' ? <Check size={16} strokeWidth={2.2} aria-label="Done" /> : number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-[13px] text-muted">{subtitle}</span>
      </div>
      <span
        className={cx(
          'shrink-0 text-sm',
          state === 'current' ? 'font-semibold text-accent' : 'text-muted',
          state === 'done' && 'text-good',
        )}
      >
        {count}
      </span>
    </li>
  );
}
