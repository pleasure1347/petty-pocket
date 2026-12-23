import { it } from 'vitest';
import { button, demo, drag, middle, phone, start, tab } from './phone';

it('swipes: a short one shows Delete, a long one deletes, undo brings it back', async ({ expect }) => {
  const { page, errors } = await phone();
  await demo(page);
  await tab(page, /^Entries$/);
  const mixue = button(page, /^Mixue/).first();
  const [, y] = await middle(mixue);
  await drag(page, [300, y], [215, y]);
  await button(page, 'Delete').waitFor();
  expect(await page.getByRole('dialog').count()).toBe(0);
  // A tap on the open row closes it and doesn't open the entry.
  await page.touchscreen.tap(60, y);
  await button(page, 'Delete').waitFor({ state: 'detached' });
  expect(await page.getByRole('dialog').count()).toBe(0);

  await page.getByText('66 entries').waitFor();
  await drag(page, [350, y], [40, y]);
  await page.getByText('65 entries').waitFor();
  await button(page, 'Undo').tap();
  await page.getByText('66 entries').waitFor();
  await mixue.waitFor();
  expect(errors).toEqual([]);
});

it('a vertical drag that starts on an entry is left to the browser for scrolling', async ({ expect }) => {
  const { page } = await phone();
  await demo(page);
  await tab(page, /^Entries$/);
  const mixue = button(page, /^Mixue/).first();
  const [x, y] = await middle(mixue);
  // Chrome without a window doesn't scroll by touch, so this checks what decides it: the row only claims sideways moves.
  expect(await mixue.evaluate((e) => getComputedStyle(e.parentElement!).touchAction)).toBe('pan-y');
  await drag(page, [x, y], [x - 5, y - 200]);
  expect((await middle(mixue))[0]).toBe(x);
  expect(await button(page, 'Delete').count()).toBe(0);
  await page.getByText('66 entries').waitFor();
  expect(await page.getByRole('dialog').count()).toBe(0);
});

it('typing fast with two thumbs loses no digit', async ({ expect }) => {
  const { page } = await phone();
  await demo(page);
  await button(page, 'Add').tap();
  const session = await page.context().newCDPSession(page);
  const [one, two] = [await middle(button(page, '1')), await middle(button(page, '3'))];
  const at = ([x, y]: readonly [number, number], id: number) => ({ x, y, id });
  // The second thumb lands before the first one lifts.
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(one, 0)] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(one, 0), at(two, 1)] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [at(two, 1)] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.getByRole('group', { name: 'Amount' }).textContent()).toBe('RM\u00a013');
});

it('the phone’s Back button closes the open sheet first, then goes back a page', async () => {
  const { page } = await phone();
  await demo(page);
  await tab(page, /^Entries$/);
  await button(page, /^Mixue/).first().tap();
  await page.getByRole('dialog').waitFor();
  await page.goBack();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByText('66 entries').waitFor();
  await button(page, 'Category').tap();
  await page.getByRole('dialog').waitFor();
  await page.goBack();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  // Back goes to Home, however many tabs were opened in between.
  await tab(page, /^Stats$/);
  await tab(page, /^Settings$/);
  await page.goBack();
  await page.getByText('Left this month').waitFor();
  // Forward brings a closed sheet back, and it can be closed again.
  await button(page, 'December 2026').tap();
  await button(page, 'Close').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.goForward();
  await button(page, 'Close').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
});

it('a sheet with a text field stands on top of the phone’s keyboard', async ({ expect }) => {
  const { page } = await phone();
  await start(page);
  await tab(page, /^Settings$/);
  await button(page, 'Clear all data').tap();
  const bottom = () => page.getByRole('dialog').evaluate((e) => Math.round(e.getBoundingClientRect().bottom));
  await expect.poll(bottom).toBe(844);
  // Chrome on a computer has no such keyboard, so this pretends one of 300 px opened.
  const keyboard = (height: number) => page.evaluate((h) => {
    Object.defineProperty(visualViewport!, 'height', { configurable: true, get: () => innerHeight - h });
    visualViewport!.dispatchEvent(new Event('resize'));
  }, height);
  await keyboard(300);
  await expect.poll(bottom).toBe(544);
  await keyboard(0);
  await expect.poll(bottom).toBe(844);
});

it('picks a date with the phone’s own date picker', async () => {
  const { page } = await phone();
  await demo(page);
  await button(page, 'Add').tap();
  await button(page, '7').tap();
  await page.getByLabel('Date').fill('2026-12-02');
  await page.getByText('Wed 2 Dec').waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Food' }).tap();
  await button(page, 'Save').tap();
  await tab(page, /^Entries$/);
  await page.getByRole('region', { name: 'Wed 2 Dec' }).getByRole('button', { name: /−RM\s7\.00/ }).waitFor();
});

it('a second entry right after the first: the message never covers the number pad', async ({ expect }) => {
  const { page } = await phone({ viewport: { width: 375, height: 667 } });
  await demo(page);
  for (const [key, category] of [['5', 'Food'], ['8', 'Transport']] as const) {
    await button(page, 'Add').tap();
    // Taps land where a finger would, so anything on top of a key makes this fail.
    await button(page, key).tap();
    await page.getByRole('dialog').getByRole('button', { name: category }).tap();
    await button(page, 'Save').tap();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
  }
  await expect.poll(() => button(page, 'Undo').count()).toBe(2);
});

it('a new filter shows its results from the top', async ({ expect }) => {
  const { page } = await phone();
  await demo(page);
  await tab(page, /^Entries$/);
  const scrolled = () => page.getByRole('main').evaluate((e) => Math.round(e.scrollTop));
  await page.getByRole('region').nth(8).waitFor();
  await page.getByRole('main').evaluate((e) => e.scrollTo(0, 400));
  expect(await scrolled()).toBe(400);
  await button(page, 'Type').tap();
  await page.getByRole('radio', { name: 'Expense' }).tap();
  await button(page, 'Done').tap();
  await expect.poll(scrolled).toBe(0);
});

it('a note gets a whole line once it is tapped, so all of it can be read', async ({ expect }) => {
  const { page } = await phone({ viewport: { width: 360, height: 740 } });
  await demo(page);
  await button(page, 'Add').tap();
  const note = page.getByRole('textbox', { name: 'Note' });
  const room = () => note.evaluate((e) => e.clientWidth);
  expect(await room()).toBeLessThan(100);
  await note.tap();
  await page.keyboard.type('Teh ais and roti canai with Aina');
  expect(await room()).toBeGreaterThan(280);
  expect(await note.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  // Leaving the field moves nothing, so the next tap lands where it was aimed.
  const before = await button(page, 'Food').boundingBox();
  await button(page, 'Food').tap();
  expect(await button(page, 'Food').boundingBox()).toEqual(before);
  expect(await button(page, 'Food').getAttribute('aria-pressed')).toBe('true');
});
