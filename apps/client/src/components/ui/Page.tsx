import type { ReactNode } from 'react';
import { cx } from './cx';

/** Page title in Space Grotesk (30px on Add/Words, 34px on Today). */
export function PageTitle({ children, large }: { children: ReactNode; large?: boolean }) {
  return (
    <h1
      className={cx(
        'm-0 font-display font-semibold tracking-[-0.02em]',
        large ? 'text-[34px] leading-tight' : 'text-[30px] leading-tight',
      )}
    >
      {children}
    </h1>
  );
}

/** Title with a small meta text on the right, baseline-aligned. */
export function PageHeader({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <header className="flex items-baseline justify-between gap-4">
      <PageTitle>{title}</PageTitle>
      {meta && <span className="text-[13px] text-muted">{meta}</span>}
    </header>
  );
}

/** Pushes the following content (the primary action) to the bottom of the screen. */
export function Spacer() {
  return <div className="flex-1" aria-hidden="true" />;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className="m-0 py-16 text-center text-muted" aria-live="polite">
      {label}
    </p>
  );
}

/** Plain white card (radius 16) for list/info content. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-border bg-surface p-4', className)}>
      {children}
    </div>
  );
}
