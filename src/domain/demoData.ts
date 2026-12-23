import { addDays, addMonths, dayInMonth, dayOf, daysIn, monthOf, type DateStr, type MonthStr } from './dates';
import { accountId, budgetId, categoryId, defaultAccounts, defaultCategories } from './defaults';
import { idFrom } from './ids';
import { confirmedId } from './recurring';
import type { Recurring, Snapshot, Transaction } from './types';

/** One made-up student in Malaysia. None of this is real: three full months plus the current one so far. */
type Line = [day: number, en: string, zh: string, category: string, account: string, sen: number];

const MONTH: Line[] = [
  [1, 'Nasi lemak', '椰浆饭', 'food', 'cash', 550], [1, 'LRT to campus', '轻快铁去学校', 'transport', 'tng', 280],
  [2, 'Chicken rice', '鸡饭', 'food', 'tng', 950], [2, 'Kopi ais', '冰咖啡', 'coffee', 'cash', 350],
  [3, 'Mee goreng mamak', '嘛嘛炒面', 'food', 'cash', 800], [3, 'Tom yam soup', '东炎汤', 'food', 'tng', 1400], [3, 'LRT', '轻快铁', 'transport', 'tng', 560],
  [4, 'Banana leaf lunch', '香蕉叶饭', 'food', 'tng', 1450], [4, 'Grab home', 'Grab 回家', 'transport', 'tng', 1300],
  [5, 'Weekly groceries', '一周的菜', 'groceries', 'card', 3870], [5, 'Roti canai', '印度煎饼', 'food', 'cash', 450], [5, 'Iced matcha', '冰抹茶', 'coffee', 'tng', 850],
  [6, 'Dim sum', '点心', 'food', 'card', 2280],
  [7, 'Economy rice', '杂菜饭', 'food', 'tng', 850], [7, 'LRT', '轻快铁', 'transport', 'tng', 560], [7, 'Latte', '拿铁', 'coffee', 'tng', 990],
  [8, 'Chicken chop', '鸡扒', 'food', 'tng', 1390], [8, 'Roti canai', '印度煎饼', 'food', 'cash', 400],
  [9, 'Wantan mee', '云吞面', 'food', 'cash', 850], [9, 'LRT', '轻快铁', 'transport', 'tng', 560],
  [10, 'Nasi kandar', '扁担饭', 'food', 'tng', 1200], [10, 'Sushi set', '寿司套餐', 'food', 'card', 1890], [10, 'Teh tarik', '拉茶', 'coffee', 'cash', 280],
  [11, 'Ramly burger', 'Ramly 汉堡', 'food', 'cash', 900], [11, 'Grab', 'Grab', 'transport', 'tng', 1650], [11, 'Movie ticket', '电影票', 'entertainment', 'card', 1800],
  [12, 'Petrol share', '分摊油费', 'transport', 'cash', 2000], [12, 'Laksa', '叻沙', 'food', 'cash', 1050], [12, 'Kopi ais', '冰咖啡', 'coffee', 'cash', 500],
  [13, 'Groceries', '买菜', 'groceries', 'card', 2790], [13, 'Tau foo fah', '豆腐花', 'food', 'cash', 400],
  [14, 'Economy rice', '杂菜饭', 'food', 'tng', 800], [14, 'LRT', '轻快铁', 'transport', 'tng', 560], [14, 'Kopi', '咖啡', 'coffee', 'cash', 350],
  [15, 'Sandwich', '三明治', 'food', 'card', 1590], [15, 'Maggi goreng', '炒快熟面', 'food', 'cash', 850],
  [16, 'Phone case', '手机壳', 'shopping', 'tng', 1730], [16, 'Pan mee', '板面', 'food', 'cash', 950], [16, 'Bus to town', '巴士去市区', 'transport', 'tng', 450],
  [17, 'LRT', '轻快铁', 'transport', 'tng', 560], [17, 'Chicken rice', '鸡饭', 'food', 'tng', 950], [17, 'Latte', '拿铁', 'coffee', 'tng', 990], [17, 'Curry puff', '咖喱角', 'food', 'cash', 400],
  [18, 'Grab', 'Grab', 'transport', 'tng', 1840], [18, 'Korean fried chicken', '韩式炸鸡', 'food', 'card', 2490], [18, 'Board game cafe', '桌游咖啡馆', 'entertainment', 'tng', 1200],
  [19, 'Parking', '停车费', 'transport', 'cash', 300],
  [20, 'Groceries', '买菜', 'groceries', 'tng', 2570], [20, 'T-shirt', 'T 恤', 'shopping', 'card', 2790], [20, 'Bubble tea', '珍珠奶茶', 'coffee', 'tng', 1190],
  [21, 'Economy rice', '杂菜饭', 'food', 'tng', 850], [21, 'LRT', '轻快铁', 'transport', 'tng', 560], [21, 'Kopi', '咖啡', 'coffee', 'cash', 350], [21, 'Claypot chicken rice', '瓦煲鸡饭', 'food', 'tng', 1250],
  [22, 'Nasi lemak ayam', '炸鸡椰浆饭', 'food', 'cash', 1150], [22, 'Grab', 'Grab', 'transport', 'tng', 1400],
  [23, 'LRT', '轻快铁', 'transport', 'tng', 280], [23, 'Chicken rice', '鸡饭', 'food', 'tng', 950], [23, 'Mixue', '蜜雪冰城', 'coffee', 'tng', 600],
  [24, 'Nasi goreng kampung', '甘榜炒饭', 'food', 'cash', 900], [24, 'LRT', '轻快铁', 'transport', 'tng', 560],
  [25, 'Weekly groceries', '一周的菜', 'groceries', 'card', 3420], [25, 'Iced lemon tea', '冰柠檬茶', 'coffee', 'cash', 350],
  [26, 'Satay', '沙爹', 'food', 'cash', 1600], [26, 'Grab', 'Grab', 'transport', 'tng', 1520],
  [27, 'Char kuey teow', '炒粿条', 'food', 'cash', 950], [27, 'Stationery', '文具', 'education', 'tng', 1260],
  [28, 'Economy rice', '杂菜饭', 'food', 'tng', 850], [28, 'Kopi ais', '冰咖啡', 'coffee', 'cash', 350],
  [29, 'Fish ball noodles', '鱼丸面', 'food', 'cash', 850], [29, 'Iced latte', '冰拿铁', 'coffee', 'tng', 880],
  [30, 'Nasi padang', '巴东饭', 'food', 'tng', 1350], [30, 'LRT', '轻快铁', 'transport', 'tng', 560],
  [31, 'Chicken rice', '鸡饭', 'food', 'tng', 950],
];
/** What made each earlier month different: one, two and three months ago. */
const EXTRAS: Line[][] = [
  [[14, 'Birthday gift', '生日礼物', 'gifts', 'card', 4890], [19, 'Haircut', '理发', 'care', 'cash', 2500]],
  [[9, 'Reference book', '参考书', 'education', 'card', 5600], [13, 'Sneakers', '运动鞋', 'shopping', 'card', 23900], [17, 'Clinic visit', '看诊', 'health', 'card', 3800]],
  [[8, 'Haircut', '理发', 'care', 'cash', 2500], [20, 'Concert ticket', '演唱会门票', 'entertainment', 'card', 8800]],
];
const ELECTRICITY = [5000, 4760, 5120, 4680];
const PAST_MONTHS = 3;
export const DEMO_BUDGET = 165000;

export function demoData(today: DateStr, lang: 'en' | 'zh'): Snapshot {
  const thisMonth = monthOf(today);
  const first = addMonths(thisMonth, -PAST_MONTHS);
  const say = (en: string, zh: string) => (lang === 'zh' ? zh : en);
  const transactions: Transaction[] = [];
  const perDay = new Map<DateStr, number>();

  const add = (date: DateStr, fields: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'note'>) => {
    if (date > today) return;
    const nth = perDay.get(date) ?? 0;
    perDay.set(date, nth + 1);
    const at = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, dayOf(date)).getTime() + nth * 60_000;
    transactions.push({
      id: idFrom(`demo|${date}|${nth}`), date, categoryId: null, accountId: null, toAccountId: null, person: '', direction: null,
      aaPending: false, oneOff: false, recurringId: null, recurringPeriod: null, createdAt: at, updatedAt: at, deleted: 0, ...fields,
    });
  };

  const template = (key: string, name: string, category: string, amount: number, day: number): Recurring => ({
    id: idFrom(`demo|recurring|${key}`), name, amount, categoryId: categoryId(category), accountId: accountId('bank'), day,
    startDate: dayInMonth(first, 1), skipped: [], createdAt: day, updatedAt: 1, deleted: 0,
  });
  const recurring = [
    template('rent', say('Room rent', '房租'), 'accommodation', 45000, 1),
    template('wifi', say('Wi-Fi share', '分摊 Wi-Fi'), 'bills', 4500, 5),
    template('electricity', say('Electricity share', '分摊电费'), 'bills', 5000, 12),
    template('phone', say('Phone plan', '手机配套'), 'bills', 3500, 28),
    // Always due today, so there is something to confirm.
    template('spotify', 'Spotify', 'bills', 1590, dayOf(today)),
  ];

  // A small repeatable random generator, so the demo looks the same each time.
  let seed = 20261223;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  for (let ago = PAST_MONTHS; ago >= 0; ago--) {
    const month: MonthStr = addMonths(thisMonth, -ago);
    const lines = MONTH.filter(([day]) => day <= daysIn(month)).concat(EXTRAS[ago - 1] ?? []);
    const varied = lines.flatMap<Line>(([day, en, zh, category, account, sen]) => {
      if (ago === 0) return [[day, en, zh, category, account, sen]];
      const skip = random() < 0.07;
      const amount = category === 'transport' ? sen : Math.round((sen * (0.9 + random() * 0.22)) / 10) * 10;
      return skip ? [] : [[Math.min(daysIn(month), Math.max(1, day + Math.floor(random() * 3) - 1)), en, zh, category, account, amount]];
    });

    for (const item of recurring) {
      const date = dayInMonth(month, item.day);
      if (date >= today) continue; // still waiting for a tap
      add(date, {
        id: confirmedId(item.id, month), type: 'expense', note: item.name, categoryId: item.categoryId, accountId: item.accountId,
        amount: item.day === 12 ? ELECTRICITY[ago]! : item.amount, recurringId: item.id, recurringPeriod: month,
      });
    }
    for (const [day, en, zh, category, account, sen] of varied.sort((a, b) => a[0] - b[0])) {
      add(dayInMonth(month, day), {
        type: 'expense', note: say(en, zh), categoryId: categoryId(category), accountId: accountId(account), amount: sen, oneOff: en === 'Sneakers',
      });
    }
    const got = (day: number, category: string, note: string, sen: number) =>
      add(dayInMonth(month, day), { type: 'income', note, categoryId: categoryId(category), accountId: accountId('bank'), amount: sen });
    got(1, 'allowance', say('Allowance', '生活费'), 80000);
    got(12, 'side', say('Tuition class', '补习'), 31200 + ago * 4000);
    got(22, 'allowance', say('Allowance', '生活费'), 30000);

    const move = (day: number, to: string, note: string, sen: number) =>
      add(dayInMonth(month, day), { type: 'transfer', note, accountId: accountId('bank'), toAccountId: accountId(to), amount: sen });
    move(2, 'tng', say('Reload', '充值'), 10000);
    move(10, 'cash', say('Cash withdrawal', '取现金'), 5000);
    move(17, 'tng', say('Reload', '充值'), 10000);
    const friend = (day: number, person: string, direction: 'in' | 'out', note: string, sen: number) =>
      add(dayInMonth(month, day), { type: 'repayment', person, direction, note, accountId: accountId('tng'), amount: sen });
    friend(8, 'Aisyah', 'in', say('Movie', '电影'), 1800);
    friend(14, 'Wei Jie', 'out', say('Petrol', '油费'), 2200);
    friend(21, 'Kavin', 'in', say('Dim sum', '点心'), 1140);
  }

  add(addDays(today, -4), {
    type: 'expense', note: say('Steamboat dinner', '火锅聚餐'), categoryId: categoryId('food'), accountId: accountId('card'), amount: 9600, aaPending: true,
  });

  return {
    transactions,
    categories: defaultCategories(),
    accounts: defaultAccounts(),
    budgets: [{ id: budgetId(first), month: first, amount: DEMO_BUDGET, updatedAt: 1, deleted: 0 }],
    recurring,
    settings: [
      { key: 'startedOn', value: dayInMonth(first, 1), updatedAt: 1 },
      { key: 'setup', value: 'done', updatedAt: 1 },
      { key: 'lastAccount', value: { expense: accountId('tng'), income: accountId('bank'), transfer: accountId('bank'), repayment: accountId('tng') }, updatedAt: 1 },
      { key: 'lastToAccount', value: accountId('tng'), updatedAt: 1 },
    ],
  };
}
