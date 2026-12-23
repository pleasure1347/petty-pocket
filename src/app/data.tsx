import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { clearAll, fill } from '../db/backup';
import { readAll, type PettyDB } from '../db/db';
import { demoData } from '../domain/demoData';
import { buildLedger, type Ledger } from '../domain/ledger';
import { useLang } from '../i18n';
import { STORAGE_PREFIX, usePrefs } from './prefs';
import { useToday } from './today';

interface Data {
  db: PettyDB;
  ledger: Ledger;
  demo: boolean;
  enterDemo: () => Promise<void>;
  leaveDemo: () => void;
  /** Deletes this device's data and settings. Only ever the real database, and only this app's own keys. */
  clearEverything: () => Promise<void>;
}
const DataContext = createContext<Data | null>(null);

/** Demo mode lasts until it's left or the app is closed, and never changes the real data. */
const DEMO_FLAG = `${STORAGE_PREFIX}demo`;
const demoFlag = (value?: string | null): string | null => {
  try {
    if (value === null) sessionStorage.removeItem(DEMO_FLAG);
    else if (value !== undefined) sessionStorage.setItem(DEMO_FLAG, value);
    return sessionStorage.getItem(DEMO_FLAG);
  } catch {
    return null;
  }
};

export function DataProvider({ real, demo: demoDb, children }: { real: PettyDB; demo: PettyDB; children: ReactNode }) {
  const today = useToday();
  const lang = useLang();
  const { reset } = usePrefs();
  const [demo, setDemo] = useState(false);
  const [starting, setStarting] = useState(() => demoFlag() !== null);

  const enterDemo = useCallback(async () => {
    await fill(demoDb, demoData(today, lang));
    demoFlag('on');
    setDemo(true);
  }, [demoDb, today, lang]);
  const leaveDemo = useCallback(() => {
    demoFlag(null);
    setDemo(false);
  }, []);
  const clearEverything = useCallback(async () => {
    await clearAll(real);
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
    } catch {
      // Storage is blocked, so there was nothing to clear.
    }
    reset();
  }, [real, reset]);

  // Reloading the page inside the demo stays in the demo, with fresh data.
  useEffect(() => {
    if (!starting) return;
    void enterDemo().catch(leaveDemo).finally(() => setStarting(false));
    // Only once, when the app starts.
    // eslint-disable-next-line
  }, []);

  if (starting) return null;
  const actions = { demo, enterDemo, leaveDemo, clearEverything };
  // The key gives each database its own reader, so demo rows never flash up among real ones.
  return (
    <Reader key={demo ? 'demo' : 'real'} db={demo ? demoDb : real} actions={actions}>
      {children}
    </Reader>
  );
}

function Reader({ db, actions, children }: { db: PettyDB; actions: Omit<Data, 'db' | 'ledger'>; children: ReactNode }) {
  // Runs again by itself after every change, from this window or another one.
  const rows = useLiveQuery(() => readAll(db), [db]);
  const ledger = useMemo(() => (rows ? buildLedger(rows) : null), [rows]);
  if (!ledger) return null;
  return <DataContext value={{ db, ledger, ...actions }}>{children}</DataContext>;
}

export function useData(): Data {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData needs <DataProvider>');
  return value;
}
