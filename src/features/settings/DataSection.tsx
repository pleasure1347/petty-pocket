import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { useToast } from '../../app/toast';
import { usePeriod, useToday } from '../../app/today';
import { makeBackup, restoreBackup } from '../../db/backup';
import { setSetting } from '../../db/settings';
import { parseBackup } from '../../domain/backup';
import { monthOf, toDateStr } from '../../domain/dates';
import type { Snapshot } from '../../domain/types';
import { useT } from '../../i18n';
import { giveFile } from '../../lib/files';
import { Field, RowButton } from '../../ui/controls';
import { Button, Confirm } from '../../ui/Sheet';

const MAX_FILE = 50 * 1024 * 1024;

/** Picks a backup file, shows what's in it, and only then replaces the data. */
export function useRestore(onDone?: () => void) {
  const t = useT();
  const { db, ledger } = useData();
  const toast = useToast();
  const today = useToday();
  const { setMonth } = usePeriod();
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<{ data: Snapshot; savedAt: string } | null>(null);

  const read = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = file.size > MAX_FILE ? ({ ok: false, reason: 'other' } as const) : parseBackup(await file.text());
      if (result.ok) setFound(result);
      else toast.show({ text: t.restore[result.reason] });
    } catch {
      toast.show({ text: t.restore.other });
    }
  };
  const restore = async () => {
    if (!found) return;
    const { data } = found;
    setFound(null);
    try {
      const before = await restoreBackup(db, data);
      setMonth(monthOf(today));
      toast.undoable(t.toast.restored, () => restoreBackup(db, before));
      onDone?.();
    } catch {
      toast.failed();
    }
  };
  const saved = found && !Number.isNaN(Date.parse(found.savedAt)) ? t.date.day(toDateStr(new Date(found.savedAt)), today) : '?';
  const element = (
    <>
      <input ref={input} type="file" accept=".json,application/json" hidden data-testid="restore-file" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {found ? (
        <Confirm title={t.restore.title} confirm={t.restore.confirm} onConfirm={() => void restore()} onClose={() => setFound(null)}>
          <p>{t.restore.body(found.data.transactions.filter((e) => !e.deleted).length, saved)}</p>
          {ledger.transactions.length ? <p className="mt-2 pb-2 font-medium">{t.restore.replaces(ledger.transactions.length)}</p> : null}
        </Confirm>
      ) : null}
    </>
  );
  return { element, pick: () => input.current?.click() };
}

export function BackupRows() {
  const t = useT();
  const { db, ledger } = useData();
  const today = useToday();
  const toast = useToast();
  const { element, pick } = useRestore();
  const { lastBackupAt } = ledger.settings;
  const save = async () => {
    try {
      const file = await makeBackup(db);
      if (!(await giveFile(`petty-pocket-backup-${today}.json`, JSON.stringify(file), 'application/json'))) return;
      await setSetting(db, 'lastBackupAt', Date.now());
      toast.show({ text: t.toast.backedUp });
    } catch {
      toast.failed();
    }
  };
  return (
    <>
      <RowButton onClick={() => void save()}>
        {t.settings.backup}
        <span className="block text-xs font-normal text-ink-2">{lastBackupAt ? t.settings.backupLast(t.date.day(toDateStr(new Date(lastBackupAt)), today)) : t.settings.backupNever}</span>
      </RowButton>
      <RowButton onClick={pick}>{t.settings.restore}</RowButton>
      {element}
    </>
  );
}

/** Clears this device only. Needs the word DELETE typed out. */
export function DangerZone() {
  const t = useT();
  const { ledger, clearEverything } = useData();
  const { setMonth } = usePeriod();
  const today = useToday();
  const toast = useToast();
  const navigate = useNavigate();
  const { sheet, open, close } = useLocalSheet();
  const [typed, setTyped] = useState('');
  const sure = typed.trim().toUpperCase() === 'DELETE';
  const clear = async () => {
    if (!sure) return;
    try {
      await clearEverything();
      setMonth(monthOf(today));
      void navigate('/', { replace: true });
      toast.show({ text: t.toast.cleared });
    } catch {
      toast.failed();
    }
  };
  return (
    <section className="mt-8 rounded-[14px] border border-over p-4">
      <h2 className="font-semibold text-over">{t.settings.danger}</h2>
      <p className="mb-3 mt-1 text-xs text-ink-2">{t.settings.clearNote}</p>
      <Button kind="danger" className="w-full" onClick={() => { setTyped(''); open('clear'); }}>{t.settings.clear}</Button>
      {sheet === 'clear' ? (
        <Confirm danger title={t.clear.title} confirm={t.clear.confirm} disabled={!sure} onConfirm={() => void clear()} onClose={close}>
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); void clear(); }}>
            <p className="mb-4">{t.clear.body(ledger.transactions.length)}</p>
            <Field label={t.clear.type}>{(p) => <input {...p} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />}</Field>
            <div className="h-3" />
          </form>
        </Confirm>
      ) : null}
    </section>
  );
}
