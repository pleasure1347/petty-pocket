import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { useToast } from '../../app/toast';
import { useToday } from '../../app/today';
import { addRecurring, editRecurring, removeRecurring, restoreRecurring } from '../../db/lists';
import { dayOf } from '../../domain/dates';
import { amount, parseAmount, rm } from '../../domain/money';
import { nextDue } from '../../domain/recurring';
import type { Recurring } from '../../domain/types';
import { accountName, categoryName, useT } from '../../i18n';
import { Field, PageHeader, RowButton, Select } from '../../ui/controls';
import { CategoryChip } from '../../ui/icons';
import { Button, TitledSheet } from '../../ui/Sheet';

export function RecurringPage() {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const { sheet, open, close } = useLocalSheet();
  const editing = sheet?.startsWith('edit:') ? ledger.recurring.find((r) => r.id === sheet.slice(5)) : undefined;
  return (
    <>
      <PageHeader title={t.recurring.title} back="/settings" />
      <div className="px-5 pb-24">
        <p className="text-xs text-ink-2">{t.recurring.note}</p>
        <div className="mt-2">
          {ledger.recurring.map((r) => (
            <RowButton key={r.id} onClick={() => open(`edit:${r.id}`)} value={<span className="font-semibold text-ink">{rm(r.amount)}</span>}>
              <span className="flex items-center gap-3">
                <CategoryChip category={ledger.category(r.categoryId)} size={2.125} />
                <span className="min-w-0">
                  <span className="one-line">{r.name}</span>
                  <span className="one-line text-xs font-normal text-ink-2">{t.recurring.next(t.date.day(nextDue(r, today), today))}</span>
                </span>
              </span>
            </RowButton>
          ))}
        </div>
        {ledger.recurring.length ? <p className="num border-t border-line pt-3 text-right font-semibold">{t.recurring.total(rm(ledger.recurring.reduce((sum, r) => sum + r.amount, 0)))}</p> : <p className="py-6 text-center text-ink-2">{t.recurring.none}</p>}
        <Button kind="soft" className="mt-3 w-full" onClick={() => open('new')}><Plus aria-hidden className="size-5" />{t.recurring.add}</Button>
      </div>
      {sheet === 'new' || editing ? <Editor key={sheet} item={editing} onClose={close} /> : null}
    </>
  );
}

function Editor({ item, onClose }: { item?: Recurring; onClose: () => void }) {
  const t = useT();
  const { db, ledger } = useData();
  const today = useToday();
  const toast = useToast();
  const [name, setName] = useState(item?.name ?? '');
  const [money, setMoney] = useState(item ? amount(item.amount) : '');
  const [day, setDay] = useState(item?.day ?? dayOf(today));
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? ledger.categories.find((c) => c.builtin === 'bills' && !c.hidden)?.id ?? ledger.categories.find((c) => c.kind === 'expense' && !c.hidden)!.id);
  const [accountId, setAccountId] = useState<string | null>(item ? item.accountId : (ledger.accounts.find((a) => a.builtin === 'bank' && !a.hidden) ?? ledger.accounts.find((a) => !a.hidden))?.id ?? null);
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});
  const next = nextDue({ ...(item ?? { startDate: today }), day } as Recurring, today);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const sen = parseAmount(money);
    const found = { name: name.trim() ? undefined : t.recurring.needName, amount: sen ? undefined : t.recurring.needAmount };
    setErrors(found);
    if (found.name || found.amount || !sen) return;
    const fields = { name, amount: sen, categoryId, accountId, day };
    try {
      await (item ? editRecurring(db, item.id, fields) : addRecurring(db, fields, today));
      onClose();
    } catch {
      toast.failed();
    }
  };
  const remove = async () => {
    if (!item) return;
    try {
      const row = await removeRecurring(db, item.id);
      onClose();
      toast.undoable(t.toast.removed(row.name), () => restoreRecurring(db, row));
    } catch {
      toast.failed();
    }
  };

  return (
    <TitledSheet title={item ? t.recurring.edit : t.recurring.new} onClose={onClose} footer={<Button kind="primary" type="submit" form="recurring-editor" className="w-full">{t.save}</Button>}>
      <form id="recurring-editor" onSubmit={(e) => void save(e)} noValidate className="flex flex-col gap-3.5 pb-2">
        <Field label={t.recurring.name} error={errors.name}>{(p) => <input {...p} value={name} maxLength={60} autoComplete="off" placeholder={t.recurring.namePlaceholder} onChange={(e) => { setName(e.target.value); setErrors((x) => ({ ...x, name: undefined })); }} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`${t.recurring.amount} (RM)`} error={errors.amount}>{(p) => <input {...p} inputMode="decimal" autoComplete="off" placeholder="0.00" value={money} onChange={(e) => { setMoney(e.target.value); setErrors((x) => ({ ...x, amount: undefined })); }} />}</Field>
          <Field label={t.recurring.day}>{(p) => <Select {...p} value={day} onChange={(e) => setDay(+e.target.value)}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>}</Field>
        </div>
        <Field label={t.recurring.category}>
          {(p) => (
            <Select {...p} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {ledger.categories.filter((c) => c.kind === 'expense' && (!c.hidden || c.id === categoryId)).map((c) => <option key={c.id} value={c.id}>{categoryName(t, c)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t.recurring.payment}>
          {(p) => (
            <Select {...p} value={accountId ?? ''} onChange={(e) => setAccountId(e.target.value || null)}>
              {ledger.accounts.filter((a) => !a.hidden || a.id === accountId).map((a) => <option key={a.id} value={a.id}>{accountName(t, a)}</option>)}
            </Select>
          )}
        </Field>
        <p className="text-xs text-ink-2">{(item ? t.recurring.next : t.recurring.first)(t.date.day(next, today))}{day > 28 ? `. ${t.recurring.shortMonths}` : ''}</p>
        {item ? (
          <div>
            <Button className="w-full" onClick={() => void remove()}>{t.recurring.remove}</Button>
            <p className="mt-1.5 text-xs text-ink-2">{t.recurring.removeNote}</p>
          </div>
        ) : null}
      </form>
    </TitledSheet>
  );
}
