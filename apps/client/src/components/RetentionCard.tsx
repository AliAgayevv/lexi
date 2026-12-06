import { useRetention } from '../api/queries';

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** "Retention · last 30 days: 87% (214 reviews) · target 90%" — same style as the AI usage card. */
export function RetentionCard() {
  const retention = useRetention();
  if (!retention.data) return null;
  const r = retention.data;
  return (
    <section
      aria-label="Retention"
      className="flex items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3.5"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-semibold text-text-2">
          Retention · last {r.windowDays} days
        </span>
        <span className="text-[13px] text-muted">
          {r.retention === null
            ? `Not enough data yet · ${r.reviews} of 30 reviews`
            : `${r.reviews} reviews · target ${pct(r.target)}`}
        </span>
      </div>
      <span className="shrink-0 font-display text-xl font-semibold">
        {r.retention === null ? '—' : pct(r.retention)}
      </span>
    </section>
  );
}
