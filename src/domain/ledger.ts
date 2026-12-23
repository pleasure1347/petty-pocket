import type { Account, Budget, Category, Recurring, Settings, Snapshot, Transaction } from './types';

/** What the screens work with: only rows that aren't deleted, sorted, with quick lookups. */
export interface Ledger {
  /** Newest first. */
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  /** Oldest month first. */
  budgets: Budget[];
  recurring: Recurring[];
  settings: Settings;
  category: (id: string | null) => Category | undefined;
  account: (id: string | null) => Account | undefined;
}

export const defaultSettings: Settings = { startedOn: null, setup: 'new', lastAccount: {}, lastToAccount: null, lastBackupAt: null };

export const newestFirst = (a: Transaction, b: Transaction): number =>
  a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1);

export function buildLedger(rows: Snapshot): Ledger {
  const alive = <T extends { deleted: 0 | 1 }>(list: T[]) => list.filter((row) => !row.deleted);
  const byOrder = <T extends { order: number; id: string }>(a: T, b: T) => a.order - b.order || (a.id < b.id ? -1 : 1);
  const categories = alive(rows.categories).sort(byOrder);
  const accounts = alive(rows.accounts).sort(byOrder);
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const accountById = new Map(accounts.map((a) => [a.id, a]));
  return {
    transactions: alive(rows.transactions).sort(newestFirst),
    categories,
    accounts,
    budgets: alive(rows.budgets).sort((a, b) => (a.month < b.month ? -1 : 1)),
    recurring: alive(rows.recurring).sort((a, b) => a.day - b.day || a.createdAt - b.createdAt),
    settings: { ...defaultSettings, ...Object.fromEntries(rows.settings.map((s) => [s.key, s.value])) },
    category: (id) => (id === null ? undefined : categoryById.get(id)),
    account: (id) => (id === null ? undefined : accountById.get(id)),
  };
}
