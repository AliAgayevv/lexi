import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayToDb,
  dbToDay,
  isDueToday,
  isInQuietHours,
  localDay,
  localMidnight,
  localTime,
  matchQuizSlot,
  startOfLocalMonth,
  startOfNextLocalDay,
} from './dates.js';

const BAKU = 'Asia/Baku'; // UTC+4, no DST

describe('local day/time', () => {
  it('uses the user timezone, not UTC', () => {
    const at = new Date('2026-12-01T21:30:00Z'); // 01:30 on Dec 2 in Baku
    expect(localDay(at, BAKU)).toBe('2026-12-02');
    expect(localTime(at, BAKU)).toBe('01:30');
    expect(localDay(at, 'UTC')).toBe('2026-12-01');
  });

  it('local midnight of a day', () => {
    expect(localMidnight('2026-12-02', BAKU).toISOString()).toBe('2026-12-01T20:00:00.000Z');
    expect(localMidnight('2026-12-02', 'UTC').toISOString()).toBe('2026-12-02T00:00:00.000Z');
  });

  it('handles DST transitions', () => {
    // Europe/Berlin switches to summer time on 2026-03-29.
    expect(localMidnight('2026-03-29', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-28T23:00:00.000Z',
    );
    expect(localMidnight('2026-03-30', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-29T22:00:00.000Z',
    );
  });

  it('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('start of next day and month', () => {
    const at = new Date('2026-12-02T10:00:00Z');
    expect(startOfNextLocalDay(at, BAKU).toISOString()).toBe('2026-12-02T20:00:00.000Z');
    expect(startOfLocalMonth(at, BAKU).toISOString()).toBe('2026-11-30T20:00:00.000Z');
  });

  it('round-trips DATE column values', () => {
    expect(dbToDay(dayToDb('2026-12-02'))).toBe('2026-12-02');
    expect(() => dayToDb('12/02/2026')).toThrow();
  });
});

describe('isDueToday', () => {
  const now = new Date('2026-12-02T06:00:00Z'); // 10:00 in Baku
  it('includes anything due before local midnight', () => {
    expect(isDueToday(new Date('2026-12-02T16:00:00Z'), now, BAKU)).toBe(true); // 20:00 today
    expect(isDueToday(new Date('2026-11-20T00:00:00Z'), now, BAKU)).toBe(true); // overdue
  });
  it('excludes tomorrow', () => {
    expect(isDueToday(new Date('2026-12-02T20:00:00Z'), now, BAKU)).toBe(false); // 00:00 tomorrow
  });
});

describe('quiet hours', () => {
  const quiet = { start: '22:00', end: '08:00' };
  const at = (hhmmUtc: string) => new Date(`2026-12-02T${hhmmUtc}:00Z`);
  it('wraps past midnight', () => {
    expect(isInQuietHours(at('19:00'), BAKU, quiet)).toBe(true); // 23:00
    expect(isInQuietHours(at('02:00'), BAKU, quiet)).toBe(true); // 06:00
    expect(isInQuietHours(at('04:00'), BAKU, quiet)).toBe(false); // 08:00, end exclusive
    expect(isInQuietHours(at('07:00'), BAKU, quiet)).toBe(false); // 11:00
  });
  it('same-day range and no quiet hours', () => {
    expect(isInQuietHours(at('09:00'), BAKU, { start: '12:00', end: '14:00' })).toBe(true);
    expect(isInQuietHours(at('09:00'), BAKU, null)).toBe(false);
    expect(isInQuietHours(at('09:00'), BAKU, { start: '10:00', end: '10:00' })).toBe(false);
  });
});

describe('matchQuizSlot', () => {
  const times = ['11:00', '15:00', '23:00'];
  const quiet = { start: '22:00', end: '08:00' };
  it('matches a configured minute in local time', () => {
    expect(matchQuizSlot(new Date('2026-12-02T07:00:30Z'), BAKU, times, quiet)).toBe(
      '2026-12-02T11:00',
    );
  });
  it('ignores other minutes and quiet hours', () => {
    expect(matchQuizSlot(new Date('2026-12-02T07:01:00Z'), BAKU, times, quiet)).toBeNull();
    expect(matchQuizSlot(new Date('2026-12-02T19:00:00Z'), BAKU, times, quiet)).toBeNull();
  });
});
