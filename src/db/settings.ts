import type { DateStr } from '../domain/dates';
import { defaultSettings } from '../domain/ledger';
import type { Settings } from '../domain/types';
import { stamp, type PettyDB } from './db';

export async function getSetting<K extends keyof Settings>(db: PettyDB, key: K): Promise<Settings[K]> {
  return ((await db.settings.get(key))?.value as Settings[K] | undefined) ?? defaultSettings[key];
}

export async function setSetting<K extends keyof Settings>(db: PettyDB, key: K, value: Settings[K]): Promise<void> {
  const before = await db.settings.get(key);
  await db.settings.put({ key, value, updatedAt: stamp(before?.updatedAt) });
}

/** Remembers the first day of real use; savings count from the first full month after it. */
export async function markStarted(db: PettyDB, today: DateStr): Promise<void> {
  if ((await getSetting(db, 'startedOn')) === null) await setSetting(db, 'startedOn', today);
}
