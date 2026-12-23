import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { it } from 'vitest';
import { button, phone, start } from './phone';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

it('offers a new version, and switches only when asked', async ({ expect, onTestFinished }) => {
  // A copy of the app that this test can change.
  const folder = await mkdtemp(join(tmpdir(), 'petty-pocket-'));
  await cp('dist', folder, { recursive: true });
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const file = pathname === '/' ? 'index.html' : pathname;
    readFile(join(folder, file)).then(
      (body) => response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body),
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  onTestFinished(async () => {
    server.closeAllConnections();
    server.close();
    await rm(folder, { recursive: true, force: true });
  });

  const { page, errors } = await phone({ realTime: true, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` });
  await start(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  /** Puts a newer version online: the same app with another title. */
  const release = async (title: string) => {
    const [html, helper] = await Promise.all([readFile(join(folder, 'index.html'), 'utf8'), readFile(join(folder, 'sw.js'), 'utf8')]);
    await writeFile(join(folder, 'index.html'), html.replace(/<title>[^<]+/, `<title>${title}`));
    await writeFile(join(folder, 'sw.js'), helper.replace(/(url:"index\.html",revision:")[^"]+/, `$1${title}`));
    await page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())!.waiting));
  };

  // On the very first day, while an entry is half typed. The form stays as it is; the message comes once it's closed.
  await button(page, 'Add').tap();
  await button(page, '7').tap();
  await release('Version 2');
  await button(page, 'Transport').tap();
  await button(page, 'Save').tap();
  await page.getByText('A new version is ready').waitFor();
  expect(await page.title()).toBe('Petty Pocket');
  await button(page, 'Update').tap();
  await page.waitForFunction(() => document.title === 'Version 2');
  await page.getByRole('main').getByRole('button', { name: /^Transport/ }).waitFor();

  // And on any later day, when the app was opened from the device.
  await release('Version 3');
  await button(page, 'Update').tap();
  await page.waitForFunction(() => document.title === 'Version 3');
  await page.getByRole('main').getByRole('button', { name: /^Transport/ }).waitFor();
  expect(errors).toEqual([]);
});
