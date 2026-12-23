import { addDays, isDate, type DateStr } from './dates';
import { MAX_AMOUNT } from './money';
import type { Transaction } from './types';

/** The parts of an entry a person fills in. */
export type EntryDraft = Pick<
  Transaction,
  'type' | 'date' | 'amount' | 'categoryId' | 'accountId' | 'toAccountId' | 'person' | 'direction' | 'note' | 'aaPending' | 'oneOff'
>;

export type EntryProblem = 'amount' | 'category' | 'date' | 'accounts';

export const MAX_NOTE = 200;
export const OLDEST_DATE: DateStr = '2000-01-01';

/** Dates typed by hand pass through odd values (year 0002) while typing, so only sensible ones count. */
export const isEntryDate = (value: unknown, today: DateStr): value is DateStr =>
  // One day of slack for entries made in a time zone ahead of this one.
  isDate(value) && value >= OLDEST_DATE && value <= addDays(today, 1);

/** The first thing that stops the entry from being saved, or null when it's fine. */
export function findProblem(d: EntryDraft, today: DateStr): EntryProblem | null {
  if (!Number.isSafeInteger(d.amount) || d.amount <= 0 || d.amount > MAX_AMOUNT) return 'amount';
  if ((d.type === 'expense' || d.type === 'income') && !d.categoryId) return 'category';
  if (d.type === 'transfer' && (!d.accountId || !d.toAccountId || d.accountId === d.toAccountId)) return 'accounts';
  if (!isEntryDate(d.date, today)) return 'date';
  return null;
}

/** Clears what doesn't belong to the type, for example a category left over from before it became a transfer. */
export function tidy(d: EntryDraft): EntryDraft {
  const { type } = d;
  return {
    type,
    date: d.date,
    amount: d.amount,
    categoryId: type === 'expense' || type === 'income' ? d.categoryId : null,
    accountId: d.accountId,
    toAccountId: type === 'transfer' ? d.toAccountId : null,
    person: type === 'repayment' ? d.person.trim().slice(0, 60) : '',
    direction: type === 'repayment' ? (d.direction ?? 'in') : null,
    note: d.note.trim().replace(/\s+/g, ' ').slice(0, MAX_NOTE),
    aaPending: type === 'expense' && d.aaPending,
    oneOff: type === 'expense' && d.oneOff,
  };
}
