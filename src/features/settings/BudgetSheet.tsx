import { useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useData } from '../../app/data';
import { useHoldToasts, useToast } from '../../app/toast';
import { usePeriod, useToday } from '../../app/today';
import { setBudget } from '../../db/lists';
import { amountText, amountValue, emptyAmount, existingAmount, press } from '../../domain/amountInput';
import { budgetFor } from '../../domain/budget';
import { monthOf } from '../../domain/dates';
import { useT } from '../../i18n';
import { buzz } from '../../lib/haptics';
import { NumberPad } from '../../ui/NumberPad';
import { Sheet } from '../../ui/Sheet';

/** An amount with the number pad under it. Used by the budget sheet and the first-open steps. */
export function AmountForm({ start = 0, done, onDone, children }: { start?: number; done: string; onDone: (sen: number) => Promise<void>; children?: ReactNode }) {
  const t = useT();
  const [value, setValue] = useState(() => (start ? existingAmount(start) : emptyAmount));
  const [problem, setProblem] = useState('');
  const busy = useRef(false);
  useHoldToasts('pads');
  const text = amountText(value);
  const submit = async () => {
    if (busy.current) return;
    if (!amountValue(value)) return setProblem(t.add_.need.amount);
    busy.current = true;
    buzz();
    try {
      await onDone(amountValue(value));
    } catch {
      setProblem(t.add_.failed);
    }
    busy.current = false;
  };
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col justify-center py-3">
        <p role="group" aria-label={t.add_.amount} className="num @container">
          <span className="flex items-baseline justify-center whitespace-nowrap leading-none" style={{ fontSize: `min(3.625rem, ${(94 / (text.length * 0.58 + 0.7)).toFixed(1)}cqi)` }}>
            <span className="text-ink-2"><span className="text-[0.38em] font-medium">RM&nbsp;</span></span>
            <span className={`font-semibold tracking-[-0.03em] ${value.text ? '' : 'text-ink-3'} ${value.fresh ? 'rounded-md bg-main-soft' : ''}`}>{text}</span>
          </span>
        </p>
        <p role="alert" className="mt-2 min-h-5 text-center text-xs font-semibold text-amber">{problem}</p>
        {children}
      </div>
      <NumberPad onKey={(key) => { setProblem(''); setValue((v) => press(v, key)); }} onDone={() => void submit()} ready={amountValue(value) > 0} done={done} />
    </>
  );
}

export function BudgetSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { db, ledger } = useData();
  const today = useToday();
  const { setMonth } = usePeriod();
  const toast = useToast();
  const month = monthOf(today);
  return (
    <Sheet label={t.budget.edit} onClose={onClose}>
      <div className="flex min-h-0 flex-1 flex-col px-3 pb-safe">
        <header className="flex min-h-14 items-center justify-between pl-2">
          <h2 className="text-lg font-semibold">{t.budget.edit}</h2>
          <button type="button" aria-label={t.close} onClick={onClose} className="grid size-11 place-items-center"><X aria-hidden className="size-[1.375rem]" /></button>
        </header>
        <AmountForm
          start={budgetFor(ledger.budgets, month) ?? 0}
          done={t.save}
          onDone={async (sen) => {
            await setBudget(db, month, sen, today);
            setMonth(month);
            onClose();
            toast.show({ text: t.toast.changed });
          }}
        >
          <p className="px-3 pb-2 text-center text-xs text-ink-2">{t.budget.sub} {ledger.budgets.length ? t.budget.applies(t.date.month(month)) : ''}</p>
        </AmountForm>
      </div>
    </Sheet>
  );
}
