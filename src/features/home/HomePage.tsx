import { useMemo, useRef } from 'react';
import { ArrowRight, ChevronRight, Info, Repeat, Search } from 'lucide-react';
import { Link } from 'react-router';
import { useData } from '../../app/data';
import { useLocalSheet, useOpenSheet } from '../../app/nav';
import { useCategoryColor } from '../../app/prefs';
import { useToast } from '../../app/toast';
import { usePeriod, useToday } from '../../app/today';
import { confirmDue, undoEntry } from '../../db/entries';
import { inMonth, monthSummary, savedMonths, savingsStart, sum, type MonthSummary } from '../../domain/budget';
import { addMonths, dayInMonth, monthOf } from '../../domain/dates';
import { isMoneyMove } from '../../domain/filter';
import { amount, rm, shortRm, signedRm } from '../../domain/money';
import { waiting, type DueItem } from '../../domain/recurring';
import { byCategory } from '../../domain/stats';
import { categoryName, dayWord, entryTitle, useT } from '../../i18n';
import { buzz } from '../../lib/haptics';
import { BigAmount, FitAmount } from '../../ui/BigAmount';
import { CategoryChip, Chip } from '../../ui/icons';
import { MonthButton } from '../../ui/MonthPicker';
import { TitledSheet } from '../../ui/Sheet';
import { EntryRow } from '../entries/EntryRow';
import { BudgetSheet } from '../settings/BudgetSheet';
import { HowSheet, SavingsSheet } from './Explain';

export function HomePage() {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const { month } = usePeriod();
  const { sheet, open, close } = useLocalSheet();
  const colorOf = useCategoryColor();
  const summary = useMemo(() => monthSummary(ledger, month, today), [ledger, month, today]);
  const entries = useMemo(() => inMonth(ledger.transactions, month).filter((e) => !isMoneyMove(e)), [ledger, month]);
  const top = useMemo(() => byCategory(entries).slice(0, 3), [entries]);
  const current = month === monthOf(today);

  return (
    <>
      <header className="sticky top-0 z-10 flex min-h-12 items-center justify-between bg-page pl-5 pr-2">
        <MonthButton />
        <Link to="/entries" aria-label={t.home.search} className="grid size-11 shrink-0 place-items-center"><Search aria-hidden className="size-[1.375rem]" /></Link>
      </header>
      <div className="px-5 pb-24">
        <Headline summary={summary} current={current} onSetBudget={() => open('budget')} />
        <Facts summary={summary} current={current} onHow={() => open('how')} />
        {current ? <NeedsYou onMore={() => open('due')} /> : null}

        {top.length ? (
          <section className="mt-3.5">
            <Heading to="/stats">{t.home.top}</Heading>
            {/* One grid for all rows, so every bar starts and ends at the same place and lengths can be compared. */}
            <ul className="mt-1 grid grid-cols-[auto_fit-content(7.5rem)_minmax(3rem,1fr)_auto] gap-x-2.5 big-text:grid-cols-[auto_minmax(0,1fr)_auto]">
              {top.map((c) => {
                const category = ledger.category(c.categoryId);
                return (
                  <li key={c.categoryId} className="col-span-full grid grid-cols-subgrid">
                    <Link to={`/entries?categories=${c.categoryId}`} className="col-span-full grid min-h-11 grid-cols-subgrid items-center text-sm big-text:gap-y-1 big-text:py-1.5">
                      <CategoryChip category={category} size={1.625} />
                      <span className="one-line font-medium">{categoryName(t, category)}</span>
                      <span aria-hidden className="h-2 big-text:col-span-2 big-text:col-start-2 big-text:row-start-2"><span className="block h-2 min-w-1 rounded-l-[2px] rounded-r-[4px]" style={{ width: `${(c.amount / top[0]!.amount) * 100}%`, background: colorOf(category?.color).fill }} /></span>
                      <span className="num text-right font-semibold">{amount(c.amount)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section className="mt-2.5">
          <Heading to={entries.length ? '/entries' : undefined}>{current ? t.home.recent : t.home.entries}</Heading>
          {entries.slice(0, 5).map((e) => <EntryRow key={e.id} entry={e} when={dayWord(t, e.date, today)} />)}
          {entries.length ? null : <p className="py-3 text-ink-2">{t.home.nothing(t.date.month(month))}</p>}
        </section>

        <SavingsRow onOpen={() => open('savings')} />
      </div>

      {sheet === 'how' ? <HowSheet summary={summary} onClose={close} /> : null}
      {sheet === 'savings' ? <SavingsSheet onClose={close} /> : null}
      {sheet === 'budget' ? <BudgetSheet onClose={close} /> : null}
      {sheet === 'due' ? <DueSheet onClose={close} /> : null}
    </>
  );
}

function Heading({ children, to }: { children: string; to?: string }) {
  const t = useT();
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-semibold">{children}</h2>
      {to ? <Link to={to} aria-label={`${t.home.seeAll}${t.comma}${children}`} className="-my-3.5 -mr-2 py-3.5 pl-4 pr-2 text-xs font-medium text-main-text">{t.home.seeAll}</Link> : null}
    </div>
  );
}

/** The one big number, and how the budget splits up. */
function Headline({ summary: s, current, onSetBudget }: { summary: MonthSummary; current: boolean; onSetBudget: () => void }) {
  const t = useT();
  if (s.budget === null || s.left === null) {
    return (
      <>
        <p className="font-medium">{current ? t.home.spentNow : t.home.spentThen}</p>
        <div className="mt-1"><BigAmount sen={s.spent} size={4.25} /></div>
        {current ? (
          <button type="button" onClick={onSetBudget} className="mt-4 flex w-full items-center gap-3 rounded-[14px] border border-line-strong bg-raised p-3">
            <span className="min-w-0 flex-1"><span className="block font-semibold">{t.home.setBudget}</span><span className="block text-xs text-ink-2">{t.home.setBudgetWhy}</span></span>
            <ArrowRight aria-hidden className="size-5 shrink-0 text-main-text" />
          </button>
        ) : null}
      </>
    );
  }
  const over = s.left < 0;
  const free = s.free ?? 0;
  const part = (n: number, whole: number) => `${Math.min(100, (n / whole) * 100).toFixed(1)}%`;
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={`font-medium ${over ? 'text-over' : ''}`}>{over ? (current ? t.home.over : t.home.overThen) : current ? t.home.left : t.home.leftThen}</h2>
        <span className="num text-right text-xs text-ink-2">{t.home.ofBudget(shortRm(s.budget))}</span>
      </div>
      <div className="mt-1" data-testid="headline"><BigAmount sen={Math.abs(s.left)} size={4.25} tone={over ? 'over' : 'ink'} /></div>

      {over ? (
        <Bar label={t.home.barOver(rm(-s.left))} parts={[{ className: 'bg-chart', width: part(s.budget, s.spent) }, { className: 'hatch-over', width: null }]} />
      ) : (
        <Bar
          label={t.home.bar(rm(s.spent), s.setAside ? rm(s.setAside) : null, rm(free), s.finished)}
          parts={[
            ...(s.spent ? [{ className: 'bg-chart', width: free > 0 || s.setAside ? part(s.spent, s.budget) : null }] : []),
            ...(s.setAside ? [{ className: 'hatch', width: free > 0 ? part(s.setAside, s.budget) : null }] : []),
            ...(free > 0 ? [{ className: 'pale', width: null }] : []),
          ]}
        />
      )}
      <dl className="mt-2.5 grid grid-cols-3 gap-x-2">
        {over ? (
          <>
            <Legend swatch="bg-chart" label={t.home.budget} sen={s.budget} />
            <Legend swatch="hatch-over" label={t.home.overBy} sen={-s.left} />
            <Legend swatch="bg-mute" label={t.home.total} sen={s.spent} />
          </>
        ) : (
          <>
            <Legend swatch="bg-chart" label={t.home.spent} sen={s.spent} />
            {s.setAside ? <Legend swatch="hatch" label={t.home.bills} sen={s.setAside} /> : null}
            <Legend swatch="pale" label={s.finished ? t.home.remaining : t.home.free} sen={free} />
          </>
        )}
      </dl>
    </>
  );
}

function Bar({ label, parts }: { label: string; parts: { className: string; width: string | null }[] }) {
  return (
    <div role="img" aria-label={label} className="mt-4 flex h-3.5 gap-0.5 overflow-hidden rounded-[7px]">
      {parts.map((p) => <span key={p.className} className={`min-w-1 rounded-[2px] first:rounded-l-[7px] last:rounded-r-[7px] ${p.className} ${p.width ? '' : 'flex-1'}`} style={p.width ? { width: p.width } : undefined} />)}
    </div>
  );
}
function Legend({ swatch, label, sen }: { swatch: string; label: string; sen: number }) {
  return (
    // The amounts share a line even when one of the labels needs two.
    <div className="row-span-2 grid min-w-0 grid-rows-subgrid">
      <dt className="flex gap-1.5 text-xs text-ink-2"><span aria-hidden className={`mt-[0.25rem] size-2.5 shrink-0 rounded-[3px] ${swatch}`} /><span className="min-w-0">{label}</span></dt>
      <dd className={`mt-0.5 font-semibold ${sen < 0 ? 'text-over' : ''}`}><FitAmount size={0.9375}>{`${sen < 0 ? '−' : ''}${amount(sen)}`}</FitAmount></dd>
    </div>
  );
}

/** Two facts side by side: what can be spent a day, and income against spending. */
function Facts({ summary: s, current, onHow }: { summary: MonthSummary; current: boolean; onHow: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const over = s.left !== null && s.left < 0;
  const start = savingsStart(ledger);
  const counts = start !== null && s.month >= start;
  const saved = useMemo(() => savedMonths(ledger, today).at(-1)?.total ?? 0, [ledger, today]);
  const net = (
    <div className="min-w-0 flex-1">
      <p className="text-xs text-ink-2">{t.home.net}</p>
      <p className={`mt-1 font-semibold ${s.net > 0 ? 'text-good' : ''}`}><FitAmount size={1.0625}>{signedRm(s.net)}</FitAmount></p>
      <p className="mt-0.5 text-xs text-ink-2">{current ? t.home.netNow : t.home.netThen}</p>
    </div>
  );
  let first;
  if (s.finished || s.left === null) {
    first = (
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-2">{t.add_.income}</p>
        <p className="mt-1 font-semibold"><FitAmount size={1.0625}>{rm(s.income)}</FitAmount></p>
      </div>
    );
  } else if (over) {
    first = (
      <div className="min-w-0 flex-[1.45]">
        <p className="text-xs text-ink-2">{t.home.until(t.date.dayMonth(dayInMonth(addMonths(s.month, 1), 1)))}</p>
        <p className="mt-0.5 text-2xl font-semibold">{t.home.usedUp}</p>
      </div>
    );
  } else {
    first = (
      <button type="button" onClick={onHow} aria-label={`${t.home.canSpend} ${rm(s.perDay ?? 0, (s.perDay ?? 0) % 100 !== 0)} ${t.home.aDay}. ${t.home.how}`} className="-m-1.5 min-w-0 flex-[1.45] p-1.5">
        <span className="flex items-center gap-1 text-xs text-ink-2">{t.home.canSpend}<Info aria-hidden className="size-3.5 text-ink-3" /></span>
        <span className="mt-px block"><span className="num text-3xl font-semibold">{shortRm(s.perDay ?? 0)}</span>{t.home.aDay ? <span className="font-medium"> {t.home.aDay}</span> : null}</span>
        <span className={`block text-xs ${(s.free ?? 0) < 0 ? 'font-medium text-over' : 'text-ink-2'}`}>{(s.free ?? 0) < 0 ? t.home.billsOver(rm(-(s.free ?? 0))) : t.home.daysLeft(s.daysLeft, s.setAside > 0)}</span>
      </button>
    );
  }
  return (
    <div className="mt-3 flex gap-4 border-y border-line py-2.5">
      {first}
      <span aria-hidden className="w-px bg-line" />
      {over && current && counts ? (
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-2">{t.home.savingsAfter}</p>
          <p className="mt-1 font-semibold"><FitAmount size={1.0625}>{rm(saved + (s.left ?? 0))}</FitAmount></p>
        </div>
      ) : net}
    </div>
  );
}

/** Recurring costs to confirm and AA bills to finish. Only there when something needs doing. */
function NeedsYou({ onMore }: { onMore: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const openSheet = useOpenSheet();
  const due = useMemo(() => waiting(ledger, today), [ledger, today]);
  const aa = useMemo(() => ledger.transactions.filter((e) => e.aaPending), [ledger]);
  if (!due.length && !aa.length) return null;
  const line = 'flex min-h-11 w-full items-center gap-2 rounded-none border-t border-line px-3 py-1.5 text-xs first:rounded-t-[13px] first:border-t-0 last:rounded-b-[13px]';
  const aaText = (
    <>
      <span className="flex min-w-0 flex-1 gap-2 big-text:block">
        <span className="shrink-0 font-semibold">{t.home.aa(aa.length)}</span>
        <span className="num one-line min-w-0 flex-1 text-ink-2">{aa.length === 1 ? `${entryTitle(t, ledger, aa[0]!)}${t.comma}${rm(aa[0]!.amount)}` : t.home.aaMore(rm(sum(aa)))}</span>
      </span>
      <ChevronRight aria-hidden className="size-[1.125rem] shrink-0 text-ink-3" />
    </>
  );
  return (
    <div className="mt-2.5 rounded-[14px] border border-line-strong bg-raised">
      {due.slice(0, 2).map((item) => <DueRow key={item.template.id + item.period} item={item} />)}
      {due.length > 2 ? <button type="button" onClick={onMore} className={`${line} font-semibold`}><span className="flex-1">{t.home.moreDue(due.length - 2)}</span><ChevronRight aria-hidden className="size-[1.125rem] text-ink-3" /></button> : null}
      {aa.length === 1 ? <button type="button" onClick={() => openSheet(`/entry/${aa[0]!.id}`)} className={line}>{aaText}</button> : aa.length ? <Link to="/entries?type=aa&dates=all" className={line}>{aaText}</Link> : null}
    </div>
  );
}

/** Confirm logs it as planned with one tap. Tapping the name opens the form, for another amount or to skip it. */
function DueRow({ item }: { item: DueItem }) {
  const t = useT();
  const { db } = useData();
  const today = useToday();
  const toast = useToast();
  const openSheet = useOpenSheet();
  const busy = useRef(false);
  const { template, due } = item;
  const confirm = async () => {
    if (busy.current) return;
    busy.current = true;
    buzz();
    try {
      const done = await confirmDue(db, item, today);
      toast.undoable(t.toast.saved(template.name, rm(template.amount)), () => undoEntry(db, done));
    } catch {
      busy.current = false;
      toast.failed();
    }
  };
  return (
    <div className="flex items-center gap-1 border-t border-line p-1.5 pl-3 first:border-t-0">
      <button type="button" onClick={() => openSheet(`/due/${template.id}/${item.period}`)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
        <Chip icon={Repeat} color="var(--amber)" size={2.125} />
        <span className="min-w-0 flex-1">
          <span className="num one-line font-semibold">{template.name}{t.comma}{rm(template.amount)}</span>
          <span className="block text-xs font-medium text-amber">{due === today ? t.home.dueToday : t.home.due(t.date.day(due, today))}</span>
        </span>
      </button>
      <button type="button" aria-label={`${t.home.confirm} ${template.name}`} onClick={() => void confirm()} className="min-h-11 shrink-0 rounded-[10px] bg-main-soft px-4 font-semibold text-main-text">{t.home.confirm}</button>
    </div>
  );
}
function DueSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const due = waiting(ledger, today);
  return (
    <TitledSheet title={t.settings.recurring} onClose={onClose}>
      <div className={due.length ? 'rounded-[14px] border border-line-strong' : ''}>{due.map((item) => <DueRow key={item.template.id + item.period} item={item} />)}</div>
      {due.length ? null : <p className="py-4 text-ink-2">{t.home.allConfirmed}</p>}
    </TitledSheet>
  );
}

function SavingsRow({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const months = useMemo(() => savedMonths(ledger, today), [ledger, today]);
  const start = savingsStart(ledger);
  const total = months.at(-1)?.total;
  return (
    <button type="button" onClick={onOpen} className="mt-3 flex min-h-14 w-full items-center gap-2 rounded-none border-t border-line pt-2.5">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{t.home.savings}</span>
        <span className="block text-xs text-ink-2">{months.length ? t.home.savingsSince(t.date.month(months[0]!.month)) : t.home.savingsSoon(t.date.month(start ?? addMonths(monthOf(today), 1)))}</span>
      </span>
      {total !== undefined ? <span className={`num shrink-0 text-lg font-semibold ${total > 0 ? 'text-good' : total < 0 ? 'text-over' : ''}`}>{rm(total)}</span> : null}
      <ChevronRight aria-hidden className="size-[1.125rem] shrink-0 text-ink-3" />
    </button>
  );
}
