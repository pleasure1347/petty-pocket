import { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useData } from '../app/data';
import { useLocalSheet } from '../app/nav';
import { usePeriod, useToday } from '../app/today';
import { expenses } from '../domain/budget';
import { monthOf } from '../domain/dates';
import { amount } from '../domain/money';
import { useT } from '../i18n';
import { TitledSheet } from './Sheet';

/** The month at the top of a screen. Tapping it opens a year with what was spent in each month. */
export function MonthButton({ label, onPick }: { label?: string; onPick?: () => void }) {
  const t = useT();
  const { month } = usePeriod();
  const { sheet, open, close } = useLocalSheet();
  return (
    <h1 className="-ml-2 min-w-0">
      <button type="button" aria-haspopup="dialog" onClick={() => open('month')} className="flex min-h-11 items-center gap-1 pl-2 pr-1.5 text-xl font-semibold">
        <span className="truncate">{label ?? t.date.month(month)}</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-2" />
      </button>
      {sheet === 'month' ? <MonthSheet onClose={close} onPick={onPick} /> : null}
    </h1>
  );
}

function MonthSheet({ onClose, onPick }: { onClose: () => void; onPick?: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const { month, setMonth } = usePeriod();
  const current = monthOf(useToday());
  const spent = useMemo(() => {
    const totals = new Map<string, number>();
    for (const e of expenses(ledger.transactions)) totals.set(monthOf(e.date), (totals.get(monthOf(e.date)) ?? 0) + e.amount);
    return totals;
  }, [ledger]);
  const [year, setYear] = useState(+month.slice(0, 4));
  const firstYear = Math.min(+current.slice(0, 4), +(ledger.transactions.at(-1)?.date.slice(0, 4) ?? current.slice(0, 4)));
  const arrow = 'grid size-11 place-items-center disabled:opacity-30';
  return (
    <TitledSheet title={t.period.choose} onClose={onClose}>
      <div className="flex items-center justify-between">
        <button type="button" aria-label={t.period.previous} disabled={year <= firstYear} onClick={() => setYear(year - 1)} className={arrow}><ChevronLeft aria-hidden className="size-6" /></button>
        <span className="num text-xl font-semibold" aria-live="polite">{year}</span>
        <button type="button" aria-label={t.period.next} disabled={year >= +current.slice(0, 4)} onClick={() => setYear(year + 1)} className={arrow}><ChevronRight aria-hidden className="size-6" /></button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 pb-2">
        {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((m) => {
          const on = m === month;
          const total = spent.get(m);
          return (
            <button
              key={m}
              type="button"
              disabled={m > current}
              aria-pressed={on}
              aria-label={`${t.date.month(m)}${m === current ? `${t.comma}${t.period.thisMonth}` : ''}${t.comma}${total ? `RM ${amount(total)}` : t.period.nothing}`}
              onClick={() => { setMonth(m); onPick?.(); onClose(); }}
              className={`min-h-15 rounded-xl px-1 text-center disabled:opacity-35 ${on ? 'bg-main-soft font-semibold shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle'}`}
            >
              <span className="block font-medium">{t.date.monthShort(m)}</span>
              <span className="num block min-h-[1lh] text-xs text-ink-2">{total ? amount(Math.round(total / 100) * 100, false) : m > current ? '' : '–'}</span>
            </button>
          );
        })}
      </div>
    </TitledSheet>
  );
}
