// @vitest-environment happy-dom
import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { makeBackup } from '../../db/backup';
import { PettyDB } from '../../db/db';
import { addEntry } from '../../db/entries';
import { getSetting } from '../../db/settings';
import { entry, openApp, plain, TODAY } from '../../test/openApp';

const main = () => plain(screen.getByRole('main').textContent);

it('leads from the first expense to the budget, the tour and Home', async () => {
  const app = await openApp({ empty: true });
  await screen.findByRole('heading', { name: 'What did you last pay for?' });
  expect(screen.queryByRole('navigation')).toBeNull();
  await app.tap(/^Log my first expense/);
  await app.type('9.50');
  await app.tap('Food');
  await app.tap('Save');
  await app.sheetGone();

  await screen.findByRole('heading', { name: 'What’s your budget for a month?' });
  // A message here would cover the number pad.
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  await app.type('1200');
  await app.tap('Set budget');
  await screen.findByRole('heading', { name: 'Have you spent anything else this month?' });
  await app.type('400');
  await app.tap('Add it');

  const tour = await screen.findByRole('dialog', { name: 'What you can still spend' });
  await app.user.click(within(tour).getByRole('button', { name: 'Next' }));
  await app.tap('Next');
  await app.tap('Back');
  await app.tap('Next');
  await app.tap('Next');
  await app.tap('Start');
  await app.sheetGone();
  await app.headline('RM 790.50');
  expect(await getSetting(app.real, 'setup')).toBe('done');
  expect(await app.rows()).toMatchObject(expect.arrayContaining([expect.objectContaining({ amount: 40000, date: '2026-12-01', note: 'Earlier this month', oneOff: true })]));
});

it('lets every step be skipped', async () => {
  const app = await openApp({ empty: true });
  await app.tap(/^Log my first expense/);
  await app.type('5');
  await app.tap('Food');
  await app.tap('Save');
  await app.tap('Not now');
  await app.tap('Skip');
  await screen.findByText('Spent this month');
  expect(app.button(/^Set a monthly budget/)).toBeTruthy();
  expect(await app.rows()).toHaveLength(1);
});

it('does not ask about earlier spending on the 1st', async () => {
  const app = await openApp({ empty: true, today: '2027-01-01' });
  await app.tap(/^Log my first expense/);
  await app.type('5');
  await app.tap('Food');
  await app.tap('Save');
  await screen.findByRole('heading', { name: 'What’s your budget for a month?' });
  await app.type('900');
  await app.tap('Set budget');
  await screen.findByRole('dialog', { name: 'What you can still spend' });
});

it('shows the demo without touching the real data, and leaves it again', async () => {
  const app = await openApp({ entries: [{ amount: 700, note: 'Mine' }] });
  const before = await app.rows();
  await app.go('Settings');
  await app.user.click(await screen.findByRole('switch', { name: 'Demo data' }));
  await screen.findByText('Demo data, a made-up student');
  await app.headline('RM 358.00');
  expect(screen.queryByText('Mine')).toBeNull();
  // Changes made in the demo stay in the demo.
  await app.tap('Confirm Spotify');
  await app.headline('RM 342.10');
  await app.go('Settings');
  expect(screen.queryByRole('button', { name: 'Clear all data' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Save a backup file/ })).toBeNull();
  await app.user.click(screen.getByRole('link', { name: 'Leave' }));
  await screen.findByText('Mine');
  await app.headline('RM 993.00');
  expect(await app.rows()).toEqual(before);
});

it('offers the demo on the first screen and comes back to it', async () => {
  const app = await openApp({ empty: true });
  await app.tap('Look around with demo data');
  await app.headline('RM 358.00');
  await app.user.click(screen.getByRole('link', { name: 'Leave' }));
  await screen.findByRole('heading', { name: 'What did you last pay for?' });
  expect(await app.real.transactions.count()).toBe(0);
});

it('switches to 中文 on the first screen', async () => {
  const app = await openApp({ empty: true });
  await app.tap('中文');
  await screen.findByText('填金额、选类别就够了。');
  expect(document.documentElement.lang).toBe('zh-Hans');
  await app.tap('English');
  await screen.findByText('An amount and a category are enough.');
});

it('starts from a backup file on a new phone', async () => {
  const old = new PettyDB('old-phone');
  await addEntry(old, entry({ amount: 4200, note: 'From my old phone' }), TODAY);
  const file = new File([JSON.stringify(await makeBackup(old))], 'petty-pocket-backup-2026-12-23.json', { type: 'application/json' });
  const app = await openApp({ empty: true });
  await app.user.upload(screen.getByTestId('restore-file'), file);
  await screen.findByText(/^It has 1 entry and was saved/);
  await app.tap('Restore');
  await waitFor(async () => expect(await app.rows()).toMatchObject([{ note: 'From my old phone' }]));
  // The old phone had stopped at the budget step, so that's where it goes on.
  await screen.findByRole('heading', { name: 'What’s your budget for a month?' });
  await app.tap('Not now');
  await app.tap('Skip');
  await waitFor(() => expect(main()).toContain('From my old phone'));
});
