// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { readPrefs } from '../../app/prefs';
import { categoryColor, css } from '../../domain/colors';
import { categoryId } from '../../domain/defaults';
import { openApp } from '../../test/openApp';

const path = '/settings/colours';
const extra = () => document.getElementById('my-colors')?.textContent ?? null;
const code = () => screen.getByLabelText('Colour code') as HTMLInputElement;
const picker = () => screen.getByLabelText('Choose a colour');
const pressed = async (name: string) => (await screen.findByRole('button', { name })).getAttribute('aria-pressed');

it('changes the whole app at once, and the choice is still there after reopening', async () => {
  const app = await openApp({ path });
  expect([await pressed('Purple'), extra()]).toEqual(['true', null]);
  await app.tap('Teal');
  expect([await pressed('Teal'), await pressed('Purple'), extra()]).toEqual(['true', 'false', css('teal')]);
  expect(localStorage.getItem('pettypocket.colors')).toBe(css('teal'));
  cleanup();
  await openApp({ path });
  expect([await pressed('Teal'), extra()]).toEqual(['true', css('teal')]);
});

it('opens from Settings, right in the demo too', async () => {
  const app = await openApp({ path: '/settings' });
  await app.user.click(screen.getByRole('switch', { name: 'Demo data' }));
  await screen.findByText('Left this month');
  await app.go('Settings');
  await app.user.click(await screen.findByRole('link', { name: /^Colours.*Purple/ }));
  await screen.findByRole('heading', { name: 'Main colour' });
});

it('takes my own colour from the picker or as a code, and a wrong code changes nothing', async () => {
  const app = await openApp({ path });
  await app.tap('My colour');
  fireEvent.input(picker(), { target: { value: '#ff8800' } });
  expect([readPrefs().main, code().value]).toEqual(['#ff8800', '#ff8800']);
  await app.user.clear(code());
  await app.user.type(code(), 'not a colour');
  await app.user.tab();
  expect((await screen.findByRole('alert')).textContent).toBe('Use a code like #ff8800.');
  expect([readPrefs().main, extra()]).toEqual(['#ff8800', css('#ff8800')]);
  await app.user.clear(code());
  await app.user.type(code(), '0AF{Enter}');
  expect(screen.queryByRole('alert')).toBeNull();
  expect([readPrefs().main, code().value]).toEqual(['#00aaff', '#00aaff']);
  // Trying a theme doesn't lose it, not even after reopening.
  await app.tap('Slate');
  cleanup();
  await openApp({ path });
  expect(await pressed('Slate')).toBe('true');
  await app.tap('My colour');
  expect(readPrefs().main).toBe('#00aaff');
});

it('keeps a colour picked in another open tab', async () => {
  const app = await openApp({ path });
  localStorage.setItem('pettypocket.prefs', JSON.stringify({ ...readPrefs(), main: 'teal' }));
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'pettypocket.prefs' })));
  expect([await pressed('Teal'), extra()]).toEqual(['true', css('teal')]);
  await app.go('Settings');
  await app.tap('Dark');
  expect(readPrefs()).toMatchObject({ theme: 'dark', main: 'teal' });
});

it('resets to purple and leaves the category colours alone', async () => {
  const app = await openApp({ path, entries: [{}] });
  const reset = await screen.findByRole('button', { name: 'Back to default' }) as HTMLButtonElement;
  expect(reset.disabled).toBe(true);
  await app.tap('Pink');
  await app.tap(/^Food/);
  await app.user.click(within(await app.sheet()).getByRole('button', { name: 'Green' }));
  await app.tap('Save');
  await app.sheetGone();
  await app.user.click(reset);
  expect([readPrefs().main, extra(), localStorage.getItem('pettypocket.colors'), reset.disabled]).toEqual(['purple', null, null, true]);
  expect(await app.real.categories.get(categoryId('food'))).toMatchObject({ color: 'green' });
  await screen.findByRole('button', { name: /^Food\s*Green/ });
});

it('saves an own colour for a category, and every chart uses it', async () => {
  const app = await openApp({ path, entries: [{ amount: 3000 }, { amount: 1000, categoryId: categoryId('transport') }] });
  const before = (await app.real.categories.get(categoryId('food')))!;
  await app.tap(/^Food/);
  const sheet = within(await app.sheet());
  await app.user.clear(sheet.getByLabelText('Colour code'));
  await app.user.type(sheet.getByLabelText('Colour code'), 'oops');
  await app.tap('Save');
  // Not saved: the sheet stays open and says why.
  expect((await sheet.findByRole('alert')).textContent).toMatch(/^Use a code like/);
  expect(await app.real.categories.get(before.id)).toEqual(before);
  await app.user.clear(sheet.getByLabelText('Colour code'));
  await app.user.type(sheet.getByLabelText('Colour code'), '#FFF000');
  await app.tap('Save');
  await app.sheetGone();
  const after = (await app.real.categories.get(before.id))!;
  expect(after).toMatchObject({ color: '#fff000', name: before.name });
  expect(after.updatedAt).toBeGreaterThan(before.updatedAt);
  await screen.findByRole('button', { name: /^Food\s*#fff000/ });
  await app.go('Stats');
  const { fill, on } = categoryColor('#fff000', 'light');
  const chart = await screen.findByRole('img', { name: 'Food 75%, Transport 25%' });
  expect(chart.querySelector('path')!.getAttribute('fill')).toBe(fill);
  expect([...chart.querySelectorAll('text')].map((e) => [e.textContent, e.getAttribute('fill')])).toEqual([['75%', on], ['25%', categoryColor('blue', 'light').on]]);
});

it('saves a colour from the list after an unfinished code', async () => {
  const app = await openApp({ path, entries: [{}] });
  await app.tap(/^Food/);
  const sheet = within(await app.sheet());
  await app.user.clear(sheet.getByLabelText('Colour code'));
  await app.user.type(sheet.getByLabelText('Colour code'), 'oops');
  await app.user.click(sheet.getByRole('button', { name: 'Orange' }));
  expect([sheet.queryByRole('alert'), code().value]).toEqual([null, categoryColor('orange', 'light').fill]);
  await app.tap('Save');
  await app.sheetGone();
});

it('lets an income category have another colour from the list too', async () => {
  const app = await openApp({ path: '/settings/categories' });
  await app.tap('Income');
  await app.tap('Salary');
  await app.user.click(within(await app.sheet()).getByRole('button', { name: 'Blue' }));
  await app.tap('Save');
  await app.sheetGone();
  expect(await app.real.categories.get(categoryId('salary'))).toMatchObject({ color: 'blue' });
});

it('names the shared slice in the list, before the categories it is made of', async () => {
  await openApp({ path: '/stats', entries: ['food', 'coffee', 'transport', 'groceries', 'bills', 'shopping', 'health', 'gifts'].map((c, i) => ({ categoryId: categoryId(c), amount: 1000 - i * 100 })) });
  const links = (await screen.findAllByRole('listitem')).map((li) => within(li).getByRole('link').getAttribute('aria-label')!);
  expect(links.map((l) => l.split(',')[0])).toEqual(['Food', 'Coffee & Drinks', 'Transport', 'Groceries', 'Bills & Subs', 'Shopping', 'Smaller categories', 'Health', 'Gifts']);
  expect(links[6]).toMatch(/The 2 smallest, listed below$/);
  expect(screen.getByText('The 2 smallest, listed below')).toBeTruthy();
});
