import { useEffect, useRef, type ReactNode } from 'react';
import { Check, Delete } from 'lucide-react';
import type { PadKey } from '../domain/amountInput';
import { useT } from '../i18n';

const KEYS: PadKey[] = ['1', '2', '3', 'del', '4', '5', '6', '7', '8', '9', '.', '0', '00'];

/**
 * The number pad with a tall main button. Keys react when touched, not when released, so typing
 * with two thumbs never loses a digit. A real keyboard works too: digits, dot, Backspace, Enter.
 */
export function NumberPad({ onKey, onDone, done, doneIcon, ready, celebrate = false }: { onKey: (key: PadKey) => void; onDone: () => void; done: string; doneIcon?: ReactNode; ready: boolean; celebrate?: boolean }) {
  const t = useT();
  const live = useRef({ onKey, onDone });
  useEffect(() => void (live.current = { onKey, onDone }));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || target?.closest('[inert]')) return;
      if (e.key === 'Enter') {
        // On a button or link, Enter belongs to that button; in the note field it saves.
        if (target?.closest('button, a, select, input[type="date"]')) return;
        e.preventDefault();
        live.current.onDone();
        return;
      }
      if (target?.closest('input, textarea, select')) return;
      const key = e.key === 'Backspace' ? 'del' : e.key === ',' ? '.' : e.key;
      if (/^([0-9]|\.|del)$/.test(key)) {
        e.preventDefault();
        live.current.onKey(key as PadKey);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div role="group" aria-label={t.add_.pad} className="grid grid-cols-4 gap-1.5" style={{ gridAutoRows: 'clamp(44px, 6.9dvh, 58px)' }}>
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={key === 'del' ? t.add_.deleteDigit : key}
          onPointerDown={(e) => e.button === 0 && onKey(key)}
          onClick={(e) => e.detail === 0 && onKey(key)}
          className={`grid place-items-center rounded-xl bg-subtle shadow-[inset_0_0_0_1px_var(--line)] text-[1.5rem] font-medium leading-none ${key === 'del' ? 'col-start-4 row-start-1' : ''}`}
        >
          {key === 'del' ? <Delete aria-hidden className="size-6" /> : key}
        </button>
      ))}
      <button
        type="button"
        onClick={onDone}
        className={`col-start-4 row-span-3 row-start-2 flex flex-col items-center justify-center gap-1.5 rounded-xl px-1 text-center text-lg font-semibold ${ready ? 'bg-main text-on-main' : 'bg-main-soft text-main-text'}`}
      >
        <span className={celebrate ? 'animate-check' : ''}>{doneIcon ?? <Check aria-hidden className="size-7" strokeWidth={2.5} />}</span>
        {done}
      </button>
    </div>
  );
}
