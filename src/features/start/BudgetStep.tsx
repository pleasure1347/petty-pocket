import { useState } from 'react';
import { useData } from '../../app/data';
import { usePeriod, useToday } from '../../app/today';
import { addEntry } from '../../db/entries';
import { setBudget } from '../../db/lists';
import { setSetting } from '../../db/settings';
import { budgetFor } from '../../domain/budget';
import { dayInMonth, dayOf, monthOf } from '../../domain/dates';
import { useT } from '../../i18n';
import { Button } from '../../ui/Sheet';
import { AmountForm } from '../settings/BudgetSheet';

/**
 * After the first entry: the monthly budget. Someone who starts mid-month has already spent money the
 * app doesn't know about, so it asks for a rough total once. That becomes one normal entry on the 1st.
 */
export function BudgetStep() {
  const t = useT();
  const { db, ledger } = useData();
  const today = useToday();
  const { setMonth } = usePeriod();
  const month = monthOf(today);
  const [asking, setAsking] = useState<'budget' | 'earlier'>('budget');
  const finish = () => setSetting(db, 'setup', 'tour');
  const isBudget = asking === 'budget';

  return (
    <div className="flex h-full flex-col px-3 pb-safe">
      <div className="px-2 pt-5">
        <p className="text-xs font-medium text-ink-2">{t.budget.step}</p>
        <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-[-0.015em]">{isBudget ? t.budget.title : t.budget.already}</h1>
        <p className="mt-2 text-ink-2">{isBudget ? t.budget.sub : t.budget.alreadySub}</p>
      </div>
      <AmountForm
        key={asking}
        start={isBudget ? (budgetFor(ledger.budgets, month) ?? 0) : 0}
        done={isBudget ? t.budget.save : t.budget.alreadySave}
        onDone={async (sen) => {
          if (isBudget) {
            await setBudget(db, month, sen, today);
            setMonth(month);
            if (dayOf(today) > 1) setAsking('earlier');
            else await finish();
          } else {
            const others = ledger.categories.find((c) => c.builtin === 'others') ?? ledger.categories.find((c) => c.kind === 'expense')!;
            await addEntry(db, {
              type: 'expense', date: dayInMonth(month, 1), amount: sen, categoryId: others.id, accountId: null, toAccountId: null, person: '', direction: null, note: t.budget.earlier, aaPending: false,
              oneOff: true, // a lump sum, so it stays out of the daily average
            }, today);
            await finish();
          }
        }}
      />
      <Button kind="plain" className="mt-1.5" onClick={() => void finish()}>{isBudget ? t.budget.later : t.budget.alreadyNo}</Button>
    </div>
  );
}
