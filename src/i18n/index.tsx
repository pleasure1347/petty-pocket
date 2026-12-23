import { createContext, useContext } from 'react';
import { addDays, type DateStr } from '../domain/dates';
import { rm } from '../domain/money';
import type { Account, Category, Transaction } from '../domain/types';
import type { Ledger } from '../domain/ledger';
import { en, type Messages } from './en';
import { zh } from './zh';

export type Lang = 'en' | 'zh';
export type { Messages };
export const messages: Record<Lang, Messages> = { en, zh };

/** The phone's language: any kind of Chinese gives 中文, everything else English. */
export const phoneLang = (): Lang => (navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en');

export const LangContext = createContext<Lang>('en');
export const useLang = (): Lang => useContext(LangContext);
export const useT = (): Messages => messages[useContext(LangContext)];

/** A built-in name follows the language until the user gives it their own. */
export const categoryName = (t: Messages, c: Category | undefined): string => (c && (c.name || t.categories[c.builtin ?? ''])) || t.categories.none!;
export const accountName = (t: Messages, a: Account | undefined): string => (a && (a.name || t.accounts[a.builtin ?? ''])) || t.accounts.none!;

/** "Today", "Yesterday", or the day. */
export const dayWord = (t: Messages, d: DateStr, today: DateStr): string =>
  d === today ? t.date.today : d === addDays(today, -1) ? t.date.yesterday : t.date.day(d, today);
/** "Today, Wed 23 Dec" for list headings. */
export const dayTitle = (t: Messages, d: DateStr, today: DateStr): string => {
  const word = dayWord(t, d, today);
  const day = t.date.day(d, today);
  return word === day ? day : `${word}${t.comma}${day}`;
};

/** What an entry is called in lists: its note, or what it is when there's no note. */
export function entryTitle(t: Messages, ledger: Ledger, e: Transaction): string {
  if (e.type === 'transfer') return t.entries.transfer(accountName(t, ledger.account(e.accountId)), accountName(t, ledger.account(e.toAccountId)));
  if (e.type === 'repayment') return (e.direction === 'out' ? t.entries.iPaid : t.entries.theyPaid)(e.person || t.entries.friend);
  return e.note || categoryName(t, ledger.category(e.categoryId));
}

/** `−RM 6.00` for money out, `+RM 300.00` for money in, no sign for moving between accounts. */
export const entryAmount = (e: Transaction): string =>
  e.type === 'transfer' ? rm(e.amount) : e.type === 'income' || e.direction === 'in' ? `+${rm(e.amount)}` : rm(-e.amount);
