import { addMonths, dayInMonth, eachMonth, monthOf, type DateStr, type MonthStr } from './dates';
import { idFrom } from './ids';
import type { Ledger } from './ledger';
import type { Recurring, Transaction } from './types';

/** One month of a recurring cost that hasn't been logged yet. */
export interface DueItem {
  template: Recurring;
  period: MonthStr;
  due: DateStr;
}

/** How far back an item that was never confirmed keeps asking. */
const LOOK_BACK_MONTHS = 6;

/** The day it's due in `month`, or null when it hadn't started yet. */
export function dueDate(template: Recurring, month: MonthStr): DateStr | null {
  const due = dayInMonth(month, template.day);
  return due >= template.startDate ? due : null;
}

/** The next time it falls due, from `today` on. */
export function nextDue(template: Recurring, today: DateStr): DateStr {
  const from = template.startDate > today ? template.startDate : today;
  const thisMonth = dayInMonth(monthOf(from), template.day);
  return thisMonth >= from ? thisMonth : dayInMonth(addMonths(monthOf(from), 1), template.day);
}

/** The entry that confirms a period. Same ID every time, so confirming twice can't log it twice. */
export const confirmedId = (templateId: string, period: MonthStr): string => idFrom(`${templateId}|${period}`);

/** Matched by month, not by exact day, so moving the due day never asks for the same month again. */
function openItems(ledger: Ledger, months: MonthStr[]): DueItem[] {
  const logged = new Set(ledger.transactions.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.recurringPeriod}`));
  return months
    .flatMap((period) =>
      ledger.recurring.flatMap((template) => {
        const due = dueDate(template, period);
        const open = due !== null && !template.skipped.includes(period) && !logged.has(`${template.id}|${period}`);
        return open ? [{ template, period, due }] : [];
      }),
    )
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

/** Due today or earlier and not logged: these ask to be confirmed. */
export function waiting(ledger: Ledger, today: DateStr): DueItem[] {
  const month = monthOf(today);
  return openItems(ledger, eachMonth(addMonths(month, -LOOK_BACK_MONTHS), month)).filter((item) => item.due <= today);
}

/** Not logged yet in this month, whether the day has passed or not: this money is set aside. */
export const stillDueIn = (ledger: Ledger, month: MonthStr): DueItem[] => openItems(ledger, [month]);

/** The entry that confirming creates. It's dated on the due day, which is when the money leaves. */
export function entryFor(item: DueItem, now: number): Transaction {
  const { template, period, due } = item;
  return {
    id: confirmedId(template.id, period), type: 'expense', date: due, amount: template.amount,
    categoryId: template.categoryId, accountId: template.accountId, toAccountId: null, person: '', direction: null,
    note: template.name, aaPending: false, oneOff: false, recurringId: template.id, recurringPeriod: period,
    createdAt: now, updatedAt: now, deleted: 0,
  };
}
