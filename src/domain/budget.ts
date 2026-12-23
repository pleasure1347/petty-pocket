import { addMonths, dayOf, daysIn, eachMonth, firstFullMonth, monthOf, type DateStr, type MonthStr } from './dates';
import type { Ledger } from './ledger';
import type { Sen } from './money';
import { stillDueIn, type DueItem } from './recurring';
import type { Budget, Transaction } from './types';

export const sum = (entries: Transaction[]): Sen => entries.reduce((total, t) => total + t.amount, 0);
export const inMonth = (entries: Transaction[], month: MonthStr): Transaction[] => entries.filter((t) => monthOf(t.date) === month);
/** Transfers and repayments are neither, so they never touch the budget. */
export const expenses = (entries: Transaction[]): Transaction[] => entries.filter((t) => t.type === 'expense');
export const incomes = (entries: Transaction[]): Transaction[] => entries.filter((t) => t.type === 'income');

/** The amount set in the latest row up to that month, or null before the first one. */
export function budgetFor(budgets: Budget[], month: MonthStr): Sen | null {
  return budgets.filter((b) => b.month <= month).at(-1)?.amount ?? null;
}

export interface MonthSummary {
  month: MonthStr;
  finished: boolean;
  budget: Sen | null;
  spent: Sen;
  income: Sen;
  /** Income minus spending. */
  net: Sen;
  /** Budget minus spending; below zero when over budget. */
  left: Sen | null;
  /** Recurring costs of this month that aren't logged yet, and their total. */
  stillDue: DueItem[];
  setAside: Sen;
  /** What's left once those are paid. */
  free: Sen | null;
  /** Counting today. */
  daysLeft: number;
  /** What can be spent a day until the month ends. */
  perDay: Sen | null;
}

/** Rounded down so it never promises too much: whole ringgit, or 10 sen steps when it's under RM 10. */
const roundDown = (sen: Sen): Sen => (sen <= 0 ? 0 : sen >= 1000 ? Math.floor(sen / 100) * 100 : Math.floor(sen / 10) * 10);

export function monthSummary(ledger: Ledger, month: MonthStr, today: DateStr): MonthSummary {
  const entries = inMonth(ledger.transactions, month);
  const spent = sum(expenses(entries));
  const income = sum(incomes(entries));
  const finished = month < monthOf(today);
  const budget = budgetFor(ledger.budgets, month);
  const left = budget === null ? null : budget - spent;
  const stillDue = finished ? [] : stillDueIn(ledger, month);
  const setAside = stillDue.reduce((total, item) => total + item.template.amount, 0);
  const free = left === null ? null : left - setAside;
  const daysLeft = finished ? 0 : month === monthOf(today) ? daysIn(month) - dayOf(today) + 1 : daysIn(month);
  return {
    month, finished, budget, spent, income, net: income - spent, left, stillDue, setAside, free, daysLeft,
    perDay: free === null || finished ? null : roundDown(free / daysLeft),
  };
}

export interface SavedMonth {
  month: MonthStr;
  budget: Sen;
  spent: Sen;
  saved: Sen;
  /** All savings up to and including this month. */
  total: Sen;
  /** Nothing was logged that month, so calling its whole budget "saved" would be wrong. */
  empty: boolean;
}

/** The first month that counts towards savings, or null before anything is logged. */
export const savingsStart = (ledger: Ledger): MonthStr | null =>
  ledger.settings.startedOn ? firstFullMonth(ledger.settings.startedOn) : null;

/** Each finished month adds what was left of its budget, or takes off what went over. Oldest first. */
export function savedMonths(ledger: Ledger, today: DateStr): SavedMonth[] {
  const start = savingsStart(ledger);
  if (!start) return [];
  let total = 0;
  return eachMonth(start, addMonths(monthOf(today), -1)).flatMap((month) => {
    const budget = budgetFor(ledger.budgets, month);
    if (budget === null) return [];
    const spending = expenses(inMonth(ledger.transactions, month));
    const spent = sum(spending);
    const empty = spending.length === 0;
    const saved = empty ? 0 : budget - spent;
    total += saved;
    return [{ month, budget, spent, saved, total, empty }];
  });
}
