import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, vi } from 'vitest';
import { AppProviders } from '../app/Providers';
import { PettyDB } from '../db/db';
import { addEntry } from '../db/entries';
import { addRecurring, setBudget, type RecurringFields } from '../db/lists';
import { setSetting } from '../db/settings';
import { monthOf } from '../domain/dates';
import { accountId, categoryId } from '../domain/defaults';
import type { EntryDraft } from '../domain/entry';
import type { Transaction } from '../domain/types';
import { unpark } from '../features/entry/draft';

export const TODAY = '2026-12-23';
export const entry = (x: Partial<EntryDraft> = {}): EntryDraft => ({
  type: 'expense', date: TODAY, amount: 600, categoryId: categoryId('food'), accountId: accountId('tng'), toAccountId: null, person: '', direction: null, note: '', aaPending: false, oneOff: false, ...x,
});

interface Start {
  today?: string;
  path?: string;
  /** Set up on this day, so savings and recurring costs have a history. */
  since?: string;
  budget?: number | null;
  entries?: Partial<EntryDraft>[];
  recurring?: (Partial<RecurringFields> & { name: string; amount: number; day: number })[];
  /** Skips all of the above: a phone where the app was never opened. */
  empty?: boolean;
}

let count = 0;
afterEach(() => {
  cleanup();
  unpark();
  localStorage.clear();
  sessionStorage.clear();
  vi.useRealTimers();
});

/** Starts the whole app on its own databases, on a fixed day. */
export async function openApp({ today = TODAY, path = '/', since = today, budget = 100_000, entries = [], recurring = [], empty = false }: Start = {}) {
  // Only the date is fixed. Timers keep running, because the database and the messages need them.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T10:00:00`) });
  const name = `app-${++count}`;
  const real = new PettyDB(name);
  const demo = new PettyDB(`${name}-demo`);
  if (!empty) {
    await setSetting(real, 'startedOn', since);
    if (budget) await setBudget(real, monthOf(since), budget, since);
    for (const r of recurring) await addRecurring(real, { categoryId: categoryId('bills'), accountId: accountId('bank'), ...r }, since);
    for (const e of entries) await addEntry(real, entry(e), today);
    await setSetting(real, 'setup', 'done');
  }
  const Router = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  render(<AppProviders real={real} demo={demo} router={Router} />);
  await screen.findByRole('main');
  // No pause between keys, and no style lookups before each click: both only make the tests slower.
  const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });

  const rows = async (): Promise<Transaction[]> => (await real.transactions.toArray()).filter((e) => !e.deleted);
  const button = (label: string | RegExp) => screen.getByRole('button', { name: label });
  const tap = async (label: string | RegExp) => user.click(await screen.findByRole('button', { name: label }));
  const go = async (tab: string) => user.click(within(screen.getByRole('navigation')).getByRole('link', { name: tab }));
  /** Types an amount on the number pad. */
  const type = async (keys: string) => {
    const pad = within(await screen.findByRole('group', { name: 'Number pad' }));
    for (const key of keys) await user.click(pad.getByRole('button', { name: key === '<' ? 'Delete last digit' : key }));
  };
  const sheet = () => screen.findByRole('dialog');
  const sheetGone = () => waitFor(() => { if (screen.queryByRole('dialog')) throw new Error('A sheet is still open.'); });
  const undo = async () => user.click((await screen.findAllByRole('button', { name: 'Undo' })).at(-1)!);
  /** What the big number on Home says. */
  const headline = async (text: string) => waitFor(() => {
    const now = plain(screen.getByTestId('headline').textContent);
    if (now !== text) throw new Error(`Home says ${now}, expected ${text}`);
  });
  return { real, demo, user, rows, button, tap, go, type, sheet, sheetGone, undo, headline };
}

/** Amounts are joined with a space that never breaks; tests compare them with a normal one. */
export const plain = (text: string | null | undefined): string => (text ?? '').replace(/\u00a0/g, ' ');

/** Drags a row sideways by `dx`, the way a finger would. */
export function swipe(row: HTMLElement, dx: number): void {
  const at = (x: number) => ({ clientX: 300 + x, clientY: 200, pointerId: 1, button: 0, isPrimary: true, pointerType: 'touch' });
  act(() => {
    fireEvent.pointerDown(row, at(0));
    for (const part of [0.2, 0.5, 0.8, 1]) fireEvent.pointerMove(row, at(dx * part));
    fireEvent.pointerUp(row, at(dx));
  });
}
