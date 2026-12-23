import { expenses, inMonth, sum } from './budget';
import { dayInMonth, diffDays, lastDay, type DateStr, type MonthStr } from './dates';
import type { Ledger } from './ledger';
import type { Sen } from './money';
import type { Transaction } from './types';

export interface CategoryShare {
  categoryId: string;
  amount: Sen;
  count: number;
  /** 0 to 1. */
  share: number;
}

/** Spending per category, largest first. */
export function byCategory(entries: Transaction[]): CategoryShare[] {
  const spending = expenses(entries);
  const total = sum(spending);
  const groups = new Map<string, { amount: Sen; count: number }>();
  for (const t of spending) {
    const g = groups.get(t.categoryId ?? '') ?? { amount: 0, count: 0 };
    groups.set(t.categoryId ?? '', { amount: g.amount + t.amount, count: g.count + 1 });
  }
  return [...groups]
    .map(([categoryId, g]) => ({ categoryId, ...g, share: total ? g.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount || (a.categoryId < b.categoryId ? -1 : 1));
}

/** Everyday spending leaves out recurring costs and entries marked one-off. */
export const everyday = (entries: Transaction[]): Transaction[] => expenses(entries).filter((t) => !t.recurringId && !t.oneOff);

/** Everyday spending per day, over the days of the month that have passed since the user started. */
export function everydayAverage(ledger: Ledger, month: MonthStr, today: DateStr): Sen | null {
  const spending = everyday(inMonth(ledger.transactions, month));
  if (!spending.length) return null;
  // Only everyday entries count here too: the "earlier this month" total from the first day is dated the 1st,
  // and would otherwise add days in which nothing was logged.
  const firstEntry = everyday(ledger.transactions).at(-1)!.date;
  const start = ledger.settings.startedOn && ledger.settings.startedOn < firstEntry ? ledger.settings.startedOn : firstEntry;
  const from = start > dayInMonth(month, 1) ? start : dayInMonth(month, 1);
  const to = today < lastDay(month) ? today : lastDay(month);
  return Math.round(sum(spending) / (diffDays(to, from) + 1));
}
