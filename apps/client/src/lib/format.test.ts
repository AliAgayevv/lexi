import { describe, expect, it } from 'vitest';
import {
  compactNumber,
  costLabel,
  dueLabel,
  intervalLabel,
  longDate,
  modelLabel,
  monthName,
  nextQuizTime,
} from './format';

const now = new Date('2026-12-02T10:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

describe('format helpers', () => {
  it('formats the Today date and usage month', () => {
    expect(longDate('2026-12-02')).toBe('Wednesday, 2 December');
    expect(monthName('2026-12')).toBe('December');
  });

  it('labels rating intervals, at least one day', () => {
    expect(intervalLabel(inDays(0.4), now)).toBe('1 day');
    expect(intervalLabel(inDays(7), now)).toBe('7 days');
    expect(intervalLabel(inDays(60), now)).toBe('2 months');
    expect(intervalLabel(inDays(400), now)).toBe('1.1 years');
  });

  it('labels due dates for the word list', () => {
    expect(dueLabel(inDays(-3), now)).toBe('Due today');
    expect(dueLabel(inDays(1), now)).toBe('Tomorrow');
    expect(dueLabel(inDays(3), now)).toBe('In 3 days');
  });

  it('formats usage numbers', () => {
    expect(compactNumber(34_600)).toBe('34.6k');
    expect(compactNumber(950)).toBe('950');
    expect(modelLabel('claude-haiku-5-5')).toBe('Haiku 5.5');
    expect(modelLabel('claude-opus-5')).toBe('Opus 5');
    expect(modelLabel('custom-model')).toBe('custom-model');
    expect(costLabel(0)).toBe('$0.00');
    expect(costLabel(0.004)).toBe('< $0.01');
    expect(costLabel(0.0123)).toBe('≈ $0.01');
  });
});

describe('nextQuizTime', () => {
  const times = ['19:00', '11:00', '15:00'];
  // 10:00Z is 14:00 in Asia/Baku (UTC+4).
  it('picks the next time later today', () => {
    expect(nextQuizTime(times, null, 'Asia/Baku', now)).toEqual({ time: '15:00', tomorrow: false });
  });

  it('rolls over to tomorrow after the last slot', () => {
    const late = new Date('2026-12-02T16:30:00Z'); // 20:30 in Baku
    expect(nextQuizTime(times, null, 'Asia/Baku', late)).toEqual({ time: '11:00', tomorrow: true });
  });

  it('skips slots inside quiet hours, including ones that wrap past midnight', () => {
    expect(nextQuizTime(times, { start: '14:30', end: '16:00' }, 'Asia/Baku', now)).toEqual({
      time: '19:00',
      tomorrow: false,
    });
    expect(
      nextQuizTime(['23:00', '07:00'], { start: '22:00', end: '08:00' }, 'UTC', now),
    ).toBeNull();
  });

  it('returns null without quiz times', () => {
    expect(nextQuizTime([], null, 'UTC', now)).toBeNull();
  });
});
