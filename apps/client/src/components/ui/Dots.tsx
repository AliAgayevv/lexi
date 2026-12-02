import { cx } from './cx';

/** Position dots: the current one is a wide pill; earlier ones accent, later ones grey. */
export function Dots({ count, current, label }: { count: number; current: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex justify-center gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cx(
            'h-2 rounded-full',
            i === current ? 'w-5 bg-accent' : 'w-2',
            i < current && 'bg-accent',
            i > current && 'bg-border-input',
          )}
        />
      ))}
    </div>
  );
}
