import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseBackup } from '../domain/backup';
import { monthSummary, savedMonths } from '../domain/budget';
import { accountId, categoryId } from '../domain/defaults';
import { demoData } from '../domain/demoData';
import type { EntryDraft } from '../domain/entry';
import { isId } from '../domain/ids';
import { buildLedger } from '../domain/ledger';
import { waiting } from '../domain/recurring';
import { clearAll, fill, makeBackup, restoreBackup } from './backup';
import { PettyDB, readAll } from './db';
import { addEntry, confirmDue, deleteEntry, editEntry, undoEntry } from './entries';
import { addAccount, addCategory, addRecurring, editCategory, hideAccount, hideCategory, removeRecurring, restoreRecurring, setBudget, skipDue } from './lists';
import { getSetting, setSetting } from './settings';

const TODAY = '2026-12-23';
let count = 0;
const open = () => new PettyDB(`test-${++count}`);
const ledger = async (db: PettyDB) => buildLedger(await readAll(db));
const draft = (x: Partial<EntryDraft> = {}): EntryDraft => ({
  type: 'expense', date: TODAY, amount: 600, categoryId: categoryId('coffee'), accountId: accountId('tng'), toAccountId: null, person: '', direction: null,
  note: 'Mixue', aaPending: false, oneOff: false, ...x,
});
afterEach(() => void vi.useRealTimers());

describe('a new database', () => {
  it('starts with the 14 categories, 5 kinds of income and 4 payment methods, with the same IDs everywhere', async () => {
    const [a, b] = [await readAll(open()), await readAll(open())];
    expect(a.categories.filter((c) => c.kind === 'expense')).toHaveLength(14);
    expect(a.categories.filter((c) => c.kind === 'income')).toHaveLength(5);
    expect(a.accounts).toHaveLength(4);
    expect(a.categories.every((c) => isId(c.id))).toBe(true);
    expect(a.categories.map((c) => c.id)).toEqual(b.categories.map((c) => c.id));
  });
});

describe('adding', () => {
  it('saves a complete row with an ID, a time and no delete mark', async () => {
    const db = open();
    const { after, before } = await addEntry(db, draft({ note: '  Mixue  ' }), TODAY);
    expect(before).toBeNull();
    expect(isId(after.id)).toBe(true);
    expect(await db.transactions.toArray()).toEqual([after]);
    expect(after).toMatchObject({ amount: 600, note: 'Mixue', deleted: 0, recurringId: null });
    expect(after.updatedAt).toBeGreaterThan(0);
  });
  it('saves once when Save is tapped twice', async () => {
    const db = open();
    const id = '11111111-1111-4111-8111-111111111111';
    await Promise.all([addEntry(db, draft(), TODAY, { id }), addEntry(db, draft(), TODAY, { id })]);
    expect(await db.transactions.count()).toBe(1);
  });
  it('remembers the payment method for each type', async () => {
    const db = open();
    await addEntry(db, draft({ accountId: accountId('cash') }), TODAY);
    await addEntry(db, draft({ type: 'income', categoryId: categoryId('salary'), accountId: accountId('bank') }), TODAY);
    expect(await getSetting(db, 'lastAccount')).toEqual({ expense: accountId('cash'), income: accountId('bank') });
  });
  it('does not take over the payment method of a confirmed recurring cost', async () => {
    const db = open();
    await addEntry(db, draft({ accountId: accountId('tng') }), TODAY);
    const rent = await addRecurring(db, { name: 'Rent', amount: 45000, categoryId: categoryId('accommodation'), accountId: accountId('bank'), day: 23 }, TODAY);
    await confirmDue(db, { template: rent, period: '2026-12', due: TODAY }, TODAY);
    expect(await getSetting(db, 'lastAccount')).toEqual({ expense: accountId('tng') });
  });
  it('starts the savings clock once, on the first entry', async () => {
    const db = open();
    await addEntry(db, draft(), TODAY);
    await addEntry(db, draft(), '2026-12-29');
    expect(await getSetting(db, 'startedOn')).toBe(TODAY);
    expect(await getSetting(db, 'setup')).toBe('budget');
  });
  it('turns down an entry without an amount or category and saves nothing', async () => {
    const db = open();
    expect(() => addEntry(db, draft({ amount: 0 }), TODAY)).toThrow(/amount/);
    expect(() => addEntry(db, draft({ categoryId: null }), TODAY)).toThrow(/category/);
    expect(await db.transactions.count()).toBe(0);
  });
});

describe('editing', () => {
  it('changes only what was edited and moves the time forward', async () => {
    const db = open();
    const { after: first } = await addEntry(db, draft(), TODAY);
    const { before, after } = await editEntry(db, first.id, draft({ amount: 850, note: 'Mixue x2', date: '2026-12-22' }), TODAY);
    expect(before).toEqual(first);
    expect(after).toEqual({ ...first, amount: 850, note: 'Mixue x2', date: '2026-12-22', updatedAt: after.updatedAt });
    expect(after.updatedAt).toBeGreaterThan(first.updatedAt);
    expect(await db.transactions.get(first.id)).toEqual(after);
  });
  it('still moves the time forward when the clock was turned back', async () => {
    const db = open();
    const { after: first } = await addEntry(db, draft(), TODAY);
    vi.useFakeTimers({ now: first.updatedAt - 3_600_000, toFake: ['Date'] });
    const { after } = await editEntry(db, first.id, draft({ amount: 700 }), TODAY);
    expect(after.updatedAt).toBe(first.updatedAt + 1);
  });
  it('can be undone', async () => {
    const db = open();
    const { after: first } = await addEntry(db, draft(), TODAY);
    const change = await editEntry(db, first.id, draft({ amount: 99900, categoryId: categoryId('travel') }), TODAY);
    await undoEntry(db, change);
    const now = await db.transactions.get(first.id);
    expect(now).toEqual({ ...first, updatedAt: now!.updatedAt });
    expect(now!.updatedAt).toBeGreaterThan(change.after.updatedAt);
  });
  it('fails on a deleted entry instead of bringing it back', async () => {
    const db = open();
    const { after } = await addEntry(db, draft(), TODAY);
    await deleteEntry(db, after.id);
    await expect(editEntry(db, after.id, draft(), TODAY)).rejects.toThrow(/deleted/);
  });
  it('leaves the entry alone when the new version is not valid', async () => {
    const db = open();
    const { after } = await addEntry(db, draft(), TODAY);
    expect(() => editEntry(db, after.id, draft({ amount: -1 }), TODAY)).toThrow();
    expect(await db.transactions.get(after.id)).toEqual(after);
  });
});

describe('deleting', () => {
  it('hides the entry but keeps the row, so the delete can be synced', async () => {
    const db = open();
    const { after } = await addEntry(db, draft(), TODAY);
    const change = await deleteEntry(db, after.id);
    expect((await ledger(db)).transactions).toEqual([]);
    expect(await db.transactions.get(after.id)).toMatchObject({ deleted: 1, amount: 600 });
    expect(change!.after.updatedAt).toBeGreaterThan(after.updatedAt);
  });
  it('does nothing the second time', async () => {
    const db = open();
    const { after } = await addEntry(db, draft(), TODAY);
    await deleteEntry(db, after.id);
    expect(await deleteEntry(db, after.id)).toBeNull();
    expect(await deleteEntry(db, 'nope')).toBeNull();
  });
  it('undo puts back the same entry, with the same place in the list', async () => {
    const db = open();
    const a = await addEntry(db, draft({ note: 'A' }), TODAY);
    const b = await addEntry(db, draft({ note: 'B' }), TODAY);
    const c = await addEntry(db, draft({ note: 'C' }), TODAY);
    const order = (await ledger(db)).transactions.map((t) => t.id);
    expect(order).toEqual([c.after.id, b.after.id, a.after.id]);
    const gone = await deleteEntry(db, b.after.id);
    await undoEntry(db, gone!);
    expect((await ledger(db)).transactions.map((t) => t.id)).toEqual(order);
    expect(await db.transactions.get(b.after.id)).toEqual({ ...b.after, updatedAt: expect.any(Number) });
  });
  it('several deletes can be undone in any order', async () => {
    const db = open();
    const rows = await Promise.all(['A', 'B', 'C'].map((note) => addEntry(db, draft({ note }), TODAY)));
    const gone = [];
    for (const r of rows) gone.push((await deleteEntry(db, r.after.id))!);
    await undoEntry(db, gone[1]!);
    expect((await ledger(db)).transactions.map((t) => t.note)).toEqual(['B']);
    await undoEntry(db, gone[0]!);
    await undoEntry(db, gone[2]!);
    expect((await ledger(db)).transactions).toHaveLength(3);
  });
  it('undoing a new entry removes it', async () => {
    const db = open();
    await undoEntry(db, await addEntry(db, draft(), TODAY));
    expect((await ledger(db)).transactions).toEqual([]);
  });
});

describe('recurring costs', () => {
  const rent = { name: 'Rent', amount: 45000, categoryId: categoryId('accommodation'), accountId: accountId('bank'), day: 23 };
  it('confirming logs it once, even when tapped twice, and undo asks again', async () => {
    const db = open();
    await addRecurring(db, rent, TODAY);
    const [item] = waiting(await ledger(db), TODAY);
    const [change] = await Promise.all([confirmDue(db, item!, TODAY), confirmDue(db, item!, TODAY)]);
    let now = await ledger(db);
    expect(now.transactions).toHaveLength(1);
    expect(now.transactions[0]).toMatchObject({ note: 'Rent', amount: 45000, date: TODAY, recurringPeriod: '2026-12' });
    expect(waiting(now, TODAY)).toEqual([]);
    await undoEntry(db, change);
    now = await ledger(db);
    expect(now.transactions).toEqual([]);
    expect(waiting(now, TODAY)).toHaveLength(1);
    await confirmDue(db, item!, TODAY);
    expect((await ledger(db)).transactions).toHaveLength(1);
  });
  it('can be confirmed with a different amount', async () => {
    const db = open();
    const { id } = await addRecurring(db, rent, TODAY);
    await addEntry(db, draft({ amount: 47000, categoryId: rent.categoryId, note: 'Rent' }), TODAY, { confirms: { templateId: id, period: '2026-12' } });
    const now = await ledger(db);
    expect(waiting(now, TODAY)).toEqual([]);
    expect(now.transactions[0]!.amount).toBe(47000);
    expect(now.recurring[0]!.amount).toBe(45000);
  });
  it('can be skipped for one month and removed, both with undo', async () => {
    const db = open();
    await addRecurring(db, rent, TODAY);
    const [item] = waiting(await ledger(db), TODAY);
    const before = await skipDue(db, item!);
    expect(waiting(await ledger(db), TODAY)).toEqual([]);
    expect(waiting(await ledger(db), '2027-01-23').map((i) => i.period)).toEqual(['2027-01']);
    await restoreRecurring(db, before);
    expect(waiting(await ledger(db), TODAY)).toHaveLength(1);
    const row = await removeRecurring(db, item!.template.id);
    expect((await ledger(db)).recurring).toEqual([]);
    await restoreRecurring(db, row);
    expect((await ledger(db)).recurring).toHaveLength(1);
  });
});

describe('categories and payment methods', () => {
  it('adds, renames and hides; old entries keep a hidden category', async () => {
    const db = open();
    const pets = await addCategory(db, { kind: 'expense', name: ' Cat  food ', icon: 'paw', color: 'teal' });
    expect(pets).toMatchObject({ name: 'Cat food', order: 14, builtin: null });
    const { after } = await addEntry(db, draft({ categoryId: pets.id }), TODAY);
    await editCategory(db, pets.id, { name: 'Pets' });
    await hideCategory(db, pets.id, true);
    const now = await ledger(db);
    expect(now.category(pets.id)).toMatchObject({ name: 'Pets', hidden: true });
    expect(now.transactions[0]).toEqual(after);
  });
  it('keeps at least one visible of each kind', async () => {
    const db = open();
    const income = (await readAll(db)).categories.filter((c) => c.kind === 'income');
    for (const c of income.slice(1)) await hideCategory(db, c.id, true);
    await expect(hideCategory(db, income[0]!.id, true)).rejects.toThrow(/at least one/);
    for (const key of ['tng', 'bank', 'cash']) await hideAccount(db, accountId(key), true);
    await expect(hideAccount(db, accountId('card'), true)).rejects.toThrow(/at least one/);
    await addAccount(db, { name: 'GrabPay', icon: 'wallet' });
    await hideAccount(db, accountId('card'), true);
    expect((await ledger(db)).accounts.filter((a) => !a.hidden).map((a) => a.name)).toEqual(['GrabPay']);
  });
});

describe('budget and settings', () => {
  it('a new budget applies from this month and leaves earlier months alone', async () => {
    const db = open();
    await setBudget(db, '2026-11', 120000, '2026-11-01');
    await setBudget(db, '2026-12', 150000, TODAY);
    await setBudget(db, '2026-12', 160000, TODAY);
    const now = await ledger(db);
    expect(now.budgets.map((b) => [b.month, b.amount])).toEqual([['2026-11', 120000], ['2026-12', 160000]]);
    expect(monthSummary(now, '2026-11', TODAY).budget).toBe(120000);
    expect(() => setBudget(db, '2026-12', 0, TODAY)).toThrow();
  });
});

describe('backup', () => {
  const seeded = async () => {
    const db = open();
    await fill(db, demoData(TODAY, 'en'));
    return db;
  };
  it('saves and restores everything, on another device too', async () => {
    const db = await seeded();
    const file = JSON.stringify(await makeBackup(db));
    const read = parseBackup(file);
    if (!read.ok) throw new Error(read.reason);
    const other = open();
    await restoreBackup(other, read.data);
    const strip = (rows: { updatedAt: number }[]) => rows.map((r) => ({ ...r, updatedAt: 0 }));
    const [a, b] = [await readAll(db), await readAll(other)];
    for (const table of ['transactions', 'categories', 'accounts', 'budgets', 'recurring'] as const) expect(strip(b[table])).toEqual(strip(a[table]));
    expect(savedMonths(buildLedger(b), TODAY)).toEqual(savedMonths(buildLedger(a), TODAY));
  });
  it('replaces what is there, and can be undone', async () => {
    const db = await seeded();
    const read = parseBackup(JSON.stringify(await makeBackup(db)));
    if (!read.ok) throw new Error(read.reason);
    const added = await addEntry(db, draft({ note: 'After the backup' }), TODAY);
    const kopi = (await ledger(db)).transactions.find((t) => t.note === 'Kopi')!;
    await deleteEntry(db, kopi.id);
    const before = await restoreBackup(db, read.data);
    let now = await ledger(db);
    expect(now.transactions.some((t) => t.id === added.after.id)).toBe(false);
    expect(now.transactions.some((t) => t.id === kopi.id)).toBe(true);
    // Not simply gone: marked as deleted, with a newer time, so other devices will follow.
    expect(await db.transactions.get(added.after.id)).toMatchObject({ deleted: 1 });
    await restoreBackup(db, before);
    now = await ledger(db);
    expect(now.transactions.some((t) => t.id === added.after.id)).toBe(true);
    expect(now.transactions.some((t) => t.id === kopi.id)).toBe(false);
  });
  it('turns down files that are not a backup, are newer, or are damaged', async () => {
    const good = JSON.parse(JSON.stringify(await makeBackup(await seeded())));
    const broken = (change: (f: typeof good) => void) => {
      const f = structuredClone(good);
      change(f);
      return parseBackup(JSON.stringify(f));
    };
    expect(parseBackup('hello')).toEqual({ ok: false, reason: 'other' });
    expect(parseBackup('null')).toEqual({ ok: false, reason: 'other' });
    expect(parseBackup('{"app":"meowmentum"}')).toEqual({ ok: false, reason: 'other' });
    expect(broken((f) => (f.version = 99))).toEqual({ ok: false, reason: 'newer' });
    expect(broken((f) => delete f.data.accounts)).toEqual({ ok: false, reason: 'damaged' });
    expect(broken((f) => (f.data.transactions[3].amount = '600'))).toEqual({ ok: false, reason: 'damaged' });
    expect(broken((f) => (f.data.transactions[3].date = '2026-02-31'))).toEqual({ ok: false, reason: 'damaged' });
    expect(broken((f) => (f.data.transactions[1].id = f.data.transactions[0].id))).toEqual({ ok: false, reason: 'damaged' });
    const extra = broken((f) => (f.data.transactions[0].surprise = '<script>'));
    expect(extra.ok && 'surprise' in extra.data.transactions[0]!).toBe(false);
  });
});

describe('clearing and the demo', () => {
  it('clears everything back to a new app', async () => {
    const db = open();
    await fill(db, demoData(TODAY, 'zh'));
    await clearAll(db);
    const now = await ledger(db);
    expect([now.transactions.length, now.budgets.length, now.recurring.length, now.categories.length, now.settings.setup]).toEqual([0, 0, 0, 19, 'new']);
  });
  it('never touches the other database', async () => {
    const real = open();
    const demo = open();
    const { after } = await addEntry(real, draft(), TODAY);
    await fill(demo, demoData(TODAY, 'en'));
    await deleteEntry(demo, (await ledger(demo)).transactions[0]!.id);
    await clearAll(demo);
    expect((await readAll(real)).transactions).toEqual([after]);
  });
  it('keeps settings apart by key', async () => {
    const db = open();
    await setSetting(db, 'setup', 'done');
    await setSetting(db, 'lastBackupAt', 5);
    expect([await getSetting(db, 'setup'), await getSetting(db, 'lastBackupAt'), await getSetting(db, 'startedOn')]).toEqual(['done', 5, null]);
  });
});
