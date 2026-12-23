import type { DateStr, MonthStr } from '../domain/dates';
import { findProblem, tidy, type EntryDraft } from '../domain/entry';
import { newId } from '../domain/ids';
import { confirmedId, entryFor, type DueItem } from '../domain/recurring';
import type { Transaction } from '../domain/types';
import { stamp, type PettyDB } from './db';
import { getSetting, markStarted, setSetting } from './settings';

/** A change to one entry, with what it takes to undo it. `before` is null for a new entry. */
export interface EntryChange {
  before: Transaction | null;
  after: Transaction;
}

function checked(draft: EntryDraft, today: DateStr): EntryDraft {
  const problem = findProblem(draft, today);
  if (problem) throw new Error(`Entry can't be saved: ${problem}`);
  return tidy(draft);
}

/**
 * Saves a new entry. The ID is decided when the form opens, so a double tap on Save finds the
 * entry already there instead of saving it twice.
 */
export function addEntry(
  db: PettyDB,
  draft: EntryDraft,
  today: DateStr,
  options: { id?: string; confirms?: { templateId: string; period: MonthStr } } = {},
): Promise<EntryChange> {
  const fields = checked(draft, today);
  const { confirms } = options;
  const id = confirms ? confirmedId(confirms.templateId, confirms.period) : (options.id ?? newId());
  return db.transaction('rw', db.transactions, db.settings, async () => {
    const existing = await db.transactions.get(id);
    if (existing && !existing.deleted) return { before: null, after: existing };
    const now = stamp(existing?.updatedAt);
    const after: Transaction = {
      ...fields, id, recurringId: confirms?.templateId ?? null, recurringPeriod: confirms?.period ?? null, createdAt: now, updatedAt: now, deleted: 0,
    };
    await db.transactions.put(after);
    await markStarted(db, today);
    if ((await getSetting(db, 'setup')) === 'new') await setSetting(db, 'setup', 'budget');
    // Paying the rent by bank transfer says nothing about how the next coffee is paid.
    if (after.accountId && !confirms) await setSetting(db, 'lastAccount', { ...(await getSetting(db, 'lastAccount')), [after.type]: after.accountId });
    if (after.toAccountId) await setSetting(db, 'lastToAccount', after.toAccountId);
    return { before: null, after };
  });
}

export function editEntry(db: PettyDB, id: string, draft: EntryDraft, today: DateStr): Promise<EntryChange> {
  const fields = checked(draft, today);
  return db.transaction('rw', db.transactions, async () => {
    const before = await db.transactions.get(id);
    if (!before || before.deleted) throw new Error('This entry was deleted.');
    // A recurring link only makes sense on spending.
    const link = fields.type === 'expense' ? {} : { recurringId: null, recurringPeriod: null };
    const after: Transaction = { ...before, ...fields, ...link, updatedAt: stamp(before.updatedAt) };
    await db.transactions.put(after);
    return { before, after };
  });
}

/** Marks the entry as deleted. The row stays, so it can be undone now and synced later. */
export function deleteEntry(db: PettyDB, id: string): Promise<EntryChange | null> {
  return db.transaction('rw', db.transactions, async () => {
    const before = await db.transactions.get(id);
    if (!before || before.deleted) return null;
    const after: Transaction = { ...before, deleted: 1, updatedAt: stamp(before.updatedAt) };
    await db.transactions.put(after);
    return { before, after };
  });
}

/** Puts the entry back exactly as it was. Undoing is itself a change, so it gets a new time. */
export function undoEntry(db: PettyDB, change: EntryChange): Promise<void> {
  return db.transaction('rw', db.transactions, async () => {
    const current = await db.transactions.get(change.after.id);
    if (!current) return;
    const updatedAt = stamp(current.updatedAt);
    await db.transactions.put(change.before ? { ...change.before, updatedAt } : { ...current, deleted: 1, updatedAt });
  });
}

/** One tap on Confirm: logs the recurring cost on its due day. */
export function confirmDue(db: PettyDB, item: DueItem, today: DateStr): Promise<EntryChange> {
  const { id: _id, createdAt: _c, updatedAt: _u, deleted: _d, recurringId: _r, recurringPeriod: _p, ...draft } = entryFor(item, 0);
  return addEntry(db, draft, today, { confirms: { templateId: item.template.id, period: item.period } });
}
