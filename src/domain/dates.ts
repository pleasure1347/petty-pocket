/**
 * Calendar dates as plain text: `2026-12-23` for a day and `2026-12` for a month.
 * Text order is time order, so `a < b` is a safe comparison. Sums run on UTC days,
 * so clock changes can never make a day 23 or 25 hours long.
 */
export type DateStr = string;
export type MonthStr = string;

const DAY_MS = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const pad = (n: number) => String(n).padStart(2, '0');

const utc = (d: DateStr) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromUtc = (ms: number): DateStr => new Date(ms).toISOString().slice(0, 10);

export function isDate(value: unknown): value is DateStr {
  // Rolling over (30 Feb becomes 2 Mar) gives a different text, so impossible dates fail here.
  return typeof value === 'string' && DATE_RE.test(value) && Number.isFinite(utc(value)) && fromUtc(utc(value)) === value;
}
export const isMonth = (value: unknown): value is MonthStr => typeof value === 'string' && MONTH_RE.test(value);

/** The day on this device's own calendar. */
export const toDateStr = (d: Date): DateStr => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const monthOf = (d: DateStr): MonthStr => d.slice(0, 7);
export const dayOf = (d: DateStr): number => +d.slice(8, 10);
export const addDays = (d: DateStr, n: number): DateStr => fromUtc(utc(d) + n * DAY_MS);
/** Whole days from `b` to `a`. */
export const diffDays = (a: DateStr, b: DateStr): number => Math.round((utc(a) - utc(b)) / DAY_MS);
/** Sunday = 0. */
export const weekday = (d: DateStr): number => new Date(utc(d)).getUTCDay();

export function addMonths(m: MonthStr, n: number): MonthStr {
  const index = +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1) + n;
  return `${Math.floor(index / 12)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}
export const daysIn = (m: MonthStr): number => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
/** Day `day` of the month, or its last day when the month is shorter (the 31st in February). */
export const dayInMonth = (m: MonthStr, day: number): DateStr => `${m}-${pad(Math.min(Math.max(1, day), daysIn(m)))}`;
export const lastDay = (m: MonthStr): DateStr => dayInMonth(m, 31);

/** Every month from `from` to `to`, both included; empty when `from` is later. */
export function eachMonth(from: MonthStr, to: MonthStr): MonthStr[] {
  const out: MonthStr[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** The first month that is complete for someone who starts on `d`. */
export const firstFullMonth = (d: DateStr): MonthStr => (dayOf(d) === 1 ? monthOf(d) : addMonths(monthOf(d), 1));

export const msUntilMidnight = (now: Date): number =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
