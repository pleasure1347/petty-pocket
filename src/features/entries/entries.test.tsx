// @vitest-environment happy-dom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { categoryId } from '../../domain/defaults';
import { openApp, plain } from '../../test/openApp';

const entries = [
  { amount: 600, note: 'Mixue', categoryId: categoryId('coffee') },
  { amount: 1250, note: 'Claypot chicken rice', date: '2026-12-21' },
  { amount: 45000, note: 'Room rent', categoryId: categoryId('accommodation'), date: '2026-12-01' },
  { amount: 30000, note: 'Allowance', type: 'income' as const, categoryId: categoryId('allowance'), date: '2026-12-22' },
  { amount: 700, note: 'Mixue', categoryId: categoryId('coffee'), date: '2026-10-05' },
  { amount: 9600, note: 'Steamboat', aaPending: true, date: '2026-12-19' },
];
/** The titles of the entries on screen, in order. */
const shown = () => screen.getAllByRole('region').flatMap((day) => [...day.querySelectorAll('button .font-medium')].map((e) => e.textContent));

it('groups the month by day, newest first, with what each day cost', async () => {
  await openApp({ path: '/entries', entries });
  await screen.findByText('5 entries');
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => plain(h.textContent))).toEqual([
    'Today, Wed 23 DecRM 6.00 spent', 'Yesterday, Tue 22 Dec', 'Mon 21 DecRM 12.50 spent', 'Sat 19 DecRM 96.00 spent', 'Tue 1 DecRM 450.00 spent',
  ]);
});

it('finds a note, then offers the matches from other dates', async () => {
  const app = await openApp({ path: '/entries', entries });
  await app.user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'MIX');
  await screen.findByText('1 found');
  await screen.findByText('1 more on other dates');
  await app.tap('Search all dates');
  await screen.findByText('2 found');
  expect(shown()).toEqual(['Mixue', 'Mixue']);
  await app.tap('Clear filters');
  await screen.findByText('5 entries');
});

it('filters by category, amount, type and dates', async () => {
  const app = await openApp({ path: '/entries', entries });
  await app.tap('Category');
  await app.user.click(await screen.findByRole('checkbox', { name: 'Food' }));
  await app.user.click(screen.getByRole('checkbox', { name: 'Coffee & Drinks' }));
  await app.tap('Done');
  await app.sheetGone();
  expect(shown()).toEqual(['Mixue', 'Claypot chicken rice', 'Steamboat']);

  await app.tap('Amount');
  await app.user.type(await screen.findByLabelText('From (RM)'), '10');
  await app.user.type(screen.getByLabelText('Up to (RM)'), '50');
  await app.tap('Done');
  await app.sheetGone();
  expect(shown()).toEqual(['Claypot chicken rice']);
  await app.tap('Clear filters');

  await app.tap('Type');
  await app.user.click(await screen.findByRole('radio', { name: 'AA pending' }));
  await app.tap('Done');
  await app.sheetGone();
  expect(shown()).toEqual(['Steamboat']);
  await app.tap('Clear filters');

  await app.tap('Date');
  await app.user.click(await screen.findByRole('radio', { name: 'Choose dates' }));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-01' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-02' } });
  await app.tap('Done');
  await app.sheetGone();
  await waitFor(() => expect(shown()).toEqual(['Room rent', 'Mixue']));
});

it('changes month, and Home and Stats follow', async () => {
  const app = await openApp({ path: '/entries', since: '2026-09-01', entries });
  await app.tap('December 2026');
  await app.tap(/^October 2026/);
  await app.sheetGone();
  expect(shown()).toEqual(['Mixue']);
  await app.go('Home');
  await screen.findByText('Left at month end');
  await app.headline('RM 993.00');
  await app.go('Stats');
  await screen.findByRole('link', { name: /Coffee & Drinks, RM\s7\.00, 100%/ });
});

it('opens a category from Stats with only its entries', async () => {
  const app = await openApp({ path: '/stats', entries });
  await app.user.click(await screen.findByRole('link', { name: /^Coffee & Drinks/ }));
  await screen.findByRole('button', { name: 'Category: Coffee & Drinks' });
  expect(shown()).toEqual(['Mixue']);
});
