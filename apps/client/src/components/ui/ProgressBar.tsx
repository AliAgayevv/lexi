/** Thin progress bar: 4px in session headers, 6px on Today. `value` is 0–1. */
export function ProgressBar({
  value,
  thick,
  label,
}: {
  value: number;
  thick?: boolean;
  label: string;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={thick ? 'h-1.5 rounded-[3px] bg-border' : 'h-1 rounded-[2px] bg-border'}
    >
      <div
        className={thick ? 'h-1.5 rounded-[3px] bg-accent' : 'h-1 rounded-[2px] bg-accent'}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
