import { expenses, sum } from './budget';
import type { DateStr, MonthStr } from './dates';
import { dayInMonth, lastDay } from './dates';
import type { Sen } from './money';
import type { Transaction } from './types';

export type TypeFilter = 'all' | 'expense' | 'income' | 'aa' | 'transfer' | 'repayment';

export interface EntryFilter {
  text: string;
  type: TypeFilter;
  /** Empty: every category. */
  categoryIds: string[];
  min: Sen | null;
  max: Sen | null;
  /** `month` follows the month shown at the top of the screen. */
  dates: 'month' | 'all' | { from: DateStr | null; to: DateStr | null };
}

export const noFilter: EntryFilter = { text: '', type: 'all', categoryIds: [], min: null, max: null, dates: 'month' };

export const isFiltered = (f: EntryFilter): boolean =>
  f.text.trim() !== '' || f.type !== 'all' || f.categoryIds.length > 0 || f.min !== null || f.max !== null || f.dates !== 'month';

const fold = (s: string) => s.normalize('NFKC').toLocaleLowerCase();

/** `titleOf` gives what the list shows as an entry's title, so searching finds what people can see. */
export function applyFilter(entries: Transaction[], f: EntryFilter, month: MonthStr, titleOf: (t: Transaction) => string): Transaction[] {
  const from = f.dates === 'month' ? dayInMonth(month, 1) : f.dates === 'all' ? null : f.dates.from;
  const to = f.dates === 'month' ? lastDay(month) : f.dates === 'all' ? null : f.dates.to;
  const words = fold(f.text).split(/\s+/).filter(Boolean);
  return entries.filter((t) => {
    if (f.type === 'aa' ? !t.aaPending : f.type !== 'all' && t.type !== f.type) return false;
    if (f.categoryIds.length && !f.categoryIds.includes(t.categoryId ?? '')) return false;
    if ((f.min !== null && t.amount < f.min) || (f.max !== null && t.amount > f.max)) return false;
    if ((from && t.date < from) || (to && t.date > to)) return false;
    if (!words.length) return true;
    const text = fold(`${titleOf(t)} ${t.person}`);
    return words.every((w) => text.includes(w));
  });
}

export interface DayGroup {
  date: DateStr;
  entries: Transaction[];
  spent: Sen;
}

/** Keeps the order it's given (newest first) and starts a new group for each day. */
export function groupByDay(entries: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const t of entries) {
    const last = groups.at(-1);
    if (last?.date === t.date) last.entries.push(t);
    else groups.push({ date: t.date, entries: [t], spent: 0 });
  }
  return groups.map((g) => ({ ...g, spent: sum(expenses(g.entries)) }));
}

/** Transfers and friend repayments live on their own tab, away from spending and income. */
export const isMoneyMove = (t: Transaction): boolean => t.type === 'transfer' || t.type === 'repayment';
