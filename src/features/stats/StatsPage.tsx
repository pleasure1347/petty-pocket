import { useMemo, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useData } from '../../app/data';
import { useCategoryColor } from '../../app/prefs';
import { usePeriod, useToday } from '../../app/today';
import { expenses, inMonth, sum } from '../../domain/budget';
import { amount, rm } from '../../domain/money';
import { byCategory, everydayAverage } from '../../domain/stats';
import { categoryName, useT } from '../../i18n';
import { CategoryChip } from '../../ui/icons';
import { MonthButton } from '../../ui/MonthPicker';
import { donutPaths, slicesFor, type Slice } from './donut';

/** Smaller slices have no room for their percent. */
const LABEL_FROM = 0.08;

export function StatsPage() {
  const t = useT();
  const { ledger } = useData();
  const { month } = usePeriod();
  const today = useToday();
  const navigate = useNavigate();
  const colorOf = useCategoryColor();
  const spending = useMemo(() => expenses(inMonth(ledger.transactions, month)), [ledger, month]);
  const shares = useMemo(() => byCategory(spending), [spending]);
  const slices = useMemo(() => slicesFor(shares), [shares]);
  const average = useMemo(() => everydayAverage(ledger, month, today), [ledger, month, today]);
  const total = sum(spending);
  const nameOf = (ids: string[]) => (ids.length === 1 ? categoryName(t, ledger.category(ids[0]!)) : t.stats.other);
  const percent = (share: number) => t.stats.percent(share * 100);
  const colorsOf = ({ categoryIds }: Slice) => (categoryIds.length === 1 ? colorOf(ledger.category(categoryIds[0]!)?.color) : { fill: 'var(--rest)', on: 'var(--on-rest)' });
  const rest = slices.find((s) => s.categoryIds.length > 1);
  const row = (key: string, ids: string[], chip: ReactNode, name: string, amountOf: number, share: number, below: ReactNode, note = '') => (
    <li key={key} className="col-span-full grid grid-cols-subgrid border-t border-line first:border-t-0">
      <Link to={`/entries?categories=${ids.join(',')}`} aria-label={[name, rm(amountOf), percent(share), note].filter(Boolean).join(t.comma)} className="col-span-full grid min-h-[3.25rem] grid-cols-subgrid items-center py-1.5">
        {chip}
        <span className="min-w-0">
          <span className="flex items-baseline justify-between gap-2"><span className="one-line font-medium">{name}</span><span className="num shrink-0 text-xs text-ink-2 big-text:hidden">{percent(share)}</span></span>
          {below}
          <span className="num mt-1 hidden justify-between gap-2 big-text:flex"><span className="text-ink-2">{percent(share)}</span><span className="font-semibold">{amount(amountOf)}</span></span>
        </span>
        <span className="num min-w-[4.125rem] text-right font-semibold big-text:hidden">{amount(amountOf)}</span>
        <ChevronRight aria-hidden className="-ml-1 size-[1.125rem] text-ink-3" />
      </Link>
    </li>
  );

  return (
    <>
      <header className="sticky top-0 z-10 flex min-h-12 items-center bg-page px-5"><MonthButton /></header>
      <div className="px-5 pb-24 pt-1">
        <div className="@container relative mx-auto w-54 max-w-full">
          <svg viewBox="0 0 216 216" className="block w-full" role="img" aria-label={slices.length ? slices.map((s) => `${nameOf(s.categoryIds)} ${percent(s.share)}`).join(t.comma) : t.stats.none(t.date.month(month))}>
            {slices.length ? donutPaths(slices).map(({ slice, d, middle: [x, y] }) => (
              <g key={slice.categoryIds.join()} className="cursor-pointer" onClick={() => void navigate(`/entries?categories=${slice.categoryIds.join(',')}`)}>
                <path d={d} fill={colorsOf(slice).fill} stroke="var(--page)" strokeWidth={slices.length > 1 ? 2.5 : 0} strokeLinejoin="round" />
                {slice.share >= LABEL_FROM ? <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="12" fill={colorsOf(slice).on} className="num font-semibold">{percent(slice.share)}</text> : null}
                <title>{`${nameOf(slice.categoryIds)}: ${rm(slice.amount)}, ${percent(slice.share)}`}</title>
              </g>
            )) : <circle cx="108" cy="108" r="87" fill="none" stroke="var(--line)" strokeWidth="34" />}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <span className="text-xs text-ink-2">{t.stats.spent}</span>
            <span className="num font-semibold leading-tight tracking-[-0.02em]" style={{ fontSize: `min(1.6875rem, ${(62 / (amount(total).length * 0.56)).toFixed(1)}cqi)` }}>{amount(total)}</span>
            <span className="num text-xs text-ink-2">{t.stats.entries(spending.length)}</span>
          </div>
        </div>

        {average !== null ? (
          <p className="mt-3 text-balance text-center text-xs text-ink-2"><span className="num block text-base font-semibold text-ink">{t.stats.everyday(rm(average))}</span>{t.stats.everydayNote}</p>
        ) : null}

        {shares.length ? (
          <section className="mt-4">
            <h2 className="mb-0.5 font-semibold">{t.stats.where}</h2>
            <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-2.5 big-text:grid-cols-[auto_minmax(0,1fr)_auto]">
              {shares.flatMap((c) => {
                const category = ledger.category(c.categoryId);
                const own = row(c.categoryId, [c.categoryId], <CategoryChip category={category} size={2} />, categoryName(t, category), c.amount, c.share,
                  <span aria-hidden className="mt-1.5 block h-1.5"><span className="block h-1.5 min-w-1 rounded-l-[2px] rounded-r-[3px]" style={{ width: `${(c.amount / shares[0]!.amount) * 100}%`, background: colorOf(category?.color).fill }} /></span>);
                if (c.categoryId !== rest?.categoryIds[0]) return [own];
                // The donut's shared slice, named right before the categories it's made of.
                return [row('rest', rest.categoryIds, <span aria-hidden className="mx-auto size-4 rounded-[5px] bg-rest" />, t.stats.other, rest.amount, rest.share, <span className="block text-xs text-ink-2">{t.stats.otherNote(rest.categoryIds.length)}</span>, t.stats.otherNote(rest.categoryIds.length)), own];
              })}
            </ul>
          </section>
        ) : (
          <p className="pt-6 text-center text-ink-2"><span className="block font-semibold text-ink">{t.stats.none(t.date.month(month))}</span>{t.stats.noneWhy}</p>
        )}
      </div>
    </>
  );
}
