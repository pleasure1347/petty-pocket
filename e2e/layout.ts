import { mkdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { phone, type PhoneOptions } from './phone';
import { problems } from './problems';
import { visitAll } from './screens';

export const size = (width: number, height: number): PhoneOptions => ({ viewport: { width, height } });
export const [en, zh] = [{ locale: 'en-GB' }, { locale: 'zh-CN' }];
export const dark: PhoneOptions = { colorScheme: 'dark' };

/** Set SHOTS to a folder to also save a picture of every screen. */
const shots = process.env.SHOTS;
/**
 * On a 360 px phone the longest category together with the longest payment method is a few pixels too wide for the
 * small line under an entry. Its name and amount still show in full.
 */
const accepted = /^entries: shortened: Accommodation, Bank Transfer$/;

export function checkLayout(setups: [name: string, options: PhoneOptions][]): void {
  it.each(setups)('every screen is readable and tappable: %s', async (name, options) => {
    const { page, errors } = await phone(options);
    const found: string[] = [];
    let n = 0;
    await visitAll(page, async (screen) => {
      // Looks once everything stands still. With eight phones at once a sheet can take a while to finish fading in.
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
      });
      n++;
      if (shots) {
        mkdirSync(`${shots}/${name}`, { recursive: true });
        await page.screenshot({ path: `${shots}/${name}/${String(n).padStart(2, '0')} ${screen}.png` });
      }
      for (const problem of await problems(page)) found.push(`${screen}: ${problem}`);
    });
    expect(found.filter((f) => !accepted.test(f))).toEqual([]);
    expect(errors).toEqual([]);
  }, 90_000);
}
