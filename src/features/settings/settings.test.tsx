// @vitest-environment happy-dom
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { categoryId } from '../../domain/defaults';
import { openApp, plain } from '../../test/openApp';

afterEach(() => void vi.restoreAllMocks());
const name = () => screen.getByLabelText('Name');

it('renames a category everywhere, and an emptied name goes back to the built-in one', async () => {
  const app = await openApp({ path: '/settings/categories', entries: [{}] });
  await app.tap('Food');
  await app.user.clear(name());
  await app.user.type(name(), '  Makan   out ');
  await app.user.click(screen.getByRole('button', { name: 'Teal' }));
  await app.tap('Save');
  await app.sheetGone();
  await screen.findByRole('button', { name: 'Makan out' });
  expect(await app.real.categories.get(categoryId('food'))).toMatchObject({ name: 'Makan out', color: 'teal' });
  await app.tap('Makan out');
  await app.user.clear(name());
  await app.tap('Save');
  await app.sheetGone();
  await screen.findByRole('button', { name: 'Food' });
});

it('removing a category only hides it: old entries keep it, and it can come back', async () => {
  const app = await openApp({ path: '/settings/categories', entries: [{ amount: 800 }] });
  await app.tap('Food');
  await app.tap('Remove');
  await app.sheetGone();
  await screen.findByRole('heading', { name: 'Removed' });
  await app.go('Home');
  await screen.findByRole('button', { name: /^Food/ }); // the old entry
  await app.tap('Add');
  expect(within(await app.sheet()).queryByRole('button', { name: 'Food' })).toBeNull();
  await app.user.keyboard('{Escape}');
  await app.sheetGone();
  // Editing the old entry still shows its own category.
  await app.tap(/^Food/);
  expect(within(await app.sheet()).getByRole('button', { name: 'Food', pressed: true })).toBeTruthy();
  await app.user.keyboard('{Escape}');
  await app.sheetGone();
  await app.go('Settings');
  await app.user.click(await screen.findByRole('link', { name: /^Categories/ }));
  await app.tap('Food');
  await app.tap('Bring back');
  await app.sheetGone();
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Removed' })).toBeNull());
});

it('adds a category and refuses an empty or repeated name', async () => {
  const app = await openApp({ path: '/settings/categories' });
  await app.tap('Add a category');
  await app.tap('Save');
  expect((await screen.findByRole('alert')).textContent).toBe('Give it a name.');
  await app.user.type(name(), 'transport');
  await app.tap('Save');
  expect((await screen.findByRole('alert')).textContent).toBe('You already have one with this name.');
  await app.user.clear(name());
  await app.user.type(name(), 'Badminton');
  await app.tap('Save');
  await app.sheetGone();
  await app.tap('Add');
  expect(within(await app.sheet()).getByRole('button', { name: 'Badminton' })).toBeTruthy();
});

it('keeps a half-typed entry while going to edit the categories', async () => {
  const app = await openApp();
  await app.tap('Add');
  await app.type('42');
  await app.user.type(screen.getByRole('textbox', { name: 'Note' }), 'Racket string');
  await app.tap('Edit categories');
  await app.tap('Add a category');
  await app.user.type(name(), 'Badminton');
  await app.tap('Save');
  await app.sheetGone();
  await app.tap('Add');
  expect((screen.getByRole('textbox', { name: 'Note' }) as HTMLInputElement).value).toBe('Racket string');
  await app.user.click(within(await app.sheet()).getByRole('button', { name: 'Badminton' }));
  await app.tap('Save');
  await app.sheetGone();
  expect(await app.rows()).toMatchObject([{ amount: 4200, note: 'Racket string' }]);
});

it('keeps at least one payment method', async () => {
  const app = await openApp({ path: '/settings/accounts' });
  for (const account of ['Touch n Go', 'Bank Transfer', 'Cash']) {
    await app.tap(account);
    await app.tap('Remove');
    await app.sheetGone();
  }
  await app.tap('Card');
  // The list can take a moment to hear that the third one is gone.
  const remove = within(await app.sheet()).getByRole('button', { name: 'Remove' }) as HTMLButtonElement;
  await waitFor(() => expect(remove.disabled).toBe(true));
});

it('adds, changes, removes and restores a recurring cost', async () => {
  const app = await openApp({ path: '/settings/recurring' });
  await app.tap('Add a recurring cost');
  await app.tap('Save');
  expect((await screen.findAllByRole('alert')).map((a) => a.textContent)).toEqual(['Give it a name.', 'Enter an amount.']);
  await app.user.type(name(), 'Room rent');
  await app.user.type(screen.getByLabelText('Amount (RM)'), '450');
  await app.user.selectOptions(screen.getByLabelText('Day of the month'), '31');
  await screen.findByText(/First time: Thu 31 Dec\. In shorter months, on the last day\./);
  await app.tap('Save');
  await app.sheetGone();
  await app.tap(/^Room rent/);
  await app.user.clear(screen.getByLabelText('Amount (RM)'));
  await app.user.type(screen.getByLabelText('Amount (RM)'), '480.50');
  await app.tap('Save');
  await app.sheetGone();
  await screen.findByRole('button', { name: /^Room rent.*RM\s480\.50/ });
  await app.tap(/^Room rent/);
  await app.tap('Remove');
  await app.sheetGone();
  await screen.findByText('No recurring costs yet');
  await app.undo();
  await screen.findByRole('button', { name: /^Room rent/ });
});

it('changes the budget from this month on and leaves earlier months alone', async () => {
  const app = await openApp({ path: '/settings', since: '2026-10-01', budget: 100_000, entries: [{ amount: 10_000, date: '2026-11-03' }] });
  await app.tap(/^Monthly budget/);
  await app.type('1500');
  await app.tap('Save');
  await app.sheetGone();
  await app.go('Home');
  await app.headline('RM 1,500.00');
  await app.tap('December 2026');
  await app.tap(/^November 2026/);
  await app.headline('RM 900.00');
});

it('remembers theme, language and text size', async () => {
  const app = await openApp({ path: '/settings' });
  await app.tap('Dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  await app.tap('Largest');
  expect(document.documentElement.style.getPropertyValue('--app-text')).toBe('1.3');
  await app.tap('中文');
  await screen.findByRole('heading', { name: '设置' });
  expect(JSON.parse(localStorage.getItem('pettypocket.prefs')!)).toEqual({ theme: 'dark', text: 3, lang: 'zh', main: 'purple' });
});

it('clears this device only after DELETE is typed, and nothing that belongs to another app', async () => {
  localStorage.setItem('meowmentum.settings', 'not ours');
  const app = await openApp({ path: '/settings', entries: [{}, {}] });
  await app.tap('Dark');
  localStorage.setItem('pettypocket.colors', ':root{}');
  await app.tap('Clear all data');
  const sheet = within(await app.sheet());
  expect(plain((await app.sheet()).textContent)).toContain('This deletes 2 entries');
  const confirm = sheet.getByRole('button', { name: 'Clear all data' }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  await app.user.type(sheet.getByRole('textbox'), 'DELET');
  expect(confirm.disabled).toBe(true);
  await app.user.type(sheet.getByRole('textbox'), 'E');
  await app.user.click(confirm);
  await screen.findByRole('heading', { name: 'What did you last pay for?' });
  expect(await app.real.transactions.count()).toBe(0);
  expect(await app.real.categories.count()).toBe(19);
  expect(Object.keys(localStorage)).toEqual(['meowmentum.settings']);
});

it('saves a backup file, restores it, and can undo the restore', async () => {
  let saved: Blob | undefined;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => { saved = blob as Blob; return 'blob:test'; });
  const app = await openApp({ path: '/settings', entries: [{ note: 'Kept' }] });
  await app.tap(/^Save a backup file/);
  await screen.findByText('Backup saved');
  await screen.findByText('Last saved Wed 23 Dec');
  await app.go('Home');
  await app.tap(/^Kept/);
  await app.tap('Delete');
  await app.sheetGone();
  await app.go('Settings');
  await app.user.upload(screen.getByTestId('restore-file'), new File([await saved!.text()], 'backup.json', { type: 'application/json' }));
  await app.tap('Restore');
  await waitFor(async () => expect((await app.rows()).map((e) => e.note)).toEqual(['Kept']));
  await app.undo();
  await waitFor(async () => expect(await app.rows()).toEqual([]));
  await app.user.upload(screen.getByTestId('restore-file'), new File(['{"hello":1}'], 'other.json', { type: 'application/json' }));
  await screen.findByText('That file isn’t a Petty Pocket backup.');
});

it('a message from before never covers an open sheet, but one from inside it shows', async () => {
  const app = await openApp({ since: '2026-12-01', recurring: [{ name: 'Rent', amount: 45_000, day: 1 }, { name: 'Wi-Fi', amount: 4500, day: 5 }, { name: 'Gym', amount: 9900, day: 6 }] });
  await app.tap('Confirm Rent');
  await screen.findByText(/^Saved Rent/);
  await app.tap(/^Savings/);
  await waitFor(() => expect(screen.queryByText(/^Saved Rent/)).toBeNull());
  await app.user.keyboard('{Escape}');
  await app.sheetGone();
  await screen.findByText(/^Saved Rent/);
  await app.undo();
  await app.tap('1 more to confirm');
  await app.user.click(await within(await app.sheet()).findByRole('button', { name: 'Confirm Gym' }));
  await screen.findByText(/^Saved Gym/);
  // Once that sheet is closed, its message is an earlier one too.
  await app.user.keyboard('{Escape}');
  await app.sheetGone();
  await screen.findByText(/^Saved Gym/);
  await app.tap(/^Savings/);
  await waitFor(() => expect(screen.queryByText(/^Saved Gym/)).toBeNull());
});
