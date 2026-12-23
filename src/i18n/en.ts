import { weekday, type DateStr, type MonthStr } from '../domain/dates';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const name = (m: string) => MONTHS[+m.slice(5, 7) - 1]!;
const day = (d: DateStr) => `${DAYS[weekday(d)]} ${+d.slice(8, 10)} ${name(d).slice(0, 3)}`;
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

export const en = {
  app: 'Petty Pocket',
  comma: ', ',
  close: 'Close', back: 'Back', next: 'Next', save: 'Save', cancel: 'Cancel', done: 'Done', undo: 'Undo', remove: 'Remove', edit: 'Edit', add: 'Add',

  date: {
    month: (m: MonthStr) => `${name(m)} ${m.slice(0, 4)}`,
    monthName: name,
    monthShort: (m: MonthStr) => name(m).slice(0, 3),
    /** With the year only when it isn't this year. */
    day: (d: DateStr, today: DateStr) => (d.slice(0, 4) === today.slice(0, 4) ? day(d) : `${+d.slice(8, 10)} ${name(d).slice(0, 3)} ${d.slice(0, 4)}`),
    dayMonth: (d: DateStr) => `${+d.slice(8, 10)} ${name(d)}`,
    today: 'Today', yesterday: 'Yesterday',
    everyMonth: (n: number) => `Every month on the ${ordinal(n)}`,
    range: (a: string, b: string) => `${a} to ${b}`, from: (a: string) => `From ${a}`, until: (b: string) => `Until ${b}`,
  },

  tabs: { label: 'Main', home: 'Home', entries: 'Entries', add: 'Add', stats: 'Stats', settings: 'Settings' },

  categories: {
    food: 'Food', coffee: 'Coffee & Drinks', transport: 'Transport', groceries: 'Groceries', bills: 'Bills & Subs', shopping: 'Shopping', entertainment: 'Entertainment',
    accommodation: 'Accommodation', health: 'Health', education: 'Education', care: 'Personal Care', gifts: 'Gifts', travel: 'Travel', others: 'Others',
    salary: 'Salary', side: 'Side hustle', bonus: 'Bonus', allowance: 'Allowance', otherIncome: 'Other',
    none: 'No category',
  } as Record<string, string>,
  accounts: { tng: 'Touch n Go', bank: 'Bank Transfer', cash: 'Cash', card: 'Card', none: 'No payment method' } as Record<string, string>,

  period: { choose: 'Choose a month', previous: 'Previous year', next: 'Next year', nothing: 'No spending', thisMonth: 'This month' },

  home: {
    left: 'Left this month', leftThen: 'Left at month end', over: 'Over budget this month', overThen: 'Over budget that month', spentNow: 'Spent this month', spentThen: 'Spent that month',
    ofBudget: (b: string) => `of ${b} budget`,
    spent: 'Spent', bills: 'Bills to come', free: 'Free to spend', budget: 'Budget', overBy: 'Over', total: 'Total spent', remaining: 'Left',
    canSpend: 'You can spend', aDay: 'a day',
    daysLeft: (n: number, bills: boolean) => (n === 1 ? 'Last day of the month' : `${n} days left`) + (bills ? ', bills set aside' : ''),
    billsOver: (x: string) => `Bills to come are ${x} more than that`,
    usedUp: 'Budget used up', until: (d: string) => `Until ${d}`, savingsAfter: 'Savings after this',
    net: 'Income − spending', netNow: 'This month so far', netThen: 'That month',
    how: 'How this is worked out',
    dueToday: 'Due today', due: (d: string) => `Was due ${d}`, confirm: 'Confirm', moreDue: (n: number) => `${n} more to confirm`, allConfirmed: 'Everything is confirmed.',
    aa: (n: number) => `${n} AA pending`, aaMore: (total: string) => `${total} in full bills`,
    top: 'Top categories', seeAll: 'See all', recent: 'Recent', entries: 'Entries',
    setBudget: 'Set a monthly budget', setBudgetWhy: 'Then this shows what you can still spend',
    savings: 'Savings', savingsSoon: (m: string) => `Counts from ${m}, your first full month`, savingsSince: (m: string) => `Since ${m}`,
    nothing: (m: string) => `Nothing logged in ${m}`, search: 'Search entries',
    bar: (spent: string, bills: string | null, free: string, finished: boolean) => `Spent ${spent}, ${bills ? `bills to come ${bills}, ` : ''}${finished ? 'left' : 'free to spend'} ${free}`,
    barOver: (x: string) => `Budget used up, ${x} over`,
  },

  how: {
    title: 'What you can spend a day', budget: 'Budget', spent: 'Spent so far', left: 'Left', free: 'Free to spend', days: (n: number) => (n === 1 ? 'Today is the last day' : `Shared over ${n} days, today included`),
    perDay: 'A day', rounded: 'Rounded down.', note: 'Recurring costs are set aside from the 1st, so paying the rent doesn’t change what you can spend a day.', addBills: 'Add rent and subscriptions, and they will be set aside here.',
  },
  saved: {
    title: 'Savings', rule: 'Each finished month adds what was left of its budget, or takes off what went over.', month: 'Month', budget: 'Budget', spent: 'Spent', saved: 'Saved',
    empty: 'No entries, not counted', none: (m: string) => `The first month that counts is ${m}, your first full month here.`, noBudget: 'Set a monthly budget first. Savings are what’s left of it each month.', total: 'Total',
  },

  add_: {
    title: 'New entry', editTitle: 'Edit entry', dueTitle: 'Confirm with changes',
    expense: 'Expense', income: 'Income', transfer: 'Transfer', type: 'Type of entry', amount: 'Amount', pad: 'Number pad', deleteDigit: 'Delete last digit',
    after: 'after this', left: (x: string) => `${x} left`, leftIn: (x: string, m: string) => `${x} left in ${m}`, over: (x: string) => `${x} over budget`, spent: (x: string) => `${x} spent`, income_: (x: string) => `${x} income`,
    noBudget: ['Not part of', 'your budget'], aaHint: ['Full bill for now,', 'my share later'], aaEdit: (x: string) => [`Full bill ${x}.`, 'Type my share'],
    date: 'Date', payment: 'Payment method', note: 'Note', aa: 'AA', aaLabel: 'AA pending: log the full bill now, my share later', category: 'Category', editCategories: 'Edit categories',
    oneOff: 'One-off', oneOffLabel: 'One-off: counts as spent, but stays out of everyday averages',
    between: 'Between accounts', friend: 'With a friend', from: 'From', to: 'To', theyPaid: 'They paid me', iPaid: 'I paid them', friendName: 'Friend’s name',
    need: { amount: 'Enter an amount', category: 'Pick a category', accounts: 'Pick two different accounts', date: 'Pick a date up to today' },
    delete: 'Delete', skip: 'Skip this month', failed: 'Not saved. Please try again.',
  },
  toast: {
    saved: (what: string, x: string) => `Saved ${what}, ${x}`, savedMove: 'Saved under Transfers', changed: 'Changes saved', deleted: (what: string, x: string) => `Deleted ${what}, ${x}`,
    skipped: (what: string, m: string) => `Skipped ${what} for ${m}`, removed: (what: string) => `Removed ${what}`, failed: 'That didn’t work. Please try again.',
    update: 'A new version is ready', updateNow: 'Update', offline: 'Ready to use offline', restored: 'Backup restored', backedUp: 'Backup saved', cleared: 'All data on this device was cleared',
  },

  entries: {
    tabs: { spending: 'Spending & income', moves: 'Transfers' }, count: (n: number) => count(n, 'entry', 'entries'), spent: (x: string) => `${x} spent`,
    search: 'Search notes', clearSearch: 'Clear search', category: 'Category', amount: 'Amount', date: 'Date', type: 'Type',
    income: 'Income', aaPending: 'AA pending', oneOff: 'One-off', delete: 'Delete',
    transfer: (from: string, to: string) => `${from} to ${to}`, theyPaid: (who: string) => `${who} paid you`, iPaid: (who: string) => `You paid ${who}`, friend: 'A friend',
    none: (m: string) => `No entries in ${m}`, noneMoves: (m: string) => `No transfers in ${m}`, movesNote: 'Money between your accounts and friends. It isn’t spending or income, so it never touches the budget.',
    noMatch: 'Nothing matches', elsewhere: (n: number) => `${n} more on other dates`, searchAll: 'Search all dates', clearFilters: 'Clear filters', allDates: 'All dates', found: (n: number) => `${n} found`,
    types: { all: 'All', expense: 'Expenses', income: 'Income', aa: 'AA pending', transfer: 'Between accounts', repayment: 'With friends' },
    min: 'From', max: 'Up to', fromDate: 'From', toDate: 'To', monthOnly: (m: string) => `Only ${m}`, custom: 'Choose dates', atLeast: (x: string) => `${x} or more`, atMost: (x: string) => `Up to ${x}`, between: (a: string, b: string) => `${a} to ${b}`,
    more: (first: string, n: number) => `${first} +${n}`,
  },

  stats: {
    spent: 'Spent', where: 'Where it went', other: 'Smaller categories', entries: (n: number) => count(n, 'entry', 'entries'), none: (m: string) => `No spending in ${m}`, noneWhy: 'Your categories show here once you log an expense.',
    everyday: (x: string) => `${x} a day on average`, everydayNote: 'Everyday spending only. Recurring costs and one-offs are left out.', otherNote: (n: number) => `The ${n} smallest, listed below`, seeEntries: (c: string) => `See ${c} entries`, percent: (n: number) => (n > 0 && n < 1 ? '<1%' : `${Math.round(n)}%`),
  },

  welcome: {
    title: ['What did you', 'last pay for?'], sub: 'An amount and a category are enough.', first: 'Log my first expense', firstSub: 'Amount, category, done',
    steps: 'Three steps, then you’re set',
    list: [['Log one expense', 'The first line of your record'], ['Set your monthly budget', 'So the app can say what is left'], ['Take the short tour', 'Four cards, skip any time']],
    demo: 'Look around with demo data', restore: 'Restore from a backup', language: '中文',
    iphone: 'On iPhone, add this to your Home Screen before you start: tap Share, then Add to Home Screen. What you log in Safari doesn’t move into the app.',
  },
  budget: {
    step: 'Step 2 of 3', title: 'What’s your budget for a month?', sub: 'For everything, with rent and bills included. You can change it any time.', save: 'Set budget', later: 'Not now',
    already: 'Have you spent anything else this month?', alreadySub: 'A rough total since the 1st is fine. Without it, the app would show more left than you really have.', alreadySave: 'Add it', alreadyNo: 'No, skip', earlier: 'Earlier this month',
    edit: 'Monthly budget', applies: (m: string) => `Applies from ${m}. Earlier months keep their budget.`,
  },
  tour: {
    label: (n: number, total: number) => `Card ${n} of ${total}`, skip: 'Skip', start: 'Start',
    cards: [
      ['What you can still spend', 'The big number is what’s left of this month’s budget. Under it is what you can spend a day, after the bills still to come are set aside.'],
      ['Log it in seconds', 'Tap Add, type the amount, pick a category, save. The date and your usual payment method are already filled in.'],
      ['Fix anything', 'Tap an entry to change it. Swipe it left to delete it. You can undo for a few seconds.'],
      ['Rent and subscriptions', 'Add them once in Settings. When one is due it shows on Home, and one tap logs it.'],
    ],
  },

  settings: {
    title: 'Settings', money: 'Money', budget: 'Monthly budget', notSet: 'Not set', recurring: 'Recurring costs', categories: 'Categories', accounts: 'Payment methods',
    display: 'Display', theme: 'Theme', themes: { system: 'Auto', light: 'Light', dark: 'Dark' }, language: 'Language', languages: { system: 'Auto', en: 'English', zh: '中文' },
    textSize: 'Text size', sizes: ['Small', 'Normal', 'Large', 'Largest'], auto: 'Auto follows your phone.',
    data: 'Your data', dataNote: 'Everything stays on this device. Save a backup file now and then, in case the phone is lost or its browser data is cleared.',
    backup: 'Save a backup file', backupNever: 'Not saved yet', backupLast: (d: string) => `Last saved ${d}`, restore: 'Restore from a backup',
    demo: 'Demo data', demoNote: 'Three months of a made-up student. Your own entries stay as they are.', demoLeave: 'Leave the demo to change your own data.',
    help: 'Help', tour: 'Show the tour again', install: 'Install on this device', installIphone: 'To install: tap Share in Safari, then Add to Home Screen.',
    danger: 'Danger zone', clear: 'Clear all data', clearNote: 'Deletes every entry, budget and setting on this device. This can’t be undone.', version: (v: string) => `Version ${v}`,
  },
  clear: { title: 'Clear all data?', body: (n: number) => `This deletes ${count(n, 'entry', 'entries')} and all settings from this device, for good. Save a backup first if you might want it back.`, type: 'Type DELETE to confirm', confirm: 'Clear all data' },
  restore: {
    title: 'Restore this backup?', body: (n: number, saved: string) => `It has ${count(n, 'entry', 'entries')} and was saved ${saved}.`, replaces: (n: number) => `It replaces the ${count(n, 'entry', 'entries')} on this device.`, confirm: 'Restore',
    other: 'That file isn’t a Petty Pocket backup.', newer: 'This backup comes from a newer version. Update the app first.', damaged: 'This backup is damaged, so nothing was changed.',
  },
  demo: { banner: 'Demo data, a made-up student', leave: 'Leave' },

  lists: {
    expense: 'Spending', income: 'Income', newCategory: 'New category', editCategory: 'Edit category', newAccount: 'New payment method', editAccount: 'Edit payment method', name: 'Name', icon: 'Icon', color: 'Colour',
    hide: 'Remove', hideNote: 'It disappears from the lists. Old entries keep it, and you can bring it back.', show: 'Bring back', hidden: 'Removed', last: 'This is the only one left, so it can’t be removed.',
    colors: { orange: 'Orange', brown: 'Brown', gold: 'Gold', olive: 'Olive', teal: 'Teal', cyan: 'Cyan', blue: 'Blue', indigo: 'Indigo', violet: 'Violet', purple: 'Purple', pink: 'Pink', rose: 'Rose', red: 'Red', grey: 'Grey', green: 'Green' } as Record<string, string>,
    nameTaken: 'You already have one with this name.', nameNeeded: 'Give it a name.', addCategory: 'Add a category', addAccount: 'Add a payment method',
  },
  colors: {
    title: 'Colours', main: 'Main colour', themes: { purple: 'Purple', blue: 'Blue', teal: 'Teal', pink: 'Pink', slate: 'Slate' }, own: 'My colour', colon: ': ',
    mainNote: 'Buttons use exactly the colour you pick. In links and charts it gets a little darker or lighter when it would be hard to see.',
    pick: 'Choose a colour', code: 'Colour code', codeWrong: (x: string) => `Use a code like ${x}.`, preview: (mode: string) => `Preview: ${mode}`,
    reset: 'Back to default', resetNote: 'Your category colours stay as they are.', category: 'Category colours',
  },
  recurring: {
    title: 'Recurring costs', note: 'Rent, subscriptions and other costs that come back every month. They’re set aside from your budget, and on the due day one tap logs them.',
    none: 'No recurring costs yet', add: 'Add a recurring cost', edit: 'Edit recurring cost', new: 'New recurring cost', name: 'Name', namePlaceholder: 'Rent, Spotify, phone plan', amount: 'Amount', day: 'Day of the month', category: 'Category', payment: 'Payment method',
    next: (d: string) => `Next: ${d}`, first: (d: string) => `First time: ${d}`, shortMonths: 'In shorter months, on the last day.', total: (x: string) => `${x} a month in total`, needName: 'Give it a name.', needAmount: 'Enter an amount.', remove: 'Remove', removeNote: 'Entries already logged stay.',
  },
  error: { title: 'Something went wrong', body: 'Your entries are still on this device. Reload to continue.', reload: 'Reload', storage: 'This browser is blocking storage, so nothing can be saved. Leave private browsing, or allow this site to store data.' },
};

export type Messages = typeof en;
