import type { Account, Category, CategoryKind } from './types';

/**
 * The starting lists. Their IDs are fixed, not random: every device starts with the same rows,
 * so syncing two devices later gives one "Food", not two. `updatedAt: 0` lets any real edit win.
 */
const expense: [builtin: string, icon: string, color: string][] = [
  ['food', 'utensils', 'orange'],
  ['coffee', 'coffee', 'brown'],
  ['transport', 'tram', 'blue'],
  ['groceries', 'basket', 'olive'],
  ['bills', 'receipt', 'pink'],
  ['shopping', 'bag', 'cyan'],
  ['entertainment', 'clapperboard', 'gold'],
  ['accommodation', 'house', 'violet'],
  ['health', 'heart', 'red'],
  ['education', 'graduation', 'indigo'],
  ['care', 'scissors', 'purple'],
  ['gifts', 'gift', 'rose'],
  ['travel', 'plane', 'teal'],
  ['others', 'shapes', 'grey'],
];
const income: [builtin: string, icon: string][] = [
  ['salary', 'briefcase'],
  ['side', 'laptop'],
  ['bonus', 'award'],
  ['allowance', 'coins'],
  ['otherIncome', 'shapes'],
];
const accounts: [builtin: string, icon: string][] = [
  ['tng', 'wallet'],
  ['bank', 'landmark'],
  ['cash', 'banknote'],
  ['card', 'card'],
];

const n = (i: number) => String(i + 1).padStart(12, '0');
export const categoryId = (builtin: string): string => {
  const i = expense.findIndex(([key]) => key === builtin);
  return i >= 0 ? `ca7e6000-0000-4000-8000-${n(i)}` : `ca7e6001-0000-4000-8000-${n(income.findIndex(([key]) => key === builtin))}`;
};
export const accountId = (builtin: string): string => `acc00000-0000-4000-8000-${n(accounts.findIndex(([key]) => key === builtin))}`;

const category = (kind: CategoryKind, builtin: string, icon: string, color: string, order: number): Category => ({
  id: categoryId(builtin), kind, builtin, name: '', icon, color, order, hidden: false, updatedAt: 0, deleted: 0,
});

export const defaultCategories = (): Category[] => [
  ...expense.map(([key, icon, color], i) => category('expense', key, icon, color, i)),
  ...income.map(([key, icon], i) => category('income', key, icon, 'green', i)),
];
export const defaultAccounts = (): Account[] =>
  accounts.map(([builtin, icon], order) => ({ id: accountId(builtin), builtin, name: '', icon, order, hidden: false, updatedAt: 0, deleted: 0 }));

/** The budget row for a month. One per month, so two devices can't create two. */
export const budgetId = (month: string): string => `b0d6e700-0000-4000-8000-${month.replace('-', '').padStart(12, '0')}`;
