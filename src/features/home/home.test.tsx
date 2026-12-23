// @vitest-environment happy-dom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { accountId, categoryId } from '../../domain/defaults';
import { openApp, plain } from '../../test/openApp';

const spotify = { name: 'Spotify', amount: 1590, day: 23 };
const phone = { name: 'Phone plan', amount: 3500, day: 28 };
const main = () => plain(screen.getByRole('main').textContent);

it('confirms a recurring cost with one tap, and undo brings the question back', async () => {
  const app = await openApp({ recurring: [spotify] });
  await screen.findByText('Due today');
  await app.tap('Confirm Spotify');
  await waitFor(() => expect(screen.queryByText('Due today')).toBeNull());
  await app.headline('RM 984.10');
  expect(await app.rows()).toMatchObject([{ amount: 1590, note: 'Spotify', date: '2026-12-23', categoryId: categoryId('bills'), accountId: accountId('bank'), recurringPeriod: '2026-12' }]);
  await app.undo();
  await screen.findByText('Due today');
  expect(await app.rows()).toEqual([]);
});

it('takes another amount for a due cost, or skips it for this month', async () => {
  const app = await openApp({ recurring: [spotify, { ...phone, day: 22 }], since: '2026-12-01' });
  await app.user.click(await screen.findByRole('button', { name: /^Spotify/ }));
  await app.type('17.90');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 982.10');
  expect(await app.rows()).toMatchObject([{ amount: 1790, note: 'Spotify', recurringPeriod: '2026-12' }]);

  await app.user.click(await screen.findByRole('button', { name: /^Phone plan.*Was due Tue 22 Dec/ }));
  await app.tap('Skip this month');
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Phone plan/ })).toBeNull());
  await app.headline('RM 982.10');
  await app.undo();
  await screen.findByRole('button', { name: /^Phone plan/ });
  expect(await app.rows()).toHaveLength(1);
});

it('sets bills to come aside before working out what can be spent a day, and explains it', async () => {
  // (358.00 − 15.90 − 35.00) ÷ 9 days = 34.12, shown as RM 34.
  const app = await openApp({ budget: 165_000, recurring: [spotify, phone], entries: [{ amount: 129_200 }] });
  await app.headline('RM 358.00');
  await app.tap(/^You can spend RM\s34 a day/);
  const lines = within(await app.sheet()).getAllByRole('term').map((dt) => `${dt.textContent}: ${dt.nextElementSibling!.textContent}`);
  expect(lines.map(plain)).toEqual([
    'Budget: 1,650.00', 'Spent so far: −1,292.00', 'Left: 358.00', 'Spotify, Wed 23 Dec: −15.90', 'Phone plan, Mon 28 Dec: −35.00', 'Free to spend: 307.10', 'Shared over 9 days, today included: ÷ 9', 'A day: RM 34',
  ]);
});

it('paying a bill that was set aside does not change what can be spent a day', async () => {
  const app = await openApp({ recurring: [{ name: 'Rent', amount: 45_000, day: 23 }] });
  // (1,000 − 450) ÷ 9 = 61
  expect(await screen.findByRole('button', { name: /^You can spend RM\s61 a day/ })).toBeTruthy();
  await app.tap('Confirm Rent');
  await app.headline('RM 550.00');
  expect(app.button(/^You can spend RM\s61 a day/)).toBeTruthy();
});

it('says so clearly when the budget is used up', async () => {
  const app = await openApp({ budget: 50_000, since: '2026-11-01', entries: [{ amount: 20_000, date: '2026-11-10' }, { amount: 56_250 }] });
  await screen.findByText('Over budget this month');
  await app.headline('RM 62.50');
  expect(main()).toContain('Budget used up');
  // November saved 300.00; this month takes 62.50 of it.
  expect(main()).toContain('Savings after thisRM 237.50');
});

it('without a budget it shows what was spent and offers to set one', async () => {
  const app = await openApp({ budget: null, entries: [{ amount: 1250 }] });
  await screen.findByText('Spent this month');
  expect(main()).toContain('RM 12.50');
  await app.tap(/^Set a monthly budget/);
  await app.type('800');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 787.50');
});

it('adds up savings month by month from the first full month', async () => {
  const app = await openApp({
    since: '2026-09-14',
    entries: [{ amount: 5_000, date: '2026-09-20' }, { amount: 80_000, date: '2026-10-05' }, { amount: 103_000, date: '2026-11-05' }],
  });
  await app.tap(/^Savings/);
  const cells = within(await app.sheet()).getAllByRole('row').slice(1).map((r) => [...r.children].map((c) => c.textContent).join(' | '));
  // September was not a full month, so it doesn't count.
  expect(cells).toEqual(['November 2026 | 1,000 | 1,030.00 | −30.00', 'October 2026 | 1,000 | 800.00 | +200.00']);
  expect(plain((await app.sheet()).textContent)).toContain('RM 170.00');
});

it('folds several waiting costs into one line', async () => {
  const app = await openApp({ since: '2026-12-01', recurring: [spotify, { ...phone, day: 2 }, { name: 'Wi-Fi', amount: 4500, day: 5 }, { name: 'Gym', amount: 9900, day: 6 }] });
  await app.tap('2 more to confirm');
  for (const name of ['Phone plan', 'Wi-Fi', 'Gym', 'Spotify']) await app.user.click(await within(await app.sheet()).findByRole('button', { name: `Confirm ${name}` }));
  await screen.findByText('Everything is confirmed.');
  expect((await app.rows()).map((e) => e.date).sort()).toEqual(['2026-12-02', '2026-12-05', '2026-12-06', '2026-12-23']);
});
