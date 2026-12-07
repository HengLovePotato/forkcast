import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayOfWeek,
  daysBetween,
  formatRange,
  isIsoDate,
  isValidTimeZone,
  startOfWeek,
  todayIn,
  weekDates,
} from '@/domain/week';

describe('week helpers', () => {
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-12-08')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('08/12/2026')).toBe(false);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('finds the start of the week for Monday and Sunday starts', () => {
    // 2026-12-08 is a Tuesday
    expect(dayOfWeek('2026-12-08')).toBe(2);
    expect(startOfWeek('2026-12-08', 1)).toBe('2026-12-07');
    expect(startOfWeek('2026-12-08', 0)).toBe('2026-12-06');
    expect(startOfWeek('2026-12-07', 1)).toBe('2026-12-07');
    expect(startOfWeek('2026-12-06', 1)).toBe('2026-11-30');
  });

  it('lists the seven days of a week', () => {
    const days = weekDates('2026-12-28');
    expect(days).toHaveLength(7);
    expect(days[6]).toBe('2027-01-03');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-01')).toBe(-7);
  });

  it("returns today's date in the user's time zone", () => {
    const now = new Date('2026-12-07T20:30:00Z');
    expect(todayIn('Asia/Kuala_Lumpur', now)).toBe('2026-12-08');
    expect(todayIn('America/New_York', now)).toBe('2026-12-07');
  });

  it('validates time zones', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });

  it('formats ranges compactly', () => {
    expect(formatRange('2026-12-07', '2026-12-13')).toBe('7 – 13 Dec 2026');
    expect(formatRange('2026-11-30', '2026-12-06')).toBe('30 Nov – 6 Dec 2026');
    expect(formatRange('2026-12-28', '2027-01-03')).toBe('28 Dec 2026 – 3 Jan 2027');
  });
});
