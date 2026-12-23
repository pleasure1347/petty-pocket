import { it } from 'vitest';
import { button, HOME, phone } from './phone';

const pc = { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false };

it('a whole entry with the keyboard only', async ({ expect }) => {
  const { page, errors } = await phone(pc);
  await button(page, /demo data/).click();
  await page.getByText('Left this month').waitFor();
  await page.goto(`${HOME}#/add`);
  await page.getByRole('dialog').waitFor();
  await page.keyboard.type('18.90');
  await page.getByRole('textbox', { name: 'Note' }).focus();
  await page.keyboard.type('Badminton court');
  await button(page, 'Entertainment').focus();
  await page.keyboard.press('Space');
  await page.getByRole('textbox', { name: 'Note' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await button(page, /^Badminton court.*18\.90/).waitFor();
  expect(errors).toEqual([]);
});

it('Tab stays inside an open sheet, and focus goes back to where it was', async ({ expect }) => {
  const { page } = await phone(pc);
  await button(page, /demo data/).click();
  const month = button(page, 'December 2026');
  await month.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || document.querySelector('[role=dialog]')!.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await expect.poll(() => month.evaluate((e) => e === document.activeElement)).toBe(true);
});

it('two windows show the same data', async () => {
  const { page, context } = await phone(pc);
  const other = await context.newPage();
  await other.goto(HOME);
  await button(other, /^Log my first expense/).waitFor();
  await button(page, /^Log my first expense/).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.type('5');
  await button(page, 'Food').click();
  await button(page, 'Save').click();
  await other.getByText('What’s your budget for a month?').waitFor();
});
