import { it } from 'vitest';
import { button, phone, start, tab, type PhoneOptions } from './phone';

/** Chrome that says it's an iPhone, without vibration and with a share sheet. It shows the iPhone's own paths work, not how Safari draws them. */
const iphone: PhoneOptions = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  before: () => {
    Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true });
    Object.defineProperty(Navigator.prototype, 'share', {
      value: async ({ files }: ShareData) => {
        if (document.title === 'closed') throw new DOMException('', 'AbortError');
        document.title = `${files![0]!.name} ${(JSON.parse(await files![0]!.text()) as { app: string }).app}`;
      },
    });
  },
};

it('iPhone: says to add it to the Home Screen first, and saves without vibration', async ({ expect }) => {
  const { page, errors } = await phone(iphone);
  await page.getByText(/^On iPhone, add this to your Home Screen before you start/).waitFor();
  await start(page);
  await page.getByRole('main').getByRole('button', { name: /^Food/ }).waitFor();
  // The hidden switch that may give a tap on some iPhones is gone again.
  expect(await page.locator('input[switch]').count()).toBe(0);
  expect(errors).toEqual([]);
});

it('iPhone: a backup goes to the share sheet, and closing that saves nothing', async ({ expect }) => {
  const { page } = await phone(iphone);
  await start(page);
  await tab(page, /^Settings$/);
  await page.evaluate(() => void (document.title = 'closed'));
  await button(page, /^Save a backup file/).tap();
  await page.waitForTimeout(300);
  expect(await button(page, /^Save a backup file/).textContent()).toContain('Not saved yet');
  await page.evaluate(() => void (document.title = 'open'));
  await button(page, /^Save a backup file/).tap();
  await page.getByText('Backup saved').waitFor();
  expect(await page.title()).toBe('petty-pocket-backup-2026-12-23.json petty-pocket');
});
