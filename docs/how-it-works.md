# How Petty Pocket works

One section per feature: what happens, a small diagram, the code that matters, and an example with numbers. The examples use the demo student on 23 December 2026.

- [The layers](#the-layers)
- [Quick add](#quick-add)
- [Edit, delete, undo](#edit-delete-undo)
- [What's left and the daily amount](#whats-left-and-the-daily-amount)
- [Savings](#savings)
- [Recurring costs](#recurring-costs)
- [AA, transfers and repayments](#aa-transfers-and-repayments)
- [Entries, search and filters](#entries-search-and-filters)
- [Categories and payment methods](#categories-and-payment-methods)
- [Stats](#stats)
- [Language, colours and text size](#language-colours-and-text-size)
- [First open and demo mode](#first-open-and-demo-mode)
- [Backup, restore and clear](#backup-restore-and-clear)
- [Offline and updates](#offline-and-updates)
- [Publishing](#publishing)
- [Tests](#tests)

## The layers

```
src/features   screens: Home, Entries, Stats, Settings, the entry form
src/ui         shared controls: sheet, number pad, swipe row, month picker
     |
     |  read the ledger            call a function to change something
     v
src/app        what every screen shares: the open database, today's date, messages
     |
     v
src/db         the only code that changes stored data
     |
     v
IndexedDB      on this device

src/domain     the rules: money, budget, savings, recurring costs.
               Plain functions that know nothing about screens or storage.
```

A change always takes the same round trip:

```
tap Save --> addEntry() --> IndexedDB --> all tables are read again --> buildLedger() --> screens redraw
```

So a screen never keeps its own copy of the data. Home, Entries and Stats can't disagree, and a second window updates too.

Sync (Phase 2) will sit next to `src/db`. Every row already has what it needs:

```ts
interface Row {
  id: string;        // a UUID
  updatedAt: number; // when it last changed
  deleted: 0 | 1;    // rows are marked, never removed
}
```

## Quick add

```
amount "18.90"  --> 1890 sen --+
category Food -----------------+--> findProblem() --ok--> addEntry() --> "Saved Food, RM 18.90  [Undo]"
today, last payment method ----+         |
                                         +--> 'amount' or 'category': the form says what's missing
```

**Money is whole sen.** In JavaScript `0.1 + 0.2` is `0.30000000000000004`, but `10 + 20` is `30`. Only `src/domain/money.ts` turns sen into text.

**A double tap saves once.** The ID is made when the form opens, not when you save ([`addEntry`](../src/db/entries.ts)):

```ts
const existing = await db.transactions.get(id);
if (existing && !existing.deleted) return { before: null, after: existing };
```

Example: you tap Save twice quickly. Both taps carry the ID `4f1c…`. The first writes the row, the second finds it and changes nothing.

## Edit, delete, undo

Every change returns the row before and after. Undo writes `before` back, with a new time.

```
              amount   updatedAt   deleted
logged         1890    12:00:00       0
swiped away    1890    12:05:00       1     <- hidden, still stored
undo           1890    12:05:03       0
```

```ts
export function undoEntry(db, change) {
  ...
  const updatedAt = stamp(current.updatedAt);
  await db.transactions.put(change.before ? { ...change.before, updatedAt } : { ...current, deleted: 1, updatedAt });
}
```

Two details matter for syncing later:

- A deleted row stays, so the delete can reach your other devices.
- `stamp()` always gives a later time than the row's last one, even if the phone's clock was turned back. So "newest wins" picks the last thing you did on that device, not the last thing its clock says.

**Swiping** ([`SwipeRow`](../src/ui/SwipeRow.tsx)): a short swipe shows Delete, a long or quick one deletes. Up and down moves belong to the browser, so scrolling is never mistaken for a swipe.

**Messages** ([`toast.tsx`](../src/app/toast.tsx)) wait while a form is open, so "Undo" never covers the number pad. They come back once the form is closed.

## What's left and the daily amount

```
budget 1,650.00
|------------ spent 1,292.00 ------------|- bills 50.90 -|---- free 307.10 ----|
                                                          / 9 days = RM 34 a day
```

[`monthSummary`](../src/domain/budget.ts):

```ts
const left = budget - spent;                  // 1,650.00 - 1,292.00 = 358.00
const free = left - setAside;                 //   358.00 -    50.90 = 307.10
const perDay = roundDown(free / daysLeft);    //   307.10 / 9        = 34.12, shown as RM 34
```

`setAside` is every recurring cost of this month that isn't logged yet: Spotify 15.90 and the phone plan 35.00. Today counts as one of the days left.

Example: you confirm Spotify. Spent goes up by 15.90, bills go down by 15.90, free stays 307.10, and the daily amount doesn't move. The same happens with a RM 450 rent.

**A big one-time cost**, like a flight, can be marked "One-off" when you edit it. It still counts as spent, but it's left out of the "a day on average" line on Stats.

**Changing the budget** adds a row for this month. Earlier months keep the amount they had:

```
2026-09  1,650   <- used for September, October and November
2026-12  1,800   <- used from December on
```

## Savings

Each finished month adds what was left of its budget, or takes off what went over ([`savedMonths`](../src/domain/budget.ts)).

| Month | Budget | Spent | Saved | Savings so far |
| --- | ---: | ---: | ---: | ---: |
| September | 1,650.00 | 1,473.90 | +176.10 | 176.10 |
| October | 1,650.00 | 1,682.10 | −32.10 | 144.00 |
| November | 1,650.00 | 1,387.40 | +262.60 | **406.60** |

- Counting starts with your first full month. If you start on 23 December, that's January.
- A month without any entries adds nothing, because an empty month means you didn't log, not that you saved everything.

## Recurring costs

```
template: Spotify, RM 15.90, day 23
     |
     v
logged for this month? --yes--> nothing to do
     | no
     v
day 23 reached? --no--> set aside from the budget
     | yes
     v
Home: "Spotify, RM 15.90. Due today  [Confirm]" --> entry dated the 23rd
```

The entry's ID is made from the template and the month ([`confirmedId`](../src/domain/recurring.ts)):

```ts
export const confirmedId = (templateId, period) => idFrom(`${templateId}|${period}`);
```

Example: you confirm Spotify for December on your phone and on your PC while both are offline. Both make the same ID, so after syncing there's one entry, not two.

- Tapping the name instead of Confirm opens the form, to change the amount or skip this month.
- Day 31 means the last day in shorter months.
- Something you never confirmed keeps asking for six months.

## AA, transfers and repayments

| You log | Counts as spent | In the budget | Where it shows |
| --- | --- | --- | --- |
| Expense | yes | yes | Entries, Spending & income |
| Expense, AA pending | yes, the full bill until you fill in your share | yes | also on Home as "1 AA pending" |
| Income | no | no | Entries, Spending & income |
| Transfer (Bank to Touch n Go) | no | no | Entries, Transfers |
| Repayment (a friend pays you back) | no | no | Entries, Transfers |

Example: a steamboat dinner for four costs RM 96. You log 96 with AA on. Later you tap "1 AA pending", type 24, and save. The entry is now RM 24 and no longer pending.

## Entries, search and filters

```
all entries --> tab (spending or transfers) --> filter --> group by day --> first 150 rows
```

[`applyFilter`](../src/domain/filter.ts) checks one entry against everything you picked. Searching looks at the name an entry has in the list: its note, or its category when there's no note. It searches the month at the top; when other months have matches, a button offers them.

More rows are drawn as you scroll. With 11,000 entries (six a day for five years), filtering takes about 9 ms on a PC.

## Categories and payment methods

Removing one only hides it (`hidden: true`), so old entries keep their name and icon. The last one of each kind can't be removed.

Built-in names aren't stored. A built-in category is saved as `builtin: 'food'` with an empty name, and the screen shows "Food" or "餐饮". If you rename it, your name is stored and shown in both languages.

## Stats

A category keeps its colour on every screen. The donut shows seven slices at most: the largest ones, and "Smaller categories" in grey for the rest, because more colours are hard to tell apart. Slices of 8% or more show their percent. Tapping a slice opens its entries. Every slice is also in the list below, the grey one included, with its name, share and amount, so nothing depends on seeing the colour.

The budget bar on Home is one series, so it uses shades of the main colour: solid is spent, stripes are bills to come, pale is what's left. Going over budget shows as red stripes.

## Language, colours and text size

- **Language**: [`zh.ts`](../src/i18n/zh.ts) must have every text that [`en.ts`](../src/i18n/en.ts) has, or the build fails.
- **Colours**: every colour is in [`colors.ts`](../src/domain/colors.ts), named after its job (`--ink`, `--main`, `--over`), with a light and a dark value. Components never name a colour directly.
- **Main colour**: chosen in Settings > Colours and kept on this device. Surfaces, links and charts are worked out from it. Buttons use exactly the picked colour with white or near-black text on it, whichever can be read. Links and charts get darker or lighter until they stand out enough.
- **Category colours** are saved with your entries, so a backup has them too. "Back to default" doesn't touch them.
- **Text size**: every size is in `rem`, so the phone's setting and the app's setting both work. When the text is large for the screen, the `big-text` rules give rows a second line instead of cutting names off.

## First open and demo mode

```
welcome --> first expense --> budget --> "Spent anything else this month?" --> short tour --> Home
   |
   +--> demo data   (another database)
   +--> restore a backup
```

```
petty-pocket         your data
petty-pocket-demo    the made-up student, filled again each time the demo opens
```

The demo is a separate database, not a mark on some rows. No code path can mix the two.

## Backup, restore and clear

- **Backup** saves every row to one `.json` file.
- **Restore** checks every field of every row first ([`parseBackup`](../src/domain/backup.ts)). A damaged file or another kind of file changes nothing. After a restore you can undo.
- **Clear all data** needs the word DELETE. It empties this app's database and settings on this device, and touches nothing else.

## Offline and updates

```
first visit:   browser --> website --> the app is stored on the device
after that:    browser --> stored app        (no internet needed)
new version:   "A new version is ready  [Update]"  --> switches when you tap it
```

A new version never replaces the app while it's open, so a half-typed entry can't be lost to a reload.

This part needs `https` or `localhost`. On another address, such as `http://192.168.1.20:4757` over your own Wi-Fi, the app works but can't be installed or opened offline.

## Publishing

```
git push --> GitHub runs npm test --ok--> npm run build --> GitHub Pages --> phones: "A new version is ready  [Update]"
                      |
                      +--fails--> nothing is published, the last good version stays online
```

The steps are in [`pages.yml`](../.github/workflows/pages.yml). The app uses relative addresses (`base: './'`), so the same build works in the folder `/petty-pocket/` on GitHub Pages and on localhost.

Only the app is published. Entries stay on each person's device, and an update doesn't touch them.

## Tests

| Command | What it does | Tests |
| --- | --- | ---: |
| `npm test` | The rules, the database and every screen, in a simulated browser | 144 |
| `npm run test:browser` | The built app in real Chrome: swipes, typing fast, Back, keyboard, offline, updates, the iPhone paths, and a look at about 53 screens in 10 setups | 31 |

The screen check walks through the app like a person. On each screen it looks for text that's cut off, buttons that are too small or covered, and text that's too faint. The 10 setups mix phone sizes, both languages, light and dark, the largest text, a PC, and two main colours that are hard to read (yellow and red).

To also save a picture of every screen, set `SHOTS` to a folder first. In PowerShell:

```
$env:SHOTS = 'test-shots'; npm run test:browser
```
