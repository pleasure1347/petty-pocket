import { isDate, isMonth } from './dates';
import { isId } from './ids';
import { MAX_AMOUNT } from './money';
import type { Snapshot } from './types';

export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: 'petty-pocket';
  version: number;
  savedAt: string;
  data: Snapshot;
}

export type BackupResult = { ok: true; savedAt: string; data: Snapshot } | { ok: false; reason: 'other' | 'newer' | 'damaged' };

type Check = (value: unknown) => boolean;
const text = (max: number): Check => (v) => typeof v === 'string' && v.length <= max;
const whole = (min: number, max: number): Check => (v) => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const oneOf = (...allowed: unknown[]): Check => (v) => allowed.includes(v);
const orNull = (check: Check): Check => (v) => v === null || check(v);
const flag: Check = (v) => typeof v === 'boolean';
const time = whole(0, 8.64e15);
const money = whole(1, MAX_AMOUNT);
const row = { id: isId as Check, updatedAt: time, deleted: oneOf(0, 1) };
const listItem = { ...row, builtin: orNull(text(40)), name: text(60), icon: text(40), order: whole(-1e6, 1e6), hidden: flag };

/** What every field of every table must look like. A file from elsewhere can't put anything else in the database. */
const shapes: { [T in Exclude<keyof Snapshot, 'settings'>]: { [F in keyof Snapshot[T][number]]: Check } } = {
  transactions: {
    ...row, type: oneOf('expense', 'income', 'transfer', 'repayment'), date: isDate, amount: money, categoryId: orNull(isId), accountId: orNull(isId),
    toAccountId: orNull(isId), person: text(60), direction: oneOf('in', 'out', null), note: text(200), aaPending: flag, oneOff: flag,
    recurringId: orNull(isId), recurringPeriod: orNull(isMonth), createdAt: time,
  },
  categories: { ...listItem, kind: oneOf('expense', 'income'), color: text(20) },
  accounts: listItem,
  budgets: { ...row, month: isMonth, amount: money },
  recurring: {
    ...row, name: text(60), amount: money, categoryId: isId, accountId: orNull(isId), day: whole(1, 31), startDate: isDate,
    skipped: (v) => Array.isArray(v) && v.every(isMonth), createdAt: time,
  },
};
const lastAccount: Check = (v) => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isId);
const settingShapes: Record<string, Check> = {
  startedOn: orNull(isDate), setup: oneOf('new', 'budget', 'tour', 'done'), lastAccount, lastToAccount: orNull(isId), lastBackupAt: orNull(time),
};

/** Copies only the known fields of each row, or gives null when anything is missing or wrong. */
function readRows(shape: Record<string, Check>, value: unknown): Record<string, unknown>[] | null {
  if (!Array.isArray(value)) return null;
  const rows: Record<string, unknown>[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const source = item as Record<string, unknown>;
    if (!Object.entries(shape).every(([field, check]) => check(source[field]))) return null;
    rows.push(Object.fromEntries(Object.keys(shape).map((field) => [field, source[field]])));
  }
  return new Set(rows.map((r) => r.id)).size === rows.length ? rows : null;
}

export function parseBackup(content: string): BackupResult {
  let file: Partial<BackupFile> | null;
  try {
    file = JSON.parse(content) as Partial<BackupFile> | null;
  } catch {
    return { ok: false, reason: 'other' };
  }
  if (typeof file !== 'object' || file === null || file.app !== 'petty-pocket') return { ok: false, reason: 'other' };
  if (typeof file.version !== 'number' || file.version > BACKUP_VERSION) return { ok: false, reason: 'newer' };
  const data = {} as Record<keyof Snapshot, unknown[]>;
  for (const [table, shape] of Object.entries(shapes)) {
    const rows = readRows(shape as Record<string, Check>, file.data?.[table as keyof Snapshot]);
    if (!rows) return { ok: false, reason: 'damaged' };
    data[table as keyof Snapshot] = rows;
  }
  const settings: unknown = file.data?.settings;
  if (!Array.isArray(settings)) return { ok: false, reason: 'damaged' };
  data.settings = settings.filter((s: { key?: string; value?: unknown; updatedAt?: unknown } | null) => s?.key !== undefined && settingShapes[s.key]?.(s.value) && time(s.updatedAt));
  return { ok: true, savedAt: typeof file.savedAt === 'string' ? file.savedAt : '', data: data as unknown as Snapshot };
}
