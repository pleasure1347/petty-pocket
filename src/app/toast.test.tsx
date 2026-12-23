// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PrefsProvider } from './prefs';
import { ToastProvider, useHoldToasts, useToast } from './toast';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Sheet() {
  useHoldToasts('sheets');
  return <p>a sheet</p>;
}
function Page() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => toast.undoable('Saved lunch', async () => undefined)}>save</button>
      <button onClick={() => setOpen(!open)}>sheet</button>
      {open ? <Sheet /> : null}
    </>
  );
}
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const shown = () => screen.queryByText('Saved lunch') !== null;
const start = () => render(<PrefsProvider><ToastProvider><Page /></ToastProvider></PrefsProvider>);

it('offers undo for 6 seconds', () => {
  start();
  tap('save');
  pass(5900);
  expect(shown()).toBe(true);
  pass(200);
  expect(shown()).toBe(false);
});

it('waits while a sheet is open, comes back once, and then stops returning', () => {
  start();
  tap('save');
  pass(5000);
  tap('sheet');
  expect(shown()).toBe(false);
  pass(60_000);
  // One second was left. It gets three, so there's time to read it and reach Undo.
  tap('sheet');
  expect(shown()).toBe(true);
  pass(2500);
  expect(shown()).toBe(true);
  tap('sheet');
  tap('sheet');
  expect(shown()).toBe(false);
});
