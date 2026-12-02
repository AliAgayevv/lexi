const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const DAY = 86_400_000;

/** "today", "tomorrow", "in 5 days", "3 days ago", "in 2 months". */
export function relativeDue(iso: string, now = new Date()): string {
  const due = new Date(iso);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(due) - startOf(now)) / DAY);
  if (Math.abs(days) < 45) return rtf.format(days, 'day');
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), 'month');
  return rtf.format(Math.round(days / 365), 'year');
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function plural(n: number, word: string, pluralWord = `${word}s`): string {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

/** "Wednesday, 2 December" for a local "YYYY-MM-DD" day. */
export function longDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).formatToParts(new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  // Built from parts: ICU versions differ on the comma after the weekday.
  return `${part('weekday')}, ${part('day')} ${part('month')}`;
}

/** "December" for "2026-12". */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, 1)),
  );
}

function daysUntil(iso: string, now: Date): number {
  return Math.round((new Date(iso).getTime() - now.getTime()) / DAY);
}

function spanLabel(days: number): string {
  if (days < 45) return plural(days, 'day');
  if (days < 365) return plural(Math.round(days / 30), 'month');
  const years = Math.round((days / 365) * 10) / 10;
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}

/** Interval until a preview due date: "1 day", "16 days", "2 months". Never below one day. */
export function intervalLabel(iso: string, now = new Date()): string {
  return spanLabel(Math.max(1, daysUntil(iso, now)));
}

/** Word-list due label: "Due today", "Tomorrow", "In 3 days", "In 2 months". */
export function dueLabel(iso: string, now = new Date()): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date(iso)) - startOf(now)) / DAY);
  if (days <= 0) return 'Due today';
  if (days === 1) return 'Tomorrow';
  return `In ${spanLabel(days)}`;
}

/** 34600 → "34.6k", 1200000 → "1.2M". */
export function compactNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
    .format(value)
    .replace('K', 'k');
}

/** "claude-haiku-5-5" → "Haiku 5.5"; unknown ids are returned as is. */
export function modelLabel(model: string): string {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d))?(?:-|$)/.exec(model);
  if (!m || !m[1] || !m[2]) return model;
  const name = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  return `${name} ${m[2]}${m[3] ? `.${m[3]}` : ''}`;
}

/** "≈ $0.01", "< $0.01", "$0.00". */
export function costLabel(usd: number): string {
  if (usd === 0) return '$0.00';
  if (usd < 0.01) return '< $0.01';
  return `≈ ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(usd)}`;
}

const minutesOf = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * The next quiz notification time after `now`, skipping quiet hours (same rule as the
 * server's cron): `{ time: "15:00", tomorrow: false }`, or null if none is scheduled.
 */
export function nextQuizTime(
  quizTimes: readonly string[],
  quiet: { start: string; end: string } | null,
  timeZone: string,
  now = new Date(),
): { time: string; tomorrow: boolean } | null {
  const inQuiet = (t: number) => {
    if (!quiet) return false;
    const start = minutesOf(quiet.start);
    const end = minutesOf(quiet.end);
    if (start === end) return false;
    return start < end ? t >= start && t < end : t >= start || t < end;
  };
  const allowed = [...quizTimes]
    .sort((a, b) => minutesOf(a) - minutesOf(b))
    .filter((t) => !inQuiet(minutesOf(t)));
  const first = allowed[0];
  if (!first) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const nowMinutes = minutesOf(`${hh}:${mm}`);
  const later = allowed.find((t) => minutesOf(t) > nowMinutes);
  return later ? { time: later, tomorrow: false } : { time: first, tomorrow: true };
}
