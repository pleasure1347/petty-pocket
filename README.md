# Petty Pocket

A personal expense tracker for phone and PC. It opens with one number: what's left of this month's budget.

It works offline, needs no account, and keeps your data on your own device. Amounts are in Malaysian ringgit (RM).

## Use it

Open **https://pleasure1347.github.io/petty-pocket/** and install it, so it opens like an app and works offline:

- **iPhone**: in Safari, tap Share, then Add to Home Screen. Do this before you log anything, because what you log in Safari doesn't move into the app.
- **Android**: in Chrome, open the menu and choose Install app or Add to Home screen.
- **PC**: in Chrome or Edge, click the install icon in the address bar.

## What it does

- **Quick add**: an amount and a category are enough. The date is today, and the payment method is the one you used last.
- **Edit, delete, undo**: tap an entry to change it, swipe it left to delete it, undo for a few seconds.
- **Budget**: one amount a month. Home shows what's left, and what you can spend a day after the bills that are still due.
- **Savings**: each finished month adds what was left, or takes off what went over.
- **Recurring costs**: on the due day, rent and subscriptions are logged with one tap.
- **Shared bills (AA)**: log the full bill now and fill in your share later.
- **Transfers and repayments**: on a tab of their own, never counted as spending.
- **Search and filters**: by note, category, amount, date and type.
- **Demo mode**: three months of a made-up student, kept apart from your own entries.
- **Backup**: save everything to a file and restore it on any device.
- **Colours**: five ready-made themes or your own main colour, and a colour for each category.
- English and 中文, light and dark, four text sizes.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.22 or newer.

```
npm install
npm start
```

Then open http://localhost:4757. To look around first, choose "Look around with demo data".

| Command | What it does |
| --- | --- |
| `npm start` | Builds the app and serves it at http://localhost:4757 |
| `npm run phone` | The same, and prints a "Network" address for phones on the same Wi-Fi |
| `npm run dev` | Serves it at http://localhost:4756 and updates while you change the code |
| `npm test` | Tests the rules, the database and the screens |
| `npm run test:browser` | Tests the built app in Chrome, which has to be installed |
| `npm run icons` | Makes the app icons again after you change `assets/app-icon.jpg` (also needs Chrome) |

`npm start` and `npm run phone` can't run at the same time. Stop one with Ctrl+C first.

Over Wi-Fi the app can't be installed or used offline. Phones only allow that on an `https` address.

## Your data

Everything is stored in your browser, on your device. The app sends nothing anywhere.

- Another browser, another device or another address starts empty. Move your entries with **Settings > Save a backup file**.
- Deleting the browser's website data deletes your entries too, so save a backup now and then.
- Backups, exports, statements and keys don't belong in this repo. `.gitignore` leaves them out.

## How it's built

React, TypeScript and Vite. Dexie for the database (IndexedDB), Tailwind CSS for the styling.

```
src/domain     the rules: money, budget, savings, recurring costs
src/db         the only code that changes stored data
src/app        shared by every screen: open database, date, messages, navigation
src/ui         shared controls
src/features   the screens
src/i18n       every text, in English and 中文
e2e            tests in a real browser
assets         the picture the app icons are made from
```

[How it works](docs/how-it-works.md) explains each feature with a diagram and an example.

## Planned

1. Sync and backup with your own Google Sheet
2. A desktop app with more statistics
3. Export to CSV and Excel
4. Importing bank statements with AI
