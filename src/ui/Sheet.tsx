import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useHoldToasts } from '../app/toast';
import { useT } from '../i18n';

const stack: symbol[] = [];

/** The phone's keyboard lies over the bottom of the page. This keeps its height in `--keyboard`, so a sheet can stand on top of it. */
function useKeyboardRoom(layer: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const update = () => {
      const covered = window.innerHeight - view.height - view.offsetTop;
      // Small differences are the browser's own bars, and zooming in also makes the visible part smaller.
      layer.current?.style.setProperty('--keyboard', covered > 100 && view.scale < 1.01 ? `${Math.round(covered)}px` : '0px');
    };
    update();
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
    };
  }, [layer]);
}

/**
 * A panel over the page. While it's open everything behind it is switched off (`inert`), so taps,
 * Tab and screen readers stay inside. Escape and the dimmed area close the top one. Focus goes
 * back to where it was afterwards.
 */
export function Sheet({ label, onClose, children, tall = false }: { label: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => void (close.current = onClose));
  useHoldToasts('sheets');
  useKeyboardRoom(layer);

  useLayoutEffect(() => {
    const id = Symbol();
    stack.push(id);
    const opener = document.activeElement as HTMLElement | null;
    const others = [...document.body.children].filter((el) => el !== layer.current && !el.hasAttribute('data-always') && !el.hasAttribute('inert'));
    others.forEach((el) => el.setAttribute('inert', ''));
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack.at(-1) === id && !e.defaultPrevented) {
        e.preventDefault();
        close.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      stack.splice(stack.indexOf(id), 1);
      others.forEach((el) => el.removeAttribute('inert'));
      window.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    // A tall sheet has its field at the top, out of the keyboard's way, so it stays where it is.
    <div ref={layer} className={`fixed inset-x-0 top-0 z-40 flex flex-col items-center justify-end ${tall ? 'bottom-0' : 'bottom-(--keyboard)'}`}>
      <div className="fixed inset-0 animate-fade bg-scrim" onClick={() => close.current()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`@container/page relative flex w-full max-w-[30rem] animate-sheet flex-col rounded-t-[22px] bg-raised outline-none ${
          tall ? 'h-[calc(100dvh-8px-env(safe-area-inset-top))] max-h-[54rem]' : 'max-h-[min(88dvh,calc(100%-12px))]'
        }`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A sheet with a title, a close button and scrolling content. */
export function TitledSheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const t = useT();
  return (
    <Sheet label={title} onClose={onClose}>
      <header className="flex min-h-14 items-center justify-between gap-2 pl-5 pr-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" aria-label={t.close} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-[10px]">
          <X aria-hidden className="size-[1.375rem]" />
        </button>
      </header>
      <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 ${footer ? 'pb-3' : 'pb-safe'}`}>{children}</div>
      {footer ? <footer className="border-t border-line px-5 pt-3 pb-safe">{footer}</footer> : null}
    </Sheet>
  );
}

/** Asks before something that can't simply be undone. */
export function Confirm({ title, children, confirm, danger, disabled, onConfirm, onClose }: { title: string; children: ReactNode; confirm: string; danger?: boolean; disabled?: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT();
  const id = useId();
  useEffect(() => document.getElementById(id)?.focus(), [id]);
  return (
    <TitledSheet
      title={title}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button id={id} onClick={onClose}>{t.cancel}</Button>
          <Button kind={danger ? 'danger' : 'primary'} disabled={disabled} onClick={onConfirm}>{confirm}</Button>
        </div>
      }
    >
      {children}
    </TitledSheet>
  );
}

const KINDS = {
  primary: 'bg-main text-on-main font-semibold',
  soft: 'bg-main-soft text-main-text font-semibold',
  outline: 'border border-line-strong font-medium',
  danger: 'bg-over text-on-over font-semibold',
  plain: 'text-ink-2 font-medium',
};
export function Button({ kind = 'outline', className = '', ...props }: { kind?: keyof typeof KINDS } & React.ComponentProps<'button'>) {
  return <button type="button" {...props} className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-2 text-center disabled:opacity-45 ${KINDS[kind]} ${className}`} />;
}
