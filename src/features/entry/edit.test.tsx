// @vitest-environment happy-dom
import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { categoryId } from '../../domain/defaults';
import { openApp } from '../../test/openApp';

const row = (name: string | RegExp) => screen.findByRole('button', { name });

it('changes an entry, and undo puts every field back', async () => {
  const app = await openApp({ entries: [{ amount: 950, note: 'Chicken rice' }] });
  const [before] = await app.rows();
  await app.user.click(await row(/^Chicken rice/));
  await app.type('12');
  await app.tap('Groceries');
  await app.user.clear(screen.getByRole('textbox', { name: 'Note' }));
  await app.user.type(screen.getByRole('textbox', { name: 'Note' }), 'Eggs');
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-21' } });
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 988.00');
  const [after] = await app.rows();
  expect(after).toMatchObject({ id: before!.id, amount: 1200, note: 'Eggs', date: '2026-12-21', categoryId: categoryId('groceries') });
  expect(after!.updatedAt).toBeGreaterThan(before!.updatedAt);
  await app.undo();
  await app.headline('RM 990.50');
  const [undone] = await app.rows();
  expect(undone).toEqual({ ...before, updatedAt: undone!.updatedAt });
  expect(undone!.updatedAt).toBeGreaterThan(after!.updatedAt);
});

it('leaves the entry alone when nothing was changed or the form is closed', async () => {
  const app = await openApp({ entries: [{ note: 'Kopi' }] });
  const before = await app.rows();
  await app.user.click(await row(/^Kopi/));
  await app.tap('Save');
  await app.sheetGone();
  await app.user.click(await row(/^Kopi/));
  await app.type('99');
  await app.user.keyboard('{Escape}');
  await app.sheetGone();
  expect(await app.rows()).toEqual(before);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('turns an expense into income', async () => {
  const app = await openApp({ entries: [{ amount: 5000, note: 'Refund' }] });
  await app.headline('RM 950.00');
  await app.user.click(await row(/^Refund/));
  await app.tap('Income');
  await app.tap('Other');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 1,000.00');
  expect(await app.rows()).toMatchObject([{ type: 'income', categoryId: categoryId('otherIncome') }]);
});

it('settles an AA bill: the full bill first, my share later', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.type('96');
  await app.tap('Food');
  await app.tap(/^AA pending/);
  await app.user.type(screen.getByRole('textbox', { name: 'Note' }), 'Steamboat');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 904.00');
  await app.tap(/^1 AA pending/);
  await app.type('24');
  await app.tap('Save');
  await app.sheetGone();
  await app.headline('RM 976.00');
  expect(await app.rows()).toMatchObject([{ amount: 2400, aaPending: false }]);
  expect(screen.queryByRole('button', { name: /AA pending/ })).toBeNull();
});
