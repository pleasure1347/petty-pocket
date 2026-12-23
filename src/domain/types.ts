import type { DateStr, MonthStr } from './dates';
import type { Sen } from './money';

/**
 * Every stored row is ready for syncing: a UUID, when it last changed, and a delete mark.
 * Rows are marked as deleted, never removed, so a delete can be undone and can reach other devices.
 */
export interface Row {
  id: string;
  updatedAt: number;
  deleted: 0 | 1;
}

export type EntryType = 'expense' | 'income' | 'transfer' | 'repayment';
export const ENTRY_TYPES: readonly EntryType[] = ['expense', 'income', 'transfer', 'repayment'];

export interface Transaction extends Row {
  type: EntryType;
  date: DateStr;
  amount: Sen;
  /** Expense and income only. */
  categoryId: string | null;
  /** The payment method; for a transfer, where the money left. */
  accountId: string | null;
  /** Transfers only: where the money arrived. */
  toAccountId: string | null;
  /** Repayments only: the friend, and which way the money went. */
  person: string;
  direction: 'in' | 'out' | null;
  note: string;
  /** The full bill is logged, my own share is still to be filled in. */
  aaPending: boolean;
  /** Counts as spent, but stays out of everyday averages (a flight, a laptop). */
  oneOff: boolean;
  /** Set when this entry confirms a recurring cost, with the month it was for. */
  recurringId: string | null;
  recurringPeriod: MonthStr | null;
  createdAt: number;
}

export type CategoryKind = 'expense' | 'income';

export interface Category extends Row {
  kind: CategoryKind;
  /** Which built-in category this is; null for ones the user made. */
  builtin: string | null;
  /** The user's own name for it. Empty: show the built-in name in the current language. */
  name: string;
  icon: string;
  color: string;
  order: number;
  hidden: boolean;
}

/** A payment method. */
export interface Account extends Row {
  builtin: string | null;
  name: string;
  icon: string;
  order: number;
  hidden: boolean;
}

/** The monthly budget from `month` onwards, until a later row changes it. */
export interface Budget extends Row {
  month: MonthStr;
  amount: Sen;
}

/** A cost that comes back every month. */
export interface Recurring extends Row {
  name: string;
  amount: Sen;
  categoryId: string;
  accountId: string | null;
  /** 1 to 31; short months use their last day. */
  day: number;
  /** Nothing is due before this day. */
  startDate: DateStr;
  /** Months the user chose not to log. */
  skipped: MonthStr[];
  createdAt: number;
}

export interface Settings {
  /** The day of the first entry or budget. Savings count from the first full month after it. */
  startedOn: DateStr | null;
  /** Where the first-open steps are. */
  setup: 'new' | 'budget' | 'tour' | 'done';
  /** The payment method last used for each type of entry, offered next time. */
  lastAccount: Partial<Record<EntryType, string>>;
  lastToAccount: string | null;
  lastBackupAt: number | null;
}

export interface SettingRow {
  key: keyof Settings;
  value: Settings[keyof Settings];
  updatedAt: number;
}

/** Everything in the database, as stored. */
export interface Snapshot {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  recurring: Recurring[];
  settings: SettingRow[];
}
