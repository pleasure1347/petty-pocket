// @vitest-environment happy-dom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { accountId, categoryId } from '../../domain/defaults';
import { openApp, plain } from '../../test/openApp';

const row = (name: string | RegExp) => screen.findByRole('button', { name });

it('needs only an amount and a category', async () => {
  const app = await openApp();
  await app.headline('RM 1,000.00');
  await app.tap('Add');
  await app.type('6.50');
  await app.tap('Food');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 993.50');
  expect(await app.rows()).toMatchObject([{ type: 'expense', amount: 650, date: '2026-12-23', categoryId: categoryId('food'), accountId: accountId('tng'), note: '' }]);
  expect(plain((await screen.findByRole('status')).textContent)).toContain('Saved Food, RM 6.50');
  await app.undo();
  await app.headline('RM 1,000.00');
  expect(await app.rows()).toEqual([]);
});

it('says what is missing instead of saving', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.tap('Save');
  expect((await screen.findByRole('alert')).textContent).toBe('Enter an amount');
  await app.type('5');
  expect(screen.queryByRole('alert')).toBeNull();
  await app.tap('Save');
  expect((await screen.findByRole('alert')).textContent).toBe('Pick a category');
  expect(await app.rows()).toEqual([]);
});

it('saves once when Save is tapped twice quickly', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.type('5');
  await app.tap('Food');
  await app.user.dblClick(app.button('Save'));
  await app.sheetGone();
  await app.headline('RM 995.00');
  expect(await app.rows()).toHaveLength(1);
});

it('shows what will be left before saving, and when it goes over', async () => {
  const app = await openApp({ budget: 5000 });
  await app.tap('Add');
  await app.type('20');
  const sheet = await app.sheet();
  expect(plain(sheet.textContent)).toContain('RM 30 left');
  await app.type('0');
  expect(plain(sheet.textContent)).toContain('RM 150 over budget');
});

it('works with a keyboard: digits, note, Enter', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.user.keyboard('12.3');
  await app.tap('Transport');
  await app.user.type(screen.getByRole('textbox', { name: 'Note' }), 'Grab 2 people{Enter}');
  await app.sheetGone();
  expect(await app.rows()).toMatchObject([{ amount: 1230, note: 'Grab 2 people', categoryId: categoryId('transport') }]);
});

it('takes another date and payment method, and offers that payment method next time', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.type('9');
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-20' } });
  await app.tap(/^Payment method/);
  await app.tap('Cash');
  await app.tap('Food');
  await app.tap('Save');
  await app.sheetGone();
  expect(await app.rows()).toMatchObject([{ date: '2026-12-20', accountId: accountId('cash') }]);
  await app.tap('Add');
  expect(app.button('Payment method: Cash')).toBeTruthy();
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-12-23');
});

it('logs income without counting it as spending', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.tap('Income');
  expect(screen.queryByRole('button', { name: 'Food' })).toBeNull();
  await app.type('300');
  await app.tap('Allowance');
  await app.tap('Save');
  await app.sheetGone();
  await waitFor(() => expect(plain(screen.getByRole('main').textContent)).toContain('+RM 300.00'));
  await app.headline('RM 1,000.00');
  expect(await app.rows()).toMatchObject([{ type: 'income', amount: 30000, accountId: accountId('bank') }]);
});

it('keeps transfers and repayments out of the budget, on their own tab', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.tap('Transfer');
  await app.type('100');
  // Picking the account that's on the other side swaps the two.
  await app.user.click(within(screen.getByRole('group', { name: 'From' })).getByRole('button', { name: 'Touch n Go' }));
  await app.tap('Save');
  await app.sheetGone();
  await app.tap('Add');
  await app.tap('Transfer');
  await app.tap('With a friend');
  await app.type('18');
  await app.tap('I paid them');
  await app.user.type(screen.getByRole('combobox', { name: 'Friend’s name' }), 'Aisyah');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 1,000.00');
  expect(await app.rows()).toMatchObject(expect.arrayContaining([
    expect.objectContaining({ type: 'transfer', amount: 10000, accountId: accountId('tng'), toAccountId: accountId('bank'), categoryId: null }),
    expect.objectContaining({ type: 'repayment', amount: 1800, person: 'Aisyah', direction: 'out' }),
  ]));
  await app.go('Entries');
  expect(screen.queryByText('You paid Aisyah')).toBeNull();
  await app.tap('Transfers');
  await row(/You paid Aisyah.*−RM\s18\.00/s);
  await row(/Touch n Go to Bank Transfer.*RM\s100\.00/s);
});

it('holds messages back while the next entry is typed, and then still offers undo', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.type('5');
  await app.tap('Food');
  await app.tap('Save');
  await screen.findByRole('button', { name: 'Undo' });
  await app.tap('Add');
  // It would cover the number pad.
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
  await app.type('7');
  await app.tap('Transport');
  await app.tap('Save');
  await app.sheetGone();
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(2));
  await app.user.click(screen.getAllByRole('button', { name: 'Undo' })[0]!);
  await waitFor(async () => expect(await app.rows()).toMatchObject([{ amount: 700 }]));
});
