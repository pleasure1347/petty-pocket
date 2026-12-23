import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from 'playwright-core';
import { afterAll, beforeAll } from 'vitest';
import { PORT } from './server';

export const HOME = `http://localhost:${PORT}/`;
/** The mockups' day, so the demo shows the same numbers. */
export const NOW = new Date('2026-12-23T10:00:00');
let browser: Browser;
beforeAll(async () => void (browser = await chromium.launch({ channel: 'chrome' })));
afterAll(() => browser?.close());

export interface PhoneOptions extends BrowserContextOptions {
  text?: number;
  /** The main colour, as it's stored. */
  main?: string;
  /** Uses the real clock. The offline helper needs that. */
  realTime?: boolean;
  /** Another copy of the app. */
  url?: string;
  /** Runs in the page before the app does. */
  before?: () => void;
}
export interface Phone {
  page: Page;
  context: BrowserContext;
  /** Everything the page complained about, and every request it made to another website. */
  errors: string[];
}

/** A phone of its own, with nothing stored. */
export async function phone({ text = 1, main = 'purple', realTime = false, url = HOME, before, ...options }: PhoneOptions = {}): Promise<Phone> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'en-GB', reducedMotion: 'reduce', ...options });
  await context.addInitScript((prefs) => { if (!localStorage.getItem('pettypocket.prefs')) localStorage.setItem('pettypocket.prefs', JSON.stringify(prefs)); }, { text, main });
  if (before) await context.addInitScript(before);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  context.on('request', (r) => { if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) errors.push(`asked another website: ${r.url()}`); });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  if (!realTime) await page.clock.setFixedTime(NOW);
  await page.goto(url);
  await page.locator('main').waitFor();
  return { page, context, errors };
}

/** A text has to match the whole label, a pattern any part of it. */
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
export async function demo(page: Page): Promise<void> {
  await button(page, /demo data|示范数据/).tap();
  await page.getByRole('navigation').waitFor();
}
export const tab = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).tap();
/** Logs the first expense and skips the other first-open steps. */
export async function start(page: Page): Promise<void> {
  await button(page, /^Log my first expense/).tap();
  await button(page, '5').tap();
  await button(page, 'Food').tap();
  await button(page, 'Save').tap();
  await button(page, 'Not now').tap();
  await button(page, 'Skip').tap();
  await page.getByRole('navigation').waitFor();
}
/** A finger that drags from one point to another, through Chrome's own touch handling. */
export async function drag(page: Page, from: [number, number], to: [number, number], steps = 12): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const point = (part: number) => [{ x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
  for (let i = 1; i <= steps; i++) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i / steps) });
    await page.waitForTimeout(12);
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}
/** The middle of something on the page, once it has stopped moving. */
export async function middle(locator: Locator): Promise<[number, number]> {
  await locator.waitFor();
  for (let last = ''; ; ) {
    const box = (await locator.boundingBox())!;
    if (JSON.stringify(box) === last) return [box.x + box.width / 2, box.y + box.height / 2];
    last = JSON.stringify(box);
    await locator.page().waitForTimeout(40);
  }
}
