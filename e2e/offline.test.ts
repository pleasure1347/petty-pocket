import { readFile } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { it, type ExpectStatic } from 'vitest';
import { button, phone, start, tab } from './phone';

/** Waits until every font piece the page has used is stored on the device. */
const fontsKept = (page: Page, expect: ExpectStatic) =>
  expect.poll(() => page.evaluate(async () => {
    if (!navigator.serviceWorker.controller) return 'the offline helper is not running yet';
    const used = performance.getEntriesByType('resource').map((r) => r.name).filter((url) => url.endsWith('.woff2'));
    const kept = await Promise.all(used.map((url) => caches.match(url)));
    return used.length > 1 && kept.every(Boolean);
  }), { timeout: 15_000 }).toBe(true);

it('opens and saves entries without internet, and keeps them after a reload', async ({ expect }) => {
  const { page, context, errors } = await phone({ realTime: true });
  await start(page);
  await fontsKept(page, expect);
  await context.setOffline(true);
  await page.reload();
  await page.getByText('Spent this month').waitFor();
  await button(page, 'Add').tap();
  await button(page, '8').tap();
  await button(page, 'Transport').tap();
  await button(page, 'Save').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.reload();
  await page.getByRole('main').getByText('13').first().waitFor();
  // The app's own font works offline too.
  expect(await page.evaluate(async () => (await document.fonts.load("16px 'IBM Plex Sans Variable'")).length)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

it('keeps the Chinese letters it has used for offline', async ({ expect }) => {
  const { page, context } = await phone({ realTime: true, locale: 'zh-CN' });
  await page.getByText('填金额、选类别就够了。').waitFor();
  await fontsKept(page, expect);
  await context.setOffline(true);
  await page.reload();
  await page.getByText('填金额、选类别就够了。').waitFor();
  expect(await page.evaluate(async () => (await document.fonts.load("500 16px 'Noto Sans SC Variable'", '填金额')).length)).toBeGreaterThan(0);
});

it('saves a backup file that brings everything back after clearing', async ({ expect }) => {
  const { page } = await phone();
  await start(page);
  await tab(page, /^Settings$/);
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, /^Save a backup file/).tap()]);
  expect(download.suggestedFilename()).toBe('petty-pocket-backup-2026-12-23.json');
  const file = await readFile(await download.path(), 'utf8');
  await button(page, 'Clear all data').tap();
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await page.getByRole('dialog').getByRole('button', { name: 'Clear all data' }).tap();
  await button(page, /^Log my first expense/).waitFor();
  await page.getByTestId('restore-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await button(page, 'Restore').last().tap();
  await page.getByText('Spent this month').waitFor();
  await page.getByRole('main').getByRole('button', { name: /^Food/ }).waitFor();
});

it('installs as an app: the manifest and its icons are complete', async ({ expect }) => {
  const { page } = await phone({ realTime: true });
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = (await session.send('Page.getInstallabilityErrors')) as { installabilityErrors: { errorId: string }[] };
  // Chrome never offers to install in a private window, which is what tests run in.
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
});
