import { useId, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { useT } from '../i18n';

/** A few choices side by side, one of them on. */
export function Segmented<T extends string | number>({ label, value, options, onChange, className = '' }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-xl bg-subtle p-[3px] text-sm shadow-[inset_0_0_0_1px_var(--line)] ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-[9px] px-2.5 text-center ${o.value === value ? 'bg-thumb font-semibold shadow-[0_1px_2px_var(--shadow)]' : 'font-medium text-ink-2'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-[3.25rem] items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span id={id} className="block font-medium">{label}</span>
        {note ? <span className="block text-xs text-ink-2">{note}</span> : null}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} onClick={() => onChange(!checked)} className="grid h-11 w-14 shrink-0 place-items-center">
        <span className={`flex h-7 w-12 items-center rounded-full p-[3px] transition-colors ${checked ? 'justify-end bg-main' : 'justify-start bg-line-strong'}`}>
          <span className={`size-[22px] rounded-full shadow-[0_1px_2px_var(--shadow)] ${checked ? 'bg-on-main' : 'bg-knob'}`} />
        </span>
      </button>
    </div>
  );
}

/** The title of an inner settings page, with a way back. */
export function PageHeader({ title, back }: { title: string; back: string }) {
  const t = useT();
  return (
    <header className="sticky top-0 z-10 flex min-h-12 items-center gap-1 bg-page pl-2 pr-5">
      <Link to={back} aria-label={t.back} className="grid size-11 shrink-0 place-items-center">
        <ChevronLeft aria-hidden className="size-6" />
      </Link>
      <h1 className="text-xl font-semibold">{title}</h1>
    </header>
  );
}

/** A tappable line that leads somewhere. */
export function RowButton({ children, value, onClick, to }: { children: ReactNode; value?: ReactNode; onClick?: () => void; to?: string }) {
  const inner = (
    <>
      <span className="min-w-0 flex-1 font-medium">{children}</span>
      {value !== undefined ? <span className="num max-w-[55%] text-right text-ink-2">{value}</span> : null}
      <ChevronRight aria-hidden className="size-[1.125rem] shrink-0 text-ink-3" />
    </>
  );
  const style = 'flex min-h-[3.25rem] w-full items-center gap-2 rounded-none border-t border-line py-2 first:border-t-0';
  return to ? <Link to={to} className={style}>{inner}</Link> : <button type="button" onClick={onClick} className={style}>{inner}</button>;
}

const FIELD = 'h-12 w-full rounded-xl border border-line-strong bg-transparent px-3.5 outline-offset-0';
export function Field({ label, error, children }: { label: string; error?: string | null; children: (props: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ink-2">{label}</label>
      {children({ id, className: FIELD, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-over">{error}</p> : null}
    </div>
  );
}
export function Select(props: React.ComponentProps<'select'>) {
  return (
    <span className="relative block">
      <select {...props} className={`${props.className ?? FIELD} appearance-none pr-10`} />
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ink-2" />
    </span>
  );
}
