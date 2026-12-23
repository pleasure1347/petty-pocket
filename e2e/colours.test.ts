import { it } from 'vitest';
import { checkLayout, dark, en, size, zh } from './layout';
import { button, HOME, phone } from './phone';

// Main colours that are hard to read: the text on them and next to them has to adjust.
checkLayout([
  ['usual phone, English, light, yellow', { ...size(390, 844), ...en, main: '#ffff00' }],
  ['narrow phone, 中文, dark, red', { ...size(360, 740), ...zh, ...dark, main: '#ff0000' }],
]);

it('shows the picked colour from the first paint, before the app has loaded', async ({ expect }) => {
  const { page } = await phone({ serviceWorkers: 'block' });
  const main = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--main').trim());
  expect(await main()).toBe('#6d28d9');
  await page.goto(`${HOME}#/settings/colours`);
  await button(page, 'My colour').tap();
  await page.getByLabel('Colour code').fill('#e00070');
  await expect.poll(main).toBe('#e00070');
  await page.route(/\.js$/, (route) => route.abort());
  await page.reload();
  expect(await page.locator('main').count()).toBe(0);
  expect(await main()).toBe('#e00070');
  const [bar, body] = await page.evaluate(() => [document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content, getComputedStyle(document.documentElement).getPropertyValue('--page').trim()]);
  expect(bar).toBe(body);
});

it('changes colours at once, without a transition on every element, when motion is reduced', async ({ expect }) => {
  const { page } = await phone({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => getComputedStyle(document.body).transitionDuration)).toBe('0s');
});
