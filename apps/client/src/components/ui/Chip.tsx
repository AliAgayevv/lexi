import type { ReactNode } from 'react';
import { cx } from './cx';

/** Filter chip (Words): pressed = ink, otherwise white with an input border. */
export function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'min-h-9 rounded-full border px-3 text-[13px] font-semibold',
        pressed
          ? 'border-ink bg-ink text-white'
          : 'border-border-input bg-surface text-text-2 hover:bg-bg',
      )}
    >
      {children}
    </button>
  );
}

export type WordChipState = 'done' | 'current' | 'pending';

/** Word chip in the Sentences step: done ✓, current (accent), still to do. */
export function WordChip({ state, children }: { state: WordChipState; children: ReactNode }) {
  return (
    <li
      aria-current={state === 'current' ? 'step' : undefined}
      className={cx(
        'rounded-full px-2.5 py-1.5 text-[13px]',
        state === 'done' && 'bg-good-bg font-medium text-good',
        state === 'current' && 'bg-accent font-semibold text-white',
        state === 'pending' && 'border border-border bg-surface text-text-2',
      )}
    >
      {state === 'done' && <span aria-label="done">✓ </span>}
      {children}
    </li>
  );
}
