import { BACKUP_VERSION, type BackupFile } from '../domain/backup';
import { defaultAccounts, defaultCategories } from '../domain/defaults';
import type { Row, Settings, Snapshot } from '../domain/types';
import { readAll, stamp, type PettyDB } from './db';
import { setSetting } from './settings';

export async function makeBackup(db: PettyDB, now = new Date()): Promise<BackupFile> {
  return { app: 'petty-pocket', version: BACKUP_VERSION, savedAt: now.toISOString(), data: await readAll(db) };
}

const TABLES = ['transactions', 'categories', 'accounts', 'budgets', 'recurring'] as const;

/**
 * Makes this device match the backup. Rows that aren't in the backup are marked as deleted, not
 * removed, and every row gets a new time, so once syncing exists the restored version wins everywhere.
 * Returns what was there before, for undo.
 */
export function restoreBackup(db: PettyDB, data: Snapshot): Promise<Snapshot> {
  return db.transaction('rw', db.tables, async () => {
    const before = await readAll(db);
    for (const name of TABLES) {
      const old = new Map((before[name] as Row[]).map((row) => [row.id, row]));
      const incoming = data[name] as Row[];
      const kept = new Set(incoming.map((row) => row.id));
      const restored = incoming.map((row) => ({ ...row, updatedAt: stamp(old.get(row.id)?.updatedAt) }));
      const gone = [...old.values()].filter((row) => !kept.has(row.id) && !row.deleted).map((row) => ({ ...row, deleted: 1 as const, updatedAt: stamp(row.updatedAt) }));
      await db.table(name).bulkPut([...restored, ...gone]);
    }
    for (const { key, value } of data.settings) {
      // When this device last saved a backup is its own business.
      if (key !== 'lastBackupAt') await setSetting(db, key, value as Settings[typeof key]);
    }
    if (!data.settings.some((s) => s.key === 'setup')) await setSetting(db, 'setup', 'done');
    return before;
  });
}

/** Back to a brand-new app. Really removes the rows, on this device only. */
export function clearAll(db: PettyDB): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.categories.bulkAdd(defaultCategories());
    await db.accounts.bulkAdd(defaultAccounts());
  });
}

/** Fills an empty database, used for the demo. */
export function fill(db: PettyDB, data: Snapshot): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await Promise.all([...TABLES, 'settings' as const].map((name) => db.table(name).bulkAdd(data[name])));
  });
}
