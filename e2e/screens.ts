import type { Page } from 'playwright-core';
import { button, tab } from './phone';

/**
 * Walks through every screen, sheet and message of the app, in English or 中文, and stops at each one.
 * `at` is called with the name of the screen that is open.
 */
export async function visitAll(page: Page, at: (name: string) => Promise<void>): Promise<void> {
  const main = page.getByRole('main');
  const startMain = await page.evaluate(() => (JSON.parse(localStorage.getItem('pettypocket.prefs') ?? '{}') as { main?: string }).main ?? 'purple');
  const sheet = page.getByRole('dialog');
  const tap = (name: RegExp) => button(page, name).first().tap();
  const inSheet = (name: RegExp) => sheet.getByRole('button', { name }).first().tap();
  const gone = () => sheet.waitFor({ state: 'detached' });
  const close = async () => { await page.keyboard.press('Escape'); await gone(); };
  const keys = async (text: string) => { for (const key of text) await button(page, key).tap(); };
  const scrollDown = (target = main) => target.evaluate((e) => { const box = [e, ...e.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)); box?.scrollTo(0, 1e6); });
  const note = () => sheet.getByRole('textbox', { name: /^(Note|备注)$/ });

  // First open
  await button(page, /my first expense|第一笔/).waitFor();
  await at('welcome');
  await tap(/my first expense|第一笔/);
  await sheet.waitFor();
  await at('first entry');
  await keys('1234567.89');
  await at('long amount');
  await inSheet(/^(Food|餐饮)$/);
  await inSheet(/^(Save|保存)$/);
  await button(page, /^(Not now|以后再说)$/).waitFor();
  await at('budget step');
  await keys('1200');
  await tap(/^(Set budget|设定预算)$/);
  await button(page, /^(No, skip|没有，跳过)$/).waitFor();
  await at('earlier step');
  await tap(/^(No, skip|没有，跳过)$/);
  for (const card of [1, 2, 3, 4]) {
    await page.getByRole('img', { name: new RegExp(`^(Card ${card} of|第 ${card} 张)`) }).waitFor();
    await at(`tour ${card}`);
    await inSheet(/^(Next|Start|下一步|开始使用)$/);
  }
  await gone();
  await at('home far over budget');

  // Settings with real data
  await tab(page, /^(Settings|设置)$/);
  await at('settings');
  await scrollDown();
  await at('settings end');
  await tap(/^(Clear all data|清除所有数据)$/);
  await sheet.waitFor();
  await at('clear all');
  await close();
  await tap(/^(Monthly budget|每月预算)/);
  await sheet.waitFor();
  await at('budget');
  await close();
  await page.getByRole('link', { name: /^(Recurring costs|固定支出)/ }).tap();
  await at('no recurring costs');

  // The demo
  await tab(page, /^(Settings|设置)$/);
  await page.getByRole('switch').tap();
  await page.getByText(/^(Left this month|本月还剩)$/).waitFor();
  await at('home');
  await scrollDown();
  await at('home end');
  await tap(/^(You can spend|每天可以花)/);
  await sheet.waitFor();
  await at('how it is worked out');
  await close();
  await tap(/^(Savings|储蓄)/);
  await sheet.waitFor();
  await at('savings');
  await close();
  await tap(/^(December 2026|2026年12月)$/);
  await sheet.waitFor();
  await at('month picker');
  await inSheet(/^(October 2026|2026年10月)/);
  await gone();
  await at('home, a month over budget');
  await tap(/^(October 2026|2026年10月)$/);
  await inSheet(/^(December 2026|2026年12月)/);
  await gone();

  // Entry form
  await tap(/^(Add|记一笔)$/);
  await sheet.waitFor();
  await inSheet(/^(Save|保存)$/);
  await at('something missing');
  await keys('18.90');
  await inSheet(/Coffee|咖啡/);
  await inSheet(/^AA/);
  await note().fill('Teh ais and roti canai with everyone');
  await at('add, filled in');
  await inSheet(/^(Payment method|付款方式)/);
  await at('add, payment methods');
  await inSheet(/^(Income|收入)$/);
  await at('add income');
  await inSheet(/^(Transfer|转账)$/);
  await at('add transfer');
  await inSheet(/^(With a friend|和朋友)$/);
  await at('add repayment');
  await close();
  await tap(/^Spotify/);
  await sheet.waitFor();
  await at('confirm with changes');
  await close();
  await tap(/^(Confirm Spotify|确认 Spotify)$/);
  await button(page, /^(Undo|撤销)$/).waitFor();
  await at('message with undo');

  // Entries
  await tab(page, /^(Entries|记录)$/);
  await main.getByRole('region').first().waitFor();
  await at('entries');
  await main.getByRole('button', { name: /^(Steamboat|火锅)/ }).first().tap();
  await sheet.waitFor();
  await at('edit');
  await close();
  for (const [name, title] of [['filter category', /^(Category|类别)$/], ['filter amount', /^(Amount|金额)$/], ['filter date', /^(Date|日期)$/], ['filter type', /^(Type|类型)$/]] as const) {
    await tap(title);
    await sheet.waitFor();
    if (name === 'filter date') await sheet.getByRole('radio').last().tap();
    if (name === 'filter category') { await sheet.getByRole('checkbox', { name: /Coffee|咖啡/ }).tap(); await sheet.getByRole('checkbox', { name: /^(Food|餐饮)$/ }).tap(); }
    if (name === 'filter amount') await sheet.getByRole('textbox').first().fill('5');
    await at(name);
    await inSheet(/^(Done|完成)$/);
    await gone();
  }
  await at('entries, filtered');
  await tap(/^(Transfers|转账)$/);
  await at('transfers');

  // Stats
  await tab(page, /^(Stats|统计)$/);
  await at('stats');
  await scrollDown();
  await at('stats end');

  // Colours
  const code = main.getByLabel(/^(Colour code|颜色代码)$/);
  await tab(page, /^(Settings|设置)$/);
  await page.getByRole('link', { name: /^(Colours|颜色)/ }).tap();
  await main.getByRole('heading', { name: /^(Main colour|主色)$/ }).waitFor();
  await at('colours');
  await tap(/^(My colour|我的颜色)$/);
  await code.fill('#12');
  await code.blur();
  await page.getByRole('alert').waitFor();
  await at('colours, own colour');
  await code.fill('#777777');
  await at('colours, plain grey');
  await scrollDown();
  await at('colours end');
  await tap(/^(Salary|工资)/);
  await sheet.waitFor();
  await sheet.getByLabel(/^(Colour code|颜色代码)$/).fill('#ffff00');
  await at('category colour');
  await inSheet(/^(Save|保存)$/);
  await gone();
  // Back to the colour this walk started with.
  if (startMain.startsWith('#')) await code.fill(startMain);
  else await tap(/^(Back to default|恢复默认)$/);

  // Lists in Settings
  const settings = async (name: RegExp) => { await tab(page, /^(Settings|设置)$/); await page.getByRole('link', { name }).tap(); };
  await settings(/^(Categories|类别)/);
  await at('categories');
  await tap(/^(Accommodation|住宿)$/);
  await sheet.waitFor();
  await at('edit category');
  await scrollDown(sheet);
  await at('edit category end');
  await inSheet(/^(Remove|移除)$/);
  await gone();
  await scrollDown();
  await at('categories with a removed one');
  await settings(/^(Payment methods|付款方式)/);
  await at('payment methods');
  await tap(/^(Add a payment method|添加付款方式)$/);
  await sheet.waitFor();
  await inSheet(/^(Save|保存)$/);
  await at('new payment method, name missing');
  await close();
  await settings(/^(Recurring costs|固定支出)/);
  await at('recurring costs');
  await tap(/^(Room rent|房租)/);
  await sheet.waitFor();
  await at('edit recurring cost');
  await scrollDown(sheet);
  await at('edit recurring cost end');
  await close();
}
