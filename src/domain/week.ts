/**
 * Date helpers for date-only values ("YYYY-MM-DD"). Meals are planned on calendar
 * days in the user's time zone, so we never mix in times or the server's zone.
 */
export type WeekStart = 0 | 1; // 0 = Sunday, 1 = Monday

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function toUtc(date: string): Date {
  if (!isIsoDate(date)) throw new RangeError(`Invalid date: ${date}`);
  return new Date(`${date}T00:00:00Z`);
}

function fromUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** 0 = Sunday … 6 = Saturday */
export function dayOfWeek(date: string): number {
  return toUtc(date).getUTCDay();
}

export function startOfWeek(date: string, weekStartsOn: WeekStart): string {
  const offset = (dayOfWeek(date) - weekStartsOn + 7) % 7;
  return addDays(date, -offset);
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's calendar date in a time zone, e.g. "2026-12-08" in Asia/Kuala_Lumpur. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function formatDay(date: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return toUtc(date).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
}

/** "8 – 14 Dec 2026" or "29 Dec 2026 – 4 Jan 2027" */
export function formatRange(start: string, end: string): string {
  const s = toUtc(start);
  const e = toUtc(end);
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  const sameMonth = sameYear && s.getUTCMonth() === e.getUTCMonth();
  const left = formatDay(
    start,
    sameMonth
      ? { day: 'numeric' }
      : sameYear
        ? { day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'short', year: 'numeric' },
  );
  const right = formatDay(end, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${left} – ${right}`;
}
