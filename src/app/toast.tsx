import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n';

interface ToastInput {
  text: string;
  action?: { label: string; run: () => void };
  /** Stays until it's acted on. */
  sticky?: boolean;
}
/** `level`: how many sheets were open when it appeared. */
type Toast = ToastInput & { id: number; level: number };
/** How long a message still has. Its clock stands still while it's held back. */
interface Clock {
  level: number;
  left: number;
  since: number;
  /** It was held back before. */
  waited: boolean;
  timer?: ReturnType<typeof setTimeout>;
}
interface Held {
  sheets: number;
  pads: number;
}

const ToastContext = createContext<{ show: (toast: ToastInput) => void; hold: (what: keyof Held) => () => void } | null>(null);
/** Long enough to read and reach Undo. */
export const UNDO_MS = 6000;
const PLAIN_MS = 3000;
const MAX = 3;

const isShown = ({ level }: { level: number }, held: Held) => !held.pads && level >= held.sheets;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [held, setHeld] = useState<Held>({ sheets: 0, pads: 0 });
  const now = useRef(held);
  const next = useRef(0);
  const clocks = useRef(new Map<number, Clock>());

  const close = useCallback((id: number) => {
    clearTimeout(clocks.current.get(id)?.timer);
    clocks.current.delete(id);
    setToasts((all) => all.filter((t) => t.id !== id));
  }, []);
  /** Starts and stops the clocks, so that only messages on screen use up their time. */
  const runClocks = useCallback(() => {
    for (const [id, clock] of clocks.current) {
      const on = isShown(clock, now.current);
      if (on && !clock.timer) {
        clock.since = performance.now();
        clock.timer = setTimeout(() => close(id), clock.left);
      } else if (!on && clock.timer) {
        clearTimeout(clock.timer);
        clock.timer = undefined;
        clock.left -= performance.now() - clock.since;
        // The first time there's enough left to read it and reach Undo once it's back. After that it doesn't keep returning.
        if (!clock.waited) clock.left = Math.max(PLAIN_MS, clock.left);
        else if (clock.left < 1000) close(id);
        clock.waited = true;
      }
    }
  }, [close]);
  const show = useCallback((toast: ToastInput) => {
    const id = ++next.current;
    const level = now.current.sheets;
    // Several deletes in a row each keep their own Undo; only the oldest gives way.
    setToasts((all) => [...all, { ...toast, id, level }].slice(-MAX));
    if (!toast.sticky) clocks.current.set(id, { level, left: toast.action ? UNDO_MS : PLAIN_MS, since: 0, waited: false });
    runClocks();
  }, [runClocks]);
  const hold = useCallback((what: keyof Held) => {
    const change = (by: 1 | -1) => {
      now.current = { ...now.current, [what]: now.current[what] + by };
      const { sheets } = now.current;
      setHeld(now.current);
      // What happened inside a sheet belongs to the page once that sheet is closed ("Saved …"), so the next sheet hides it too.
      setToasts((all) => (all.some((t) => t.level > sheets) ? all.map((t) => ({ ...t, level: Math.min(t.level, sheets) })) : all));
      for (const clock of clocks.current.values()) clock.level = Math.min(clock.level, sheets);
      runClocks();
    };
    change(1);
    return () => change(-1);
  }, [runClocks]);
  const value = useMemo(() => ({ show, hold }), [show, hold]);

  return (
    <ToastContext value={value}>
      {children}
      {createPortal(
        // `data-always`: stays usable while a sheet is open.
        <div data-always role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[30rem] flex-col gap-2 px-4">
          {toasts.filter((t) => isShown(t, held)).map((t) => (
            <div key={t.id} className="pointer-events-auto flex min-h-[3.25rem] animate-toast items-center justify-between gap-2 rounded-[14px] bg-toast py-1 pl-4 pr-1.5 text-on-toast shadow-[0_12px_32px_var(--shadow)]">
              <span className="line-clamp-2 min-w-0 break-words">{t.text}</span>
              {t.action ? (
                <button
                  type="button"
                  className="min-h-11 shrink-0 rounded-[10px] px-3.5 font-semibold text-toast-action"
                  onClick={() => {
                    close(t.id);
                    t.action!.run();
                  }}
                >
                  {t.action.label}
                </button>
              ) : null}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext>
  );
}

function useToasts() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast needs <ToastProvider>');
  return value;
}

/**
 * Keeps messages from covering what's being used. They come back, Undo included, once this closes.
 * `sheets`: messages from before the sheet opened wait; what happens inside it still shows.
 * `pads`: everything waits, because a message would lie right on the number pad.
 */
export function useHoldToasts(what: keyof Held): void {
  const { hold } = useToasts();
  useEffect(() => hold(what), [hold, what]);
}

export function useToast() {
  const { show } = useToasts();
  const t = useT();
  return useMemo(
    () => ({
      show,
      /** A message with Undo. If undoing fails, it says so. */
      undoable: (text: string, undo: () => Promise<unknown>) =>
        show({ text, action: { label: t.undo, run: () => void undo().catch(() => show({ text: t.toast.failed })) } }),
      failed: () => show({ text: t.toast.failed }),
    }),
    [show, t],
  );
}
