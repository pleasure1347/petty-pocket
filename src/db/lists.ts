import type { MonthStr, DateStr } from '../domain/dates';
import { budgetId } from '../domain/defaults';
import { newId } from '../domain/ids';
import { MAX_AMOUNT, type Sen } from '../domain/money';
import type { DueItem } from '../domain/recurring';
import type { Account, Category, Recurring, Row } from '../domain/types';
import { stamp, type PettyDB } from './db';
import { getSetting, markStarted, setSetting } from './settings';

export const MAX_NAME = 30;
export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);

const checkAmount = (amount: Sen) => {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new Error('The amount must be more than zero.');
};

const nextOrder = (rows: { order: number }[]) => Math.max(-1, ...rows.map((r) => r.order)) + 1;

export type CategoryFields = Pick<Category, 'kind' | 'name' | 'icon' | 'color'>;
export type AccountFields = Pick<Account, 'name' | 'icon'>;

export function addCategory(db: PettyDB, fields: CategoryFields): Promise<Category> {
  return db.transaction('rw', db.categories, async () => {
    const name = cleanName(fields.name);
    if (!name) throw new Error('A category needs a name.');
    const order = nextOrder((await db.categories.toArray()).filter((c) => c.kind === fields.kind));
    const row: Category = { ...fields, name, id: newId(), builtin: null, order, hidden: false, updatedAt: stamp(), deleted: 0 };
    await db.categories.add(row);
    return row;
  });
}

export function addAccount(db: PettyDB, fields: AccountFields): Promise<Account> {
  return db.transaction('rw', db.accounts, async () => {
    const name = cleanName(fields.name);
    if (!name) throw new Error('A payment method needs a name.');
    const row: Account = { ...fields, name, id: newId(), builtin: null, order: nextOrder(await db.accounts.toArray()), hidden: false, updatedAt: stamp(), deleted: 0 };
    await db.accounts.add(row);
    return row;
  });
}

async function patch<T extends Row>(table: { get: (id: string) => PromiseLike<T | undefined>; put: (row: T) => PromiseLike<unknown> }, id: string, fields: Partial<T>): Promise<T> {
  const before = await table.get(id);
  if (!before || before.deleted) throw new Error('This item no longer exists.');
  const after = { ...before, ...fields, updatedAt: stamp(before.updatedAt) };
  await table.put(after);
  return before;
}

/** An empty name on a built-in one goes back to its own name in the current language. */
export function editCategory(db: PettyDB, id: string, fields: Partial<Pick<Category, 'name' | 'icon' | 'color'>>): Promise<Category> {
  return db.transaction('rw', db.categories, () => patch<Category>(db.categories, id, fields.name === undefined ? fields : { ...fields, name: cleanName(fields.name) }));
}
export function editAccount(db: PettyDB, id: string, fields: Partial<AccountFields>): Promise<Account> {
  return db.transaction('rw', db.accounts, () => patch<Account>(db.accounts, id, fields.name === undefined ? fields : { ...fields, name: cleanName(fields.name) }));
}

/** Removing only hides: old entries keep their category. The last one of its kind can't be hidden. */
export function hideCategory(db: PettyDB, id: string, hidden: boolean): Promise<Category> {
  return db.transaction('rw', db.categories, async () => {
    const row = await db.categories.get(id);
    const others = (await db.categories.toArray()).filter((c) => c.kind === row?.kind && c.id !== id && !c.hidden && !c.deleted);
    if (hidden && !others.length) throw new Error('Keep at least one category.');
    return patch<Category>(db.categories, id, { hidden });
  });
}
export function hideAccount(db: PettyDB, id: string, hidden: boolean): Promise<Account> {
  return db.transaction('rw', db.accounts, async () => {
    const others = (await db.accounts.toArray()).filter((a) => a.id !== id && !a.hidden && !a.deleted);
    if (hidden && !others.length) throw new Error('Keep at least one payment method.');
    return patch<Account>(db.accounts, id, { hidden });
  });
}

/** Sets the budget from `month` onwards. Earlier months keep the amount they had. */
export function setBudget(db: PettyDB, month: MonthStr, amount: Sen, today: DateStr): Promise<void> {
  checkAmount(amount);
  return db.transaction('rw', db.budgets, db.settings, async () => {
    const id = budgetId(month);
    const before = await db.budgets.get(id);
    await db.budgets.put({ id, month, amount, updatedAt: stamp(before?.updatedAt), deleted: 0 });
    await markStarted(db, today);
    if ((await getSetting(db, 'setup')) === 'new') await setSetting(db, 'setup', 'tour');
  });
}

export type RecurringFields = Pick<Recurring, 'name' | 'amount' | 'categoryId' | 'accountId' | 'day'>;

function checkRecurring(fields: RecurringFields): RecurringFields {
  checkAmount(fields.amount);
  const name = fields.name.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!name) throw new Error('A recurring cost needs a name.');
  if (!Number.isInteger(fields.day) || fields.day < 1 || fields.day > 31) throw new Error('The day must be 1 to 31.');
  return { ...fields, name };
}

/** A new one is first due on its next due day, today included. */
export async function addRecurring(db: PettyDB, fields: RecurringFields, today: DateStr): Promise<Recurring> {
  const now = stamp();
  const row: Recurring = { ...checkRecurring(fields), id: newId(), startDate: today, skipped: [], createdAt: now, updatedAt: now, deleted: 0 };
  await db.transaction('rw', db.recurring, db.settings, async () => {
    await db.recurring.add(row);
    await markStarted(db, today);
  });
  return row;
}
export function editRecurring(db: PettyDB, id: string, fields: RecurringFields): Promise<Recurring> {
  const clean = checkRecurring(fields);
  return db.transaction('rw', db.recurring, () => patch<Recurring>(db.recurring, id, clean));
}
/** Entries it already created stay. Returns the row as it was, for undo. */
export function removeRecurring(db: PettyDB, id: string): Promise<Recurring> {
  return db.transaction('rw', db.recurring, () => patch<Recurring>(db.recurring, id, { deleted: 1 }));
}
export function restoreRecurring(db: PettyDB, before: Recurring): Promise<void> {
  return db.transaction('rw', db.recurring, async () => {
    const current = await db.recurring.get(before.id);
    await db.recurring.put({ ...before, updatedAt: stamp(current?.updatedAt) });
  });
}
/** Leaves this month out. Returns the row as it was, for undo. */
export function skipDue(db: PettyDB, item: DueItem): Promise<Recurring> {
  return db.transaction('rw', db.recurring, async () => {
    const row = await db.recurring.get(item.template.id);
    return patch<Recurring>(db.recurring, item.template.id, { skipped: [...new Set([...(row?.skipped ?? []), item.period])].sort() });
  });
}
