import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useData } from '../../app/data';
import { useOpenSheet } from '../../app/nav';
import type { Transaction } from '../../domain/types';
import { accountName, categoryName, entryAmount, entryTitle, useT } from '../../i18n';
import { CategoryChip, Chip } from '../../ui/icons';

export function EntryIcon({ entry, size }: { entry: Transaction; size?: number }) {
  const { ledger } = useData();
  if (entry.type === 'expense') return <CategoryChip category={ledger.category(entry.categoryId)} size={size} />;
  const isIn = entry.type === 'income' || entry.direction === 'in';
  return <Chip icon={entry.type === 'transfer' ? ArrowLeftRight : isIn ? ArrowDownLeft : ArrowUpRight} color={isIn ? 'var(--good)' : 'var(--ink-2)'} size={size} />;
}

/** One entry. Tapping it opens the edit form. `when` puts the day in front of the details, for lists that aren't grouped by day. */
export function EntryRow({ entry, when, inset = false }: { entry: Transaction; when?: string; inset?: boolean }) {
  const t = useT();
  const { ledger } = useData();
  const openSheet = useOpenSheet();
  const category = categoryName(t, ledger.category(entry.categoryId));
  const account = entry.accountId && entry.type !== 'transfer' ? accountName(t, ledger.account(entry.accountId)) : null;
  // Without a note the category is already the title, so it isn't repeated below.
  const kind = entry.type === 'transfer' || entry.type === 'repayment' ? entry.note : entry.note && entry.note !== category ? category : entry.type === 'income' ? t.entries.income : null;
  const details = [when, kind, when ? null : account].filter(Boolean).join(t.comma);
  const positive = entry.type === 'income' || entry.direction === 'in';
  return (
    <button type="button" onClick={() => openSheet(`/entry/${entry.id}`)} className={`flex min-h-[3.125rem] w-full items-center gap-3 py-1 ${inset ? 'rounded-none px-5' : ''}`}>
      <EntryIcon entry={entry} />
      {/* With large text the amount moves to a line of its own when the name needs the room. */}
      <span className="flex min-w-0 flex-1 items-center gap-x-3 big-text:flex-wrap">
        <span className="min-w-0 flex-1 big-text:basis-[8.5rem]">
          {/* A transfer's name is two account names, and both matter. */}
          <span className={`font-medium ${entry.type === 'transfer' ? 'line-clamp-2' : 'one-line'}`}>{entryTitle(t, ledger, entry)}</span>
          <span className="one-line text-xs text-ink-2">
            {entry.aaPending ? <span className="font-semibold text-amber">{t.entries.aaPending}{details ? t.comma : ''}</span> : null}
            {entry.oneOff ? `${t.entries.oneOff}${details ? t.comma : ''}` : null}
            {details}
          </span>
        </span>
        <span className={`num ml-auto shrink-0 whitespace-nowrap font-semibold ${positive ? 'text-good' : ''}`}>{entryAmount(entry)}</span>
      </span>
    </button>
  );
}
