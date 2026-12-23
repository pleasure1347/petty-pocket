import { Dexie, type EntityTable } from 'dexie';
import { defaultAccounts, defaultCategories } from '../domain/defaults';
import type { Account, Budget, Category, Recurring, SettingRow, Snapshot, Transaction } from '../domain/types';

/** Real data and the demo live in two separate databases, so neither can touch the other. */
export const REAL_DB = 'petty-pocket';
export const DEMO_DB = 'petty-pocket-demo';

export class PettyDB extends Dexie {
  declare transactions: EntityTable<Transaction, 'id'>;
  declare categories: EntityTable<Category, 'id'>;
  declare accounts: EntityTable<Account, 'id'>;
  declare budgets: EntityTable<Budget, 'id'>;
  declare recurring: EntityTable<Recurring, 'id'>;
  declare settings: EntityTable<SettingRow, 'key'>;

  constructor(name: string = REAL_DB) {
    super(name);
    // `updatedAt` is indexed so syncing can later ask for "everything changed since".
    this.version(1).stores({
      transactions: 'id, date, updatedAt',
      categories: 'id, updatedAt',
      accounts: 'id, updatedAt',
      budgets: 'id, updatedAt',
      recurring: 'id, updatedAt',
      settings: 'key, updatedAt',
    });
    this.on('populate', (tx) => {
      void tx.table('categories').bulkAdd(defaultCategories());
      void tx.table('accounts').bulkAdd(defaultAccounts());
    });
  }
}

/** The time of a change. Always later than the row's last one, even if the device clock was turned back. */
export const stamp = (previous = 0): number => Math.max(Date.now(), previous + 1);

/** Every table read at one moment, so a screen never mixes old and new rows. */
export function readAll(db: PettyDB): Promise<Snapshot> {
  return db.transaction('r', db.tables, async () => {
    const [transactions, categories, accounts, budgets, recurring, settings] = await Promise.all([
      db.transactions.toArray(), db.categories.toArray(), db.accounts.toArray(), db.budgets.toArray(), db.recurring.toArray(), db.settings.toArray(),
    ]);
    return { transactions, categories, accounts, budgets, recurring, settings };
  });
}
