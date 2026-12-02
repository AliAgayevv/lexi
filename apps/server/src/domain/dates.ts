/**
 * Timezone helpers built on Intl (no dependencies). A "day" is a local calendar date
 * string "YYYY-MM-DD" in the user's timezone; database DATE columns store it as UTC midnight.
 */

const DAY_MS = 86_400_000;

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

function localParts(at: Date, tz: string): LocalParts {
  const out: Record<string, number> = {};
  for (const part of formatter(tz).formatToParts(at)) {
    if (part.type !== 'literal') out[part.type] = Number(part.value);
  }
  return {
    year: out.year ?? 0,
    month: out.month ?? 1,
    day: out.day ?? 1,
    hour: out.hour ?? 0,
    minute: out.minute ?? 0,
    second: out.second ?? 0,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day "YYYY-MM-DD" of an instant. */
export function localDay(at: Date, tz: string): string {
  const p = localParts(at, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Local wall-clock time "HH:mm" of an instant. */
export function localTime(at: Date, tz: string): string {
  const p = localParts(at, tz);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Offset of `tz` from UTC at `at`, in milliseconds (positive east of Greenwich). */
function offsetMs(at: Date, tz: string): number {
  const p = localParts(at, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

function parseDay(day: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) throw new Error(`Invalid day: ${day}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** The UTC instant at which local midnight of `day` occurs in `tz`. */
export function localMidnight(day: string, tz: string): Date {
  const [y, m, d] = parseDay(day);
  const naive = Date.UTC(y, m - 1, d);
  const first = naive - offsetMs(new Date(naive), tz);
  // Re-check once: the offset can differ across a DST transition.
  const second = naive - offsetMs(new Date(first), tz);
  return new Date(second);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = parseDay(day);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

export function startOfLocalDay(at: Date, tz: string): Date {
  return localMidnight(localDay(at, tz), tz);
}

export function startOfNextLocalDay(at: Date, tz: string): Date {
  return localMidnight(addDays(localDay(at, tz), 1), tz);
}

export function startOfLocalMonth(at: Date, tz: string): Date {
  return localMidnight(`${localDay(at, tz).slice(0, 7)}-01`, tz);
}

/**
 * A card is due today if its due time falls before the next local midnight. This way a
 * card reviewed at 20:00 yesterday is available all of today, not only after 20:00.
 */
export function isDueToday(due: Date, now: Date, tz: string): boolean {
  return due.getTime() < startOfNextLocalDay(now, tz).getTime();
}

/** Day string → value for a Postgres DATE column (UTC midnight). */
export function dayToDb(day: string): Date {
  parseDay(day);
  return new Date(`${day}T00:00:00.000Z`);
}

/** Postgres DATE column value → day string. */
export function dbToDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export interface QuietHours {
  start: string;
  end: string;
}

function minutesOf(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

/** Quiet hours may wrap past midnight (22:00–08:00). start === end means none. */
export function isInQuietHours(now: Date, tz: string, quiet: QuietHours | null): boolean {
  if (!quiet) return false;
  const start = minutesOf(quiet.start);
  const end = minutesOf(quiet.end);
  if (start === end) return false;
  const t = minutesOf(localTime(now, tz));
  return start < end ? t >= start && t < end : t >= start || t < end;
}

/**
 * If `now` falls in a configured quiz minute (local time) outside quiet hours, returns the
 * slot key "YYYY-MM-DDTHH:mm"; otherwise null. Meant to be called once a minute.
 */
export function matchQuizSlot(
  now: Date,
  tz: string,
  quizTimes: readonly string[],
  quiet: QuietHours | null,
): string | null {
  const time = localTime(now, tz);
  if (!quizTimes.includes(time)) return null;
  if (isInQuietHours(now, tz, quiet)) return null;
  return `${localDay(now, tz)}T${time}`;
}
