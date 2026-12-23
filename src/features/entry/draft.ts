import { amountValue, emptyAmount, existingAmount, type AmountInput } from '../../domain/amountInput';
import { inMonth, incomes, monthSummary, sum } from '../../domain/budget';
import { monthOf, type DateStr } from '../../domain/dates';
import type { EntryDraft } from '../../domain/entry';
import type { Ledger } from '../../domain/ledger';
import { rm, shortRm } from '../../domain/money';
import { entryFor, type DueItem } from '../../domain/recurring';
import type { EntryType, Transaction } from '../../domain/types';
import type { Messages } from '../../i18n';

export type EntryMode = { kind: 'new' } | { kind: 'edit'; entry: Transaction } | { kind: 'due'; item: DueItem };
export interface FormState {
  draft: EntryDraft;
  amount: AmountInput;
}

/** The payment method used last for this type, if it's still offered. */
export function usualAccount(ledger: Ledger, type: EntryType): string | null {
  const visible = ledger.accounts.filter((a) => !a.hidden);
  const { lastAccount } = ledger.settings;
  const wanted = [lastAccount[type], type === 'income' || type === 'transfer' ? visible.find((a) => a.builtin === 'bank')?.id : lastAccount.expense];
  return wanted.find((id) => visible.some((a) => a.id === id)) ?? visible[0]?.id ?? null;
}
/** Where the last transfer went, or the first other account. */
export function usualTarget(ledger: Ledger, from: string | null): string | null {
  const others = ledger.accounts.filter((a) => !a.hidden && a.id !== from);
  return (others.find((a) => a.id === ledger.settings.lastToAccount) ?? others[0])?.id ?? null;
}

export function startForm(mode: EntryMode, ledger: Ledger, today: DateStr): FormState {
  if (mode.kind === 'new') {
    return {
      amount: emptyAmount,
      draft: {
        type: 'expense', date: today, amount: 0, categoryId: null, accountId: usualAccount(ledger, 'expense'), toAccountId: null, person: '', direction: null, note: '', aaPending: false, oneOff: false,
      },
    };
  }
  const e = mode.kind === 'edit' ? mode.entry : entryFor(mode.item, 0);
  return {
    amount: existingAmount(e.amount),
    draft: {
      type: e.type, date: e.date, amount: e.amount, categoryId: e.categoryId, accountId: e.accountId, toAccountId: e.toAccountId, person: e.person, direction: e.direction, note: e.note, aaPending: e.aaPending, oneOff: e.oneOff,
    },
  };
}

/** Two short lines next to the amount: what the month looks like once this is saved. */
export function outlook(t: Messages, ledger: Ledger, { draft, amount }: FormState, before: Transaction | null, today: DateStr): { lines: string[]; over: boolean } {
  const calm = (...lines: string[]) => ({ lines, over: false });
  if (draft.type === 'transfer' || draft.type === 'repayment') return calm(...t.add_.noBudget);
  if (draft.aaPending) return calm(...(before?.aaPending ? t.add_.aaEdit(shortRm(before.amount)) : t.add_.aaHint));

  const month = monthOf(draft.date);
  const summary = monthSummary(ledger, month, today);
  // When editing, the old version is already in the totals, so it comes out first.
  const old = before && before.type === draft.type && monthOf(before.date) === month ? before.amount : 0;
  const change = amountValue(amount) - old;
  if (draft.type === 'income') return calm(t.add_.income_(shortRm(sum(incomes(inMonth(ledger.transactions, month))) + change)), t.add_.after);
  if (summary.left === null) return calm(t.add_.spent(shortRm(summary.spent + change)), t.add_.after);
  const left = summary.left - change;
  if (left < 0) return { lines: [t.add_.over(shortRm(-left)), t.add_.after], over: true };
  return calm(month === monthOf(today) ? t.add_.left(shortRm(left)) : t.add_.leftIn(shortRm(left), t.date.monthName(month)), t.add_.after);
}

export const amountLabel = (form: FormState): string => rm(amountValue(form.amount));

/** A new entry that was left to go and edit categories. It's picked up when the form opens next. */
let parked: FormState | null = null;
export const park = (form: FormState): void => void (parked = form);
export function unpark(): FormState | null {
  const form = parked;
  parked = null;
  return form;
}
