import { describe, expect, it } from 'vitest';
import { budgetFor, inMonth, monthSummary, savedMonths, expenses } from './budget';
import { accountId, categoryId, defaultAccounts, defaultCategories } from './defaults';
import { demoData } from './demoData';
import { findProblem, isEntryDate, tidy, type EntryDraft } from './entry';
import { applyFilter, groupByDay, isFiltered, noFilter } from './filter';
import { buildLedger } from './ledger';
import { confirmedId, entryFor, nextDue, stillDueIn, waiting } from './recurring';
import { byCategory, everydayAverage } from './stats';
import type { Recurring, Snapshot, Transaction } from './types';

let n = 0;
const tx = (date: string, amount: number, x: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`, type: 'expense', date, amount, categoryId: categoryId('food'), accountId: null, toAccountId: null, person: '', direction: null,
  note: '', aaPending: false, oneOff: false, recurringId: null, recurringPeriod: null, createdAt: n, updatedAt: n, deleted: 0, ...x,
});
const bill = (x: Partial<Recurring> = {}): Recurring => ({
  id: 'rent', name: 'Rent', amount: 45000, categoryId: categoryId('accommodation'), accountId: null, day: 1, startDate: '2026-01-01', skipped: [], createdAt: 1, updatedAt: 1, deleted: 0, ...x,
});
const budget = (month: string, amount: number) => ({ id: month, month, amount, updatedAt: 1, deleted: 0 as const });
const ledger = (x: Partial<Snapshot> = {}, startedOn: string | null = null) =>
  buildLedger({ transactions: [], categories: defaultCategories(), accounts: defaultAccounts(), budgets: [], recurring: [], settings: [{ key: 'startedOn', value: startedOn, updatedAt: 1 }], ...x });

describe('the demo student gives the numbers on the approved mockup', () => {
  const today = '2026-12-23';
  const demo = buildLedger(demoData(today, 'en'));
  const dec = monthSummary(demo, '2026-12', today);
  it('home: RM 358 left, RM 50.90 of bills to come, RM 34 a day, +RM 120', () => {
    expect(dec).toMatchObject({ budget: 165000, spent: 129200, left: 35800, setAside: 5090, free: 30710, daysLeft: 9, perDay: 3400, income: 141200, net: 12000 });
    expect(dec.stillDue.map((i) => [i.template.name, i.due])).toEqual([['Spotify', '2026-12-23'], ['Phone plan', '2026-12-28']]);
    expect(waiting(demo, today).map((i) => i.template.name)).toEqual(['Spotify']);
  });
  it('stats: 63 entries, accommodation first, then food', () => {
    const shares = byCategory(inMonth(demo.transactions, '2026-12'));
    expect(expenses(inMonth(demo.transactions, '2026-12'))).toHaveLength(63);
    expect(shares.slice(0, 7).map((s) => [demo.category(s.categoryId)!.builtin, s.amount])).toEqual([
      ['accommodation', 45000], ['food', 38640], ['transport', 12860], ['bills', 9500], ['groceries', 9230], ['coffee', 6450], ['shopping', 4520],
    ]);
    expect(everydayAverage(demo, '2026-12', today)).toBe(Math.round(74700 / 23));
  });
  it('has three finished months of savings, one of them over budget', () => {
    const saved = savedMonths(demo, today);
    expect(saved.map((m) => m.month)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(saved.some((m) => m.saved < 0)).toBe(true);
    expect(saved.at(-1)!.total).toBe(saved.reduce((t, m) => t + m.saved, 0));
    expect(saved.at(-1)!.total).toBeGreaterThan(0);
  });
  it('works on any day of the year, in both languages', () => {
    for (const day of ['2027-01-01', '2027-02-28', '2027-03-31', '2028-02-29', '2026-07-05']) {
      for (const lang of ['en', 'zh'] as const) {
        const data = demoData(day, lang);
        expect(new Set(data.transactions.map((t) => t.id)).size).toBe(data.transactions.length);
        expect(data.transactions.every((t) => t.date <= day && t.amount > 0 && Number.isInteger(t.amount))).toBe(true);
        expect(waiting(buildLedger(data), day).length).toBeGreaterThan(0);
      }
    }
  });
});

describe('the everyday average', () => {
  it('counts from the first day of use, not from the 1st', () => {
    const lunch = [tx('2026-12-20', 1200), tx('2026-12-22', 1800)];
    expect(everydayAverage(ledger({ transactions: lunch }, '2026-12-20'), '2026-12', '2026-12-23')).toBe(750);
    // The rough total for earlier in the month is dated the 1st and marked one-off. It changes neither the money nor the days.
    const earlier = tx('2026-12-01', 40000, { oneOff: true });
    expect(everydayAverage(ledger({ transactions: [...lunch, earlier] }, '2026-12-20'), '2026-12', '2026-12-23')).toBe(750);
  });
});

describe('budget', () => {
  it('uses the latest amount up to that month, so older months keep theirs', () => {
    const budgets = [budget('2026-10', 120000), budget('2026-12', 150000)];
    expect(['2026-09', '2026-10', '2026-11', '2026-12', '2027-06'].map((m) => budgetFor(budgets, m))).toEqual([null, 120000, 120000, 150000, 150000]);
  });
  it('leaves transfers, repayments and deleted entries out', () => {
    const l = ledger({
      budgets: [budget('2026-12', 100000)],
      transactions: [
        tx('2026-12-01', 10000), tx('2026-12-02', 50000, { type: 'transfer' }), tx('2026-12-02', 5000, { type: 'repayment', direction: 'out' }),
        tx('2026-12-03', 7000, { deleted: 1 }), tx('2026-11-30', 9900), tx('2026-12-04', 30000, { type: 'income' }),
      ],
    });
    expect(monthSummary(l, '2026-12', '2026-12-10')).toMatchObject({ spent: 10000, left: 90000, income: 30000, net: 20000 });
  });
  it('paying the rent does not move the daily amount', () => {
    const rent = bill({ startDate: '2026-12-01' });
    const before = ledger({ budgets: [budget('2026-12', 120000)], recurring: [rent] });
    const paid = ledger({ budgets: [budget('2026-12', 120000)], recurring: [rent], transactions: [entryFor(waiting(before, '2026-12-01')[0]!, 5)] });
    const a = monthSummary(before, '2026-12', '2026-12-01');
    const b = monthSummary(paid, '2026-12', '2026-12-01');
    expect([a.left, b.left]).toEqual([120000, 75000]);
    expect([a.perDay, b.perDay]).toEqual([2400, 2400]); // (1200 - 450) / 31 = 24.19
  });
  it('never promises money that is not there', () => {
    const over = ledger({ budgets: [budget('2026-12', 1000)], transactions: [tx('2026-12-01', 5540)] });
    expect(monthSummary(over, '2026-12', '2026-12-31')).toMatchObject({ left: -4540, perDay: 0, daysLeft: 1 });
    const billsTooBig = ledger({ budgets: [budget('2026-12', 40000)], recurring: [bill({ day: 28 })] });
    expect(monthSummary(billsTooBig, '2026-12', '2026-12-20')).toMatchObject({ left: 40000, free: -5000, perDay: 0 });
    const little = ledger({ budgets: [budget('2026-12', 7712)] });
    expect(monthSummary(little, '2026-12', '2026-12-23').perDay).toBe(850); // 77.12 / 9 = 8.57
  });
  it('has no "left" until a budget is set', () => {
    expect(monthSummary(ledger({ transactions: [tx('2026-12-01', 600)] }), '2026-12', '2026-12-23')).toMatchObject({ budget: null, left: null, perDay: null, spent: 600 });
  });
});

describe('savings', () => {
  const budgets = [budget('2026-10', 100000)];
  it('adds what is left and takes off what went over, for finished months only', () => {
    const l = ledger({ budgets, transactions: [tx('2026-11-05', 80000), tx('2026-12-05', 130000), tx('2027-01-05', 100)] }, '2026-10-20');
    expect(savedMonths(l, '2027-01-10').map((m) => [m.month, m.saved, m.total])).toEqual([['2026-11', 20000, 20000], ['2026-12', -30000, -10000]]);
  });
  it('starts with the first full month', () => {
    const l = (day: string) => ledger({ budgets, transactions: [tx('2026-10-25', 5000), tx('2026-11-25', 5000)] }, day);
    expect(savedMonths(l('2026-10-20'), '2026-12-01').map((m) => m.month)).toEqual(['2026-11']);
    expect(savedMonths(l('2026-10-01'), '2026-12-01').map((m) => m.month)).toEqual(['2026-10', '2026-11']);
    expect(savedMonths(l('2026-10-20'), '2026-10-31')).toEqual([]);
  });
  it('does not call a month without entries "saved"', () => {
    const l = ledger({ budgets, transactions: [tx('2026-11-05', 40000), tx('2027-01-05', 40000)] }, '2026-11-01');
    expect(savedMonths(l, '2027-02-01').map((m) => [m.month, m.empty, m.total])).toEqual([['2026-11', false, 60000], ['2026-12', true, 60000], ['2027-01', false, 120000]]);
  });
});

describe('recurring costs', () => {
  it('asks from the due day until it is logged, also for an earlier month', () => {
    const l = ledger({ recurring: [bill({ day: 28, startDate: '2026-11-01' })] });
    expect(waiting(l, '2026-11-27')).toEqual([]);
    expect(waiting(l, '2026-11-28').map((i) => i.due)).toEqual(['2026-11-28']);
    expect(waiting(l, '2026-12-28').map((i) => i.due)).toEqual(['2026-11-28', '2026-12-28']);
  });
  it('stops asking once it is logged or skipped, and asks again when that entry is deleted', () => {
    const l = ledger({ recurring: [bill({ startDate: '2026-12-01' })] });
    const entry = entryFor(waiting(l, '2026-12-01')[0]!, 9);
    expect(entry).toMatchObject({ id: confirmedId('rent', '2026-12'), date: '2026-12-01', amount: 45000, note: 'Rent', recurringPeriod: '2026-12' });
    const recurring = [bill({ startDate: '2026-12-01' })];
    expect(waiting(ledger({ recurring, transactions: [entry] }), '2026-12-05')).toEqual([]);
    expect(waiting(ledger({ recurring, transactions: [{ ...entry, deleted: 1 }] }), '2026-12-05')).toHaveLength(1);
    expect(waiting(ledger({ recurring: [bill({ startDate: '2026-12-01', skipped: ['2026-12'] })] }), '2026-12-05')).toEqual([]);
  });
  it('does not ask twice in a month when the due day is moved', () => {
    const paid = tx('2026-12-01', 45000, { recurringId: 'rent', recurringPeriod: '2026-12' });
    const l = ledger({ recurring: [bill({ day: 15, startDate: '2026-12-01' })], transactions: [paid] });
    expect(waiting(l, '2026-12-20')).toEqual([]);
    expect(stillDueIn(l, '2026-12')).toEqual([]);
  });
  it('does not ask for days before it was added', () => {
    const l = ledger({ recurring: [bill({ day: 1, startDate: '2026-12-23' })] });
    expect(stillDueIn(l, '2026-12')).toEqual([]);
    expect(waiting(l, '2027-01-01').map((i) => i.due)).toEqual(['2027-01-01']);
  });
  it('gives the next due day, on the last day in short months', () => {
    expect(nextDue(bill({ day: 31, startDate: '2026-12-01' }), '2027-02-10')).toBe('2027-02-28');
    expect(nextDue(bill({ day: 1, startDate: '2026-12-23' }), '2026-12-23')).toBe('2027-01-01');
    expect(nextDue(bill({ day: 23, startDate: '2026-12-23' }), '2026-12-23')).toBe('2026-12-23');
  });
});

describe('search and filters', () => {
  const list = [
    tx('2026-12-23', 600, { note: 'Mixue ice cream', categoryId: categoryId('coffee') }), tx('2026-12-22', 1400, { note: 'Grab', categoryId: categoryId('transport') }),
    tx('2026-12-22', 30000, { type: 'income', note: 'Allowance', categoryId: categoryId('allowance') }), tx('2026-11-02', 9600, { note: 'Steamboat', aaPending: true }),
    tx('2026-11-01', 2200, { type: 'repayment', person: 'Wei Jie', note: 'Petrol' }),
  ];
  const find = (f: Partial<typeof noFilter>, month = '2026-12') => applyFilter(list, { ...noFilter, ...f }, month, (t) => t.note).map((t) => t.note);
  it('follows the month until dates are chosen', () => {
    expect(find({})).toEqual(['Mixue ice cream', 'Grab', 'Allowance']);
    expect(find({ dates: 'all' })).toHaveLength(5);
    expect(find({ dates: { from: '2026-11-02', to: '2026-12-22' } })).toEqual(['Grab', 'Allowance', 'Steamboat']);
    expect(find({ dates: { from: null, to: '2026-11-01' } })).toEqual(['Petrol']);
  });
  it('searches every word, ignoring case, and friends too', () => {
    expect(find({ text: 'CREAM mix' })).toEqual(['Mixue ice cream']);
    expect(find({ text: 'wei', dates: 'all' })).toEqual(['Petrol']);
    expect(find({ text: 'nothing' })).toEqual([]);
  });
  it('filters by category, amount and type together', () => {
    expect(find({ categoryIds: [categoryId('transport'), categoryId('coffee')] })).toEqual(['Mixue ice cream', 'Grab']);
    expect(find({ min: 1000, max: 1400 })).toEqual(['Grab']);
    expect(find({ type: 'income' })).toEqual(['Allowance']);
    expect(find({ type: 'aa', dates: 'all' })).toEqual(['Steamboat']);
    expect([isFiltered(noFilter), isFiltered({ ...noFilter, min: 0 }), isFiltered({ ...noFilter, text: ' ' })]).toEqual([false, true, false]);
  });
  it('groups by day with only spending in the total', () => {
    expect(groupByDay(list.slice(0, 3)).map((g) => [g.date, g.entries.length, g.spent])).toEqual([['2026-12-23', 1, 600], ['2026-12-22', 2, 1400]]);
  });
});

describe('checking an entry', () => {
  const draft: EntryDraft = { type: 'expense', date: '2026-12-23', amount: 600, categoryId: categoryId('food'), accountId: accountId('tng'), toAccountId: null, person: '', direction: null, note: '', aaPending: false, oneOff: false };
  const check = (x: Partial<EntryDraft>) => findProblem({ ...draft, ...x }, '2026-12-23');
  it('needs only an amount and a category', () => {
    expect(check({ accountId: null })).toBeNull();
    expect(check({ amount: 0 })).toBe('amount');
    expect(check({ amount: 0.5 })).toBe('amount');
    expect(check({ categoryId: null })).toBe('category');
  });
  it('needs two different accounts for a transfer', () => {
    expect(check({ type: 'transfer', toAccountId: accountId('cash'), categoryId: null })).toBeNull();
    expect(check({ type: 'transfer', toAccountId: accountId('tng') })).toBe('accounts');
    expect(check({ type: 'repayment', categoryId: null })).toBeNull();
  });
  it('turns down half-typed and future dates', () => {
    expect(['0002-12-23', '', '2027-01-15', '1999-12-31'].map((d) => check({ date: d }))).toEqual(['date', 'date', 'date', 'date']);
    expect(isEntryDate('2026-12-24', '2026-12-23')).toBe(true);
  });
  it('clears what does not belong to the type', () => {
    expect(tidy({ ...draft, type: 'transfer', aaPending: true, person: 'Kavin', note: '  top   up ' })).toMatchObject({ categoryId: null, aaPending: false, person: '', direction: null, note: 'top up' });
    expect(tidy({ ...draft, type: 'repayment', person: ' Kavin ' })).toMatchObject({ categoryId: null, person: 'Kavin', direction: 'in' });
  });
});
