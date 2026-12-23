import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { useToast } from '../../app/toast';
import { usePeriod, useToday } from '../../app/today';
import { deleteEntry, undoEntry } from '../../db/entries';
import { expenses, sum } from '../../domain/budget';
import { isDate } from '../../domain/dates';
import { applyFilter, groupByDay, isFiltered, isMoneyMove, noFilter, type EntryFilter, type TypeFilter } from '../../domain/filter';
import { amount, parseAmount, rm, shortRm } from '../../domain/money';
import type { Transaction } from '../../domain/types';
import { categoryName, dayTitle, entryTitle, useT, type Messages } from '../../i18n';
import { Field, Segmented } from '../../ui/controls';
import { CategoryChip } from '../../ui/icons';
import { MonthButton } from '../../ui/MonthPicker';
import { Button, TitledSheet } from '../../ui/Sheet';
import { SwipeRow } from '../../ui/SwipeRow';
import { EntryRow } from './EntryRow';

type Tab = 'spending' | 'moves';
/** Rows drawn at first; more follow as the end comes near. */
const PAGE = 150;

function fromAddress(params: URLSearchParams): EntryFilter {
  const type = params.get('type');
  return {
    ...noFilter,
    type: type === 'aa' || type === 'expense' || type === 'income' ? type : 'all',
    categoryIds: params.get('categories')?.split(',').filter(Boolean) ?? [],
    dates: params.get('dates') === 'all' ? 'all' : 'month',
  };
}

export function EntriesPage() {
  const t = useT();
  const { db, ledger } = useData();
  const { month } = usePeriod();
  const today = useToday();
  const toast = useToast();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'moves' ? 'moves' : 'spending');
  const [filter, setFilter] = useState(() => fromAddress(params));
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const { sheet, open, close } = useLocalSheet();
  const change = (fields: Partial<EntryFilter>) => {
    setFilter((f) => ({ ...f, ...fields }));
    setLimit(PAGE);
    // The new list starts at its top, wherever the old one was scrolled to.
    document.getElementById('page')?.scrollTo?.({ top: 0 });
  };

  const pool = useMemo(() => ledger.transactions.filter((e) => isMoneyMove(e) === (tab === 'moves')), [ledger, tab]);
  const titleOf = useMemo(() => (e: Transaction) => `${entryTitle(t, ledger, e)} ${e.note}`, [t, ledger]);
  const shown = useMemo(() => applyFilter(pool, filter, month, titleOf), [pool, filter, month, titleOf]);
  const filtered = isFiltered(filter);
  const elsewhere = useMemo(
    () => (filtered && filter.dates !== 'all' ? applyFilter(pool, { ...filter, dates: 'all' }, month, titleOf).length - shown.length : 0),
    [filtered, pool, filter, month, titleOf, shown.length],
  );
  const days = useMemo(() => groupByDay(shown.slice(0, limit)), [shown, limit]);

  async function remove(entry: Transaction) {
    setOpenRow(null);
    try {
      const done = await deleteEntry(db, entry.id);
      if (done) toast.undoable(t.toast.deleted(entryTitle(t, ledger, entry), rm(entry.amount)), () => undoEntry(db, done));
    } catch {
      toast.failed();
    }
  }

  const spent = sum(expenses(shown));
  const dateLabel = filter.dates === 'month' ? undefined : filter.dates === 'all' ? t.entries.allDates : rangeLabel(t, filter.dates, today);

  return (
    <>
      <header className="sticky top-0 z-10 bg-page">
        <div className="flex min-h-12 items-center justify-between gap-3 px-5">
          <MonthButton label={dateLabel} onPick={() => change({ dates: 'month' })} />
          <span className="num shrink-0 text-xs text-ink-2" aria-live="polite">{filtered ? t.entries.found(shown.length) : t.entries.count(shown.length)}</span>
        </div>
        <div className="px-5">
          <Segmented label={t.tabs.entries} value={tab} onChange={(next) => { setTab(next); setOpenRow(null); change({ type: 'all', categoryIds: [] }); }} options={[{ value: 'spending', label: t.entries.tabs.spending }, { value: 'moves', label: t.entries.tabs.moves }]} />
          <label className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-raised pl-3 pr-1">
            <Search aria-hidden className="size-[1.125rem] shrink-0 text-ink-2" />
            <input type="search" value={filter.text} onChange={(e) => change({ text: e.target.value })} placeholder={t.entries.search} aria-label={t.entries.search} enterKeyHint="search" autoComplete="off" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="h-full min-w-0 flex-1 appearance-none bg-transparent outline-none" />
            {filter.text ? <button type="button" aria-label={t.entries.clearSearch} onClick={() => change({ text: '' })} className="grid size-11 shrink-0 place-items-center"><X aria-hidden className="size-[1.125rem] text-ink-2" /></button> : null}
          </label>
          <Pills filter={filter} tab={tab} onOpen={open} />
          {filtered ? (
            <div className="flex items-center justify-between gap-3 text-xs text-ink-2">
              <span className="num">{spent ? t.entries.spent(rm(spent)) : ''}</span>
              <button type="button" onClick={() => change(noFilter)} className="-mr-2 min-h-11 px-2 font-semibold text-main-text">{t.entries.clearFilters}</button>
            </div>
          ) : null}
        </div>
      </header>

      <div className="pb-24 pt-1.5">
        {tab === 'moves' && !filtered ? <p className="px-5 pb-1 pt-2 text-xs text-ink-2">{t.entries.movesNote}</p> : null}
        {days.map((day) => (
          <section key={day.date} aria-label={dayTitle(t, day.date, today)}>
            <h2 className="flex items-baseline justify-between gap-3 px-5 pb-1 pt-2.5 text-xs">
              <span className="font-semibold">{dayTitle(t, day.date, today)}</span>
              {day.spent ? <span className="num text-ink-2">{t.entries.spent(rm(day.spent))}</span> : null}
            </h2>
            {day.entries.map((entry) => (
              <SwipeRow key={entry.id} label={t.entries.delete} open={openRow === entry.id} onOpen={(on) => setOpenRow(on ? entry.id : null)} onDelete={() => void remove(entry)}>
                <EntryRow entry={entry} inset />
              </SwipeRow>
            ))}
          </section>
        ))}
        {shown.length > limit ? <More key={limit} onReach={() => setLimit((n) => n + PAGE)} /> : null}
        {!shown.length ? (
          <p className="px-5 pt-12 text-center text-ink-2">{filtered ? t.entries.noMatch : (tab === 'moves' ? t.entries.noneMoves : t.entries.none)(t.date.month(month))}</p>
        ) : null}
        {elsewhere > 0 ? (
          <div className="px-5 pt-5 text-center">
            <p className="num mb-2 text-ink-2">{t.entries.elsewhere(elsewhere)}</p>
            <Button kind="soft" className="mx-auto" onClick={() => change({ dates: 'all' })}>{t.entries.searchAll}</Button>
          </div>
        ) : null}
      </div>
      {sheet && sheet !== 'month' ? <FilterSheet name={sheet} tab={tab} filter={filter} onChange={change} onClose={close} /> : null}
    </>
  );
}

/** Draws the next rows when it scrolls into view. */
function More({ onReach }: { onReach: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver((seen) => seen.some((s) => s.isIntersecting) && onReach(), { rootMargin: '600px' });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [onReach]);
  return <div ref={ref} className="h-10" />;
}

const rangeLabel = (t: Messages, { from, to }: { from: string | null; to: string | null }, today: string): string =>
  from && to ? t.date.range(t.date.day(from, today), t.date.day(to, today)) : from ? t.date.from(t.date.day(from, today)) : to ? t.date.until(t.date.day(to, today)) : t.entries.allDates;

function Pills({ filter, tab, onOpen }: { filter: EntryFilter; tab: Tab; onOpen: (name: string) => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const [first] = filter.categoryIds;
  const range = filter.min !== null && filter.max !== null ? t.entries.between(shortRm(filter.min), shortRm(filter.max)) : filter.min !== null ? t.entries.atLeast(shortRm(filter.min)) : filter.max !== null ? t.entries.atMost(shortRm(filter.max)) : null;
  const pills: [name: string, label: string, value: string | null][] = [
    ...(tab === 'spending' ? [['category', t.entries.category, first === undefined ? null : filter.categoryIds.length > 1 ? t.entries.more(categoryName(t, ledger.category(first)), filter.categoryIds.length - 1) : categoryName(t, ledger.category(first))] as [string, string, string | null]] : []),
    ['amount', t.entries.amount, range],
    ['date', t.entries.date, filter.dates === 'month' ? null : filter.dates === 'all' ? t.entries.allDates : rangeLabel(t, filter.dates, today)],
    ['type', t.entries.type, filter.type === 'all' ? null : t.entries.types[filter.type]],
  ];
  // When four don't fit side by side (large text, long values) it's two and two, not three and one.
  const letters = [...pills.map(([, label, value]) => value ?? label).join('')].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0);
  const wrap = pills.length < 4 ? '' : letters > 24 ? 'min-w-[40%]' : '@max-[19.9rem]:min-w-[40%]';
  return (
    <div className="@container flex flex-wrap gap-1.5 py-2">
      {pills.map(([name, label, value]) => (
        <button key={name} type="button" aria-haspopup="dialog" aria-label={value ? `${label}: ${value}` : label} onClick={() => onOpen(name)} className={`flex min-h-11 max-w-full flex-auto items-center justify-center gap-1 rounded-xl px-1.5 text-xs font-semibold ${wrap} ${value ? 'bg-ink text-page' : 'border border-line-strong'}`}>
          <span className="truncate">{value ?? label}</span>
          <ChevronDown aria-hidden className={`size-[0.9375rem] shrink-0 ${value ? '' : 'text-ink-2'}`} />
        </button>
      ))}
    </div>
  );
}

function Choice({ on, onPick, children, multiple = false }: { on: boolean; onPick: () => void; children: React.ReactNode; multiple?: boolean }) {
  return (
    <button type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={on} onClick={onPick} className="flex min-h-[3.25rem] w-full items-center gap-3 rounded-none border-t border-line py-1.5 first:border-t-0">
      <span className="flex min-w-0 flex-1 items-center gap-3 font-medium">{children}</span>
      <Check aria-hidden className={`size-5 shrink-0 text-main-text ${on ? '' : 'invisible'}`} strokeWidth={2.5} />
    </button>
  );
}

function FilterSheet({ name, tab, filter, onChange, onClose }: { name: string; tab: Tab; filter: EntryFilter; onChange: (fields: Partial<EntryFilter>) => void; onClose: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const { month } = usePeriod();
  const today = useToday();
  const [min, setMin] = useState(filter.min === null ? '' : amount(filter.min));
  const [max, setMax] = useState(filter.max === null ? '' : amount(filter.max));
  const footer = <Button kind="primary" className="w-full" onClick={onClose}>{t.done}</Button>;

  if (name === 'category') {
    const toggle = (id: string) => onChange({ categoryIds: filter.categoryIds.includes(id) ? filter.categoryIds.filter((c) => c !== id) : [...filter.categoryIds, id] });
    return (
      <TitledSheet title={t.entries.category} onClose={onClose} footer={footer}>
        {(['expense', 'income'] as const).map((kind) => (
          <div key={kind} role="group" aria-label={t.lists[kind]} className="pb-3">
            <h3 className="pb-1 text-xs font-medium text-ink-2">{t.lists[kind]}</h3>
            {ledger.categories.filter((c) => c.kind === kind && (!c.hidden || ledger.transactions.some((e) => e.categoryId === c.id))).map((c) => (
              <Choice key={c.id} multiple on={filter.categoryIds.includes(c.id)} onPick={() => toggle(c.id)}><CategoryChip category={c} size={2} /><span className="truncate">{categoryName(t, c)}</span></Choice>
            ))}
          </div>
        ))}
      </TitledSheet>
    );
  }
  if (name === 'amount') {
    return (
      <TitledSheet title={t.entries.amount} onClose={onClose} footer={footer}>
        <div className="grid grid-cols-2 gap-3 pb-2">
          <Field label={`${t.entries.min} (RM)`}>{(p) => <input {...p} inputMode="decimal" autoComplete="off" value={min} placeholder="0" onChange={(e) => { setMin(e.target.value); onChange({ min: parseAmount(e.target.value) }); }} />}</Field>
          <Field label={`${t.entries.max} (RM)`}>{(p) => <input {...p} inputMode="decimal" autoComplete="off" value={max} placeholder="–" onChange={(e) => { setMax(e.target.value); onChange({ max: parseAmount(e.target.value) }); }} />}</Field>
        </div>
      </TitledSheet>
    );
  }
  if (name === 'date') {
    const custom = typeof filter.dates === 'object' ? filter.dates : null;
    const set = (side: 'from' | 'to', value: string) => onChange({ dates: { from: custom?.from ?? null, to: custom?.to ?? null, [side]: isDate(value) && value >= '2000' ? value : null } });
    return (
      <TitledSheet title={t.entries.date} onClose={onClose} footer={footer}>
        <div role="radiogroup" aria-label={t.entries.date}>
          <Choice on={filter.dates === 'month'} onPick={() => onChange({ dates: 'month' })}>{t.entries.monthOnly(t.date.month(month))}</Choice>
          <Choice on={filter.dates === 'all'} onPick={() => onChange({ dates: 'all' })}>{t.entries.allDates}</Choice>
          <Choice on={custom !== null} onPick={() => onChange({ dates: custom ?? { from: `${month}-01`, to: null } })}>{t.entries.custom}</Choice>
        </div>
        {custom ? (
          <div className="grid grid-cols-2 gap-3 pb-2 pt-1">
            <Field label={t.entries.fromDate}>{(p) => <input {...p} type="date" defaultValue={custom.from ?? ''} max={custom.to ?? today} onChange={(e) => set('from', e.target.value)} />}</Field>
            <Field label={t.entries.toDate}>{(p) => <input {...p} type="date" defaultValue={custom.to ?? ''} min={custom.from ?? undefined} max={today} onChange={(e) => set('to', e.target.value)} />}</Field>
          </div>
        ) : null}
      </TitledSheet>
    );
  }
  if (name !== 'type') return null;
  const types: TypeFilter[] = tab === 'moves' ? ['all', 'transfer', 'repayment'] : ['all', 'expense', 'income', 'aa'];
  return (
    <TitledSheet title={t.entries.type} onClose={onClose} footer={footer}>
      <div role="radiogroup" aria-label={t.entries.type}>
        {types.map((type) => <Choice key={type} on={filter.type === type} onPick={() => onChange({ type })}>{t.entries.types[type]}</Choice>)}
      </div>
    </TitledSheet>
  );
}
