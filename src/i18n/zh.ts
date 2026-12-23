import { weekday, type DateStr, type MonthStr } from '../domain/dates';
import type { Messages } from './en';

const DAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const month = (m: string) => `${+m.slice(5, 7)}月`;
/** Puts a space between Chinese and other letters: 我还 Wei Jie, but 银行转账到现金. */
const join = (...parts: string[]) =>
  parts.reduce((text, part) => text + (/[a-z0-9]$/i.test(text) !== /^[a-z0-9]/i.test(part) && /[\u4e00-\u9fff]$|[a-z0-9]$/i.test(text) && /^[\u4e00-\u9fff]|^[a-z0-9]/i.test(part) ? ' ' : '') + part);
const dayMonth = (d: DateStr) => `${month(d)}${+d.slice(8, 10)}日`;

export const zh: Messages = {
  app: 'Petty Pocket',
  comma: '，',
  close: '关闭', back: '返回', next: '下一步', save: '保存', cancel: '取消', done: '完成', undo: '撤销', remove: '移除', edit: '编辑', add: '添加',

  date: {
    month: (m: MonthStr) => `${m.slice(0, 4)}年${month(m)}`,
    monthName: month,
    monthShort: month,
    day: (d, today) => (d.slice(0, 4) === today.slice(0, 4) ? `${dayMonth(d)} ${DAYS[weekday(d)]}` : `${d.slice(0, 4)}年${dayMonth(d)}`),
    dayMonth,
    today: '今天', yesterday: '昨天',
    everyMonth: (n) => `每月 ${n} 日`,
    range: (a, b) => `${a}至${b}`, from: (a) => `${a}起`, until: (b) => `到${b}`,
  },

  tabs: { label: '主导航', home: '首页', entries: '记录', add: '记一笔', stats: '统计', settings: '设置' },

  categories: {
    food: '餐饮', coffee: '咖啡饮料', transport: '交通', groceries: '日用杂货', bills: '账单和订阅', shopping: '购物', entertainment: '娱乐',
    accommodation: '住宿', health: '医疗健康', education: '教育', care: '个人护理', gifts: '礼物', travel: '旅行', others: '其他',
    salary: '工资', side: '副业', bonus: '奖金', allowance: '生活费', otherIncome: '其他',
    none: '未分类',
  },
  accounts: { tng: 'Touch n Go', bank: '银行转账', cash: '现金', card: '银行卡', none: '未选付款方式' },

  period: { choose: '选择月份', previous: '上一年', next: '下一年', nothing: '没有支出', thisMonth: '本月' },

  home: {
    left: '本月还剩', leftThen: '月底结余', over: '本月已超支', overThen: '当月超支', spentNow: '本月已花', spentThen: '当月花了',
    ofBudget: (b) => `预算 ${b}`,
    spent: '已花', bills: '待付账单', free: '可以花', budget: '预算', overBy: '超支', total: '总支出', remaining: '结余',
    canSpend: '每天可以花', aDay: '',
    daysLeft: (n, bills) => (n === 1 ? '本月最后一天' : `还有 ${n} 天`) + (bills ? '，账单已预留' : ''),
    billsOver: (x) => `待付账单比这多 ${x}`,
    usedUp: '预算用完了', until: (d) => `到${d}为止`, savingsAfter: '扣除后的储蓄',
    net: '收入 − 支出', netNow: '本月到今天', netThen: '当月',
    how: '怎么算出来的',
    dueToday: '今天到期', due: (d) => `${d}到期`, confirm: '确认', moreDue: (n) => `还有 ${n} 笔要确认`, allConfirmed: '都确认好了。',
    aa: (n) => `${n} 笔 AA 待处理`, aaMore: (total) => `总账单 ${total}`,
    top: '花最多的类别', seeAll: '全部', recent: '最近', entries: '记录',
    setBudget: '设定每月预算', setBudgetWhy: '设好后这里会显示还能花多少',
    savings: '储蓄', savingsSoon: (m) => `从${m}开始算，那是你的第一个完整月份`, savingsSince: (m) => `${m}至今`,
    nothing: (m) => `${m}还没有记录`, search: '搜索记录',
    bar: (spent, bills, free, finished) => `已花 ${spent}，${bills ? `待付账单 ${bills}，` : ''}${finished ? '结余' : '可以花'} ${free}`,
    barOver: (x) => `预算已用完，超支 ${x}`,
  },

  how: {
    title: '每天可以花多少', budget: '预算', spent: '目前已花', left: '还剩', free: '可以花', days: (n) => (n === 1 ? '今天是最后一天' : `分给 ${n} 天，包括今天`),
    perDay: '每天', rounded: '已向下取整。', note: '固定支出从 1 号起就预留好，所以交房租不会改变每天可以花的钱。', addBills: '加上房租和订阅后，这里会先把它们预留出来。',
  },
  saved: {
    title: '储蓄', rule: '每个结束的月份，预算没花完的加上去，超支的扣掉。', month: '月份', budget: '预算', spent: '已花', saved: '存下',
    empty: '没有记录，不计算', none: (m) => `从${m}开始算，那是你在这里的第一个完整月份。`, noBudget: '先设定每月预算。每月没花完的就是储蓄。', total: '合计',
  },

  add_: {
    title: '记一笔', editTitle: '编辑记录', dueTitle: '修改后确认',
    expense: '支出', income: '收入', transfer: '转账', type: '记录类型', amount: '金额', pad: '数字键盘', deleteDigit: '删除最后一位',
    after: '记下之后', left: (x) => `还剩 ${x}`, leftIn: (x, m) => `${m}还剩 ${x}`, over: (x) => `超支 ${x}`, spent: (x) => `已花 ${x}`, income_: (x) => `收入 ${x}`,
    noBudget: ['不计入', '预算'], aaHint: ['先记总账单，', '之后填我的份'], aaEdit: (x) => [`总账单 ${x}`, '输入我的份'],
    date: '日期', payment: '付款方式', note: '备注', aa: 'AA', aaLabel: 'AA 待处理：先记总账单，之后再填我的份', category: '类别', editCategories: '编辑类别',
    oneOff: '一次性', oneOffLabel: '一次性：算进支出，但不算进日常平均',
    between: '自己账户之间', friend: '和朋友', from: '从', to: '到', theyPaid: '朋友还我', iPaid: '我还朋友', friendName: '朋友的名字',
    need: { amount: '请输入金额', category: '请选类别', accounts: '请选两个不同的账户', date: '日期不能晚于今天' },
    delete: '删除', skip: '这个月跳过', failed: '没有保存成功，请再试一次。',
  },
  toast: {
    saved: (what, x) => `已记下「${what}」，${x}`, savedMove: '已记在「转账」里', changed: '已保存修改', deleted: (what, x) => `已删除「${what}」，${x}`,
    skipped: (what, m) => `已跳过${m}的「${what}」`, removed: (what) => `已移除「${what}」`, failed: '没有成功，请再试一次。',
    update: '有新版本', updateNow: '更新', offline: '现在可以离线使用', restored: '备份已恢复', backedUp: '备份已保存', cleared: '这台设备上的数据已清除',
  },

  entries: {
    tabs: { spending: '支出和收入', moves: '转账' }, count: (n) => `${n} 笔`, spent: (x) => `已花 ${x}`,
    search: '搜索备注', clearSearch: '清除搜索', category: '类别', amount: '金额', date: '日期', type: '类型',
    income: '收入', aaPending: 'AA 待处理', oneOff: '一次性', delete: '删除',
    transfer: (from, to) => join(from, '到', to), theyPaid: (who) => join(who, '还我'), iPaid: (who) => join('我还', who), friend: '朋友',
    none: (m) => `${m}没有记录`, noneMoves: (m) => `${m}没有转账`, movesNote: '自己账户之间和朋友之间的钱。不算支出也不算收入，所以不影响预算。',
    noMatch: '没有符合的记录', elsewhere: (n) => `其他日期还有 ${n} 笔`, searchAll: '搜索所有日期', clearFilters: '清除筛选', allDates: '所有日期', found: (n) => `找到 ${n} 笔`,
    types: { all: '全部', expense: '支出', income: '收入', aa: 'AA 待处理', transfer: '自己账户之间', repayment: '和朋友' },
    min: '最低', max: '最高', fromDate: '从', toDate: '到', monthOnly: (m) => `只看${m}`, custom: '选择日期', atLeast: (x) => `${x} 或以上`, atMost: (x) => `${x} 或以下`, between: (a, b) => `${a} 至 ${b}`,
    more: (first, n) => `${first} +${n}`,
  },

  stats: {
    spent: '已花', where: '花在哪里', other: '其余类别', entries: (n) => `${n} 笔`, none: (m) => `${m}没有支出`, noneWhy: '记下一笔支出后，这里会显示各个类别。',
    everyday: (x) => `平均每天 ${x}`, everydayNote: '只算日常支出，不含固定支出和一次性支出。', otherNote: (n) => `最小的 ${n} 个类别，列在下面`, seeEntries: (c) => `查看${c}的记录`, percent: (n) => (n > 0 && n < 1 ? '<1%' : `${Math.round(n)}%`),
  },

  welcome: {
    title: ['你最近一次', '花钱买了什么？'], sub: '填金额、选类别就够了。', first: '记下第一笔支出', firstSub: '金额、类别，完成',
    steps: '三步就准备好',
    list: [['记下一笔支出', '你的第一条记录'], ['设定每月预算', '这样才知道还剩多少'], ['看看简短导览', '四张卡片，随时可以跳过']],
    demo: '先看看示范数据', restore: '从备份恢复', language: 'English',
    iphone: '用 iPhone 的话，请先加到主屏幕：点「分享」，再点「添加到主屏幕」。在 Safari 里记的内容不会转到 App。',
  },
  budget: {
    step: '第 2 步，共 3 步', title: '每个月的预算是多少？', sub: '包括所有开销，房租和账单也算在内。之后随时可以改。', save: '设定预算', later: '以后再说',
    already: '这个月还花过别的钱吗？', alreadySub: '填从 1 号到今天的大概总数就行。不填的话，显示的剩余金额会比实际多。', alreadySave: '加上去', alreadyNo: '没有，跳过', earlier: '本月之前的支出',
    edit: '每月预算', applies: (m) => `从${m}开始生效，之前的月份保持原来的预算。`,
  },
  tour: {
    label: (n, total) => `第 ${n} 张，共 ${total} 张`, skip: '跳过', start: '开始使用',
    cards: [
      ['还能花多少', '最大的数字是本月预算还剩多少。下面是每天可以花的钱，还没付的账单已经先预留了。'],
      ['几秒钟记一笔', '点「记一笔」，输入金额，选类别，保存。日期和常用的付款方式已经填好。'],
      ['记错了也没关系', '点一下记录就能修改，向左滑就能删除，几秒内都可以撤销。'],
      ['房租和订阅', '在设置里加一次就好。到期那天会出现在首页，点一下就记好。'],
    ],
  },

  settings: {
    title: '设置', money: '钱', budget: '每月预算', notSet: '还没设定', recurring: '固定支出', categories: '类别', accounts: '付款方式',
    display: '显示', theme: '主题', themes: { system: '自动', light: '浅色', dark: '深色' }, language: '语言', languages: { system: '自动', en: 'English', zh: '中文' },
    textSize: '文字大小', sizes: ['小', '标准', '大', '最大'], auto: '「自动」会跟随手机设置。',
    data: '你的数据', dataNote: '所有内容都只存在这台设备上。请偶尔保存一份备份文件，以防手机丢失或浏览器数据被清除。',
    backup: '保存备份文件', backupNever: '还没保存过', backupLast: (d) => `上次保存：${d}`, restore: '从备份恢复',
    demo: '示范数据', demoNote: '一个虚构学生三个月的记录。你自己的记录不会受影响。', demoLeave: '要修改自己的数据，请先离开示范。',
    help: '帮助', tour: '再看一次导览', install: '安装到这台设备', installIphone: '安装方法：在 Safari 点「分享」，再点「添加到主屏幕」。',
    danger: '危险区', clear: '清除所有数据', clearNote: '删除这台设备上的所有记录、预算和设置，无法撤销。', version: (v) => `版本 ${v}`,
  },
  clear: { title: '清除所有数据？', body: (n) => `这会从这台设备永久删除 ${n} 笔记录和所有设置。如果以后可能需要，请先保存备份。`, type: '输入 DELETE 确认', confirm: '清除所有数据' },
  restore: {
    title: '恢复这份备份？', body: (n, saved) => `里面有 ${n} 笔记录，保存于${saved}。`, replaces: (n) => `它会取代这台设备上的 ${n} 笔记录。`, confirm: '恢复',
    other: '这不是 Petty Pocket 的备份文件。', newer: '这份备份来自较新的版本，请先更新 App。', damaged: '这份备份已损坏，所以没有做任何更改。',
  },
  demo: { banner: '示范数据，虚构的学生', leave: '离开' },

  lists: {
    expense: '支出', income: '收入', newCategory: '新类别', editCategory: '编辑类别', newAccount: '新付款方式', editAccount: '编辑付款方式', name: '名称', icon: '图标', color: '颜色',
    hide: '移除', hideNote: '它会从列表里消失，旧记录会保留它，之后也可以恢复。', show: '恢复', hidden: '已移除', last: '只剩这一个，不能移除。',
    colors: { orange: '橙色', brown: '棕色', gold: '金色', olive: '橄榄绿', teal: '青绿', cyan: '青色', blue: '蓝色', indigo: '靛蓝', violet: '紫罗兰', purple: '紫色', pink: '粉色', rose: '玫瑰色', red: '红色', grey: '灰色', green: '绿色' },
    nameTaken: '已经有同样的名称了。', nameNeeded: '请填写名称。', addCategory: '添加类别', addAccount: '添加付款方式',
  },
  colors: {
    title: '颜色', main: '主色', themes: { purple: '紫色', blue: '蓝色', teal: '青绿', pink: '粉色', slate: '蓝灰' }, own: '我的颜色', colon: '：',
    mainNote: '按钮会用你选的原色。用在链接和图表时，如果看不清楚，会自动调深或调浅一点。',
    pick: '选择颜色', code: '颜色代码', codeWrong: (x) => `请输入像 ${x} 这样的代码。`, preview: (mode) => `预览：${mode}`,
    reset: '恢复默认', resetNote: '类别颜色保持不变。', category: '类别颜色',
  },
  recurring: {
    title: '固定支出', note: '房租、订阅等每个月都有的支出。它们会先从预算里预留，到期那天点一下就记好。',
    none: '还没有固定支出', add: '添加固定支出', edit: '编辑固定支出', new: '新的固定支出', name: '名称', namePlaceholder: '房租、Spotify、手机配套', amount: '金额', day: '每月几号', category: '类别', payment: '付款方式',
    next: (d) => `下次：${d}`, first: (d) => `第一次：${d}`, shortMonths: '天数较少的月份，算在最后一天。', total: (x) => `每月共 ${x}`, needName: '请填写名称。', needAmount: '请输入金额。', remove: '移除', removeNote: '已经记下的记录会保留。',
  },
  error: { title: '出了点问题', body: '你的记录还在这台设备上。重新加载就能继续。', reload: '重新加载', storage: '这个浏览器不允许存储，所以无法保存。请离开无痕浏览，或允许这个网站存储数据。' },
};
