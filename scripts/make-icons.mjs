// npm run icons: makes the app icons and the tab icon from assets/app-icon.jpg with the Chrome on this computer.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const picture = `data:image/jpeg;base64,${await readFile(file('assets/app-icon.jpg'), 'base64')}`;
/** `radius` rounds the corners, as a part of the size. Phones cut the corners of the last two themselves. `zoom` makes the pocket bigger. */
const icons = [['favicon.png', 64, 0.22, 1.25], ['icon-192.png', 192, 0.22, 1], ['icon-512.png', 512, 0.22, 1], ['icon-maskable-512.png', 512, 0, 1], ['apple-touch-icon.png', 180, 0, 1]];

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const [name, size, radius, zoom] of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;border-radius:${size * radius}px;background:url(${picture}) center/${zoom * 100}%"></div>`);
  await page.evaluate(async (src) => { const image = new Image(); image.src = src; await image.decode(); }, picture);
  await page.screenshot({ path: file(`public/${name}`), omitBackground: true });
}
await browser.close();
console.log(`${icons.length} icons written to public/`);
