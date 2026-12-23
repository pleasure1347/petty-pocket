import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '../../app/data';
import { useToday } from '../../app/today';
import { savedMonths, savingsStart, type MonthSummary } from '../../domain/budget';
import { addMonths, monthOf } from '../../domain/dates';
import { amount, rm, shortRm } from '../../domain/money';
import { useT } from '../../i18n';
import { Button, TitledSheet } from '../../ui/Sheet';

const signed = (sen: number) => `${sen < 0 ? '−' : '+'}${amount(sen)}`;

/** The sum behind "you can spend a day", line by line. */
export function HowSheet({ summary: s, onClose }: { summary: MonthSummary; onClose: () => void }) {
  const t = useT();
  const today = useToday();
  const navigate = useNavigate();
  const { ledger } = useData();
  const line = (label: string, value: string, strong = false, key = label) => (
    <div key={key} className={`flex justify-between gap-4 py-1.5 ${strong ? 'border-t border-line-strong font-semibold' : ''}`}><dt className={strong ? '' : 'text-ink-2'}>{label}</dt><dd className="num text-right">{value}</dd></div>
  );
  return (
    <TitledSheet title={t.how.title} onClose={onClose}>
      <dl>
        {line(t.how.budget, amount(s.budget ?? 0))}
        {line(t.how.spent, `−${amount(s.spent)}`)}
        {line(t.how.left, amount(s.left ?? 0), true)}
        {s.stillDue.map((item) => line(`${item.template.name}${t.comma}${t.date.day(item.due, today)}`, `−${amount(item.template.amount)}`, false, item.template.id))}
        {s.stillDue.length ? line(t.how.free, `${(s.free ?? 0) < 0 ? '−' : ''}${amount(s.free ?? 0)}`, true) : null}
        {line(t.how.days(s.daysLeft), `÷ ${s.daysLeft}`)}
        {line(t.how.perDay, shortRm(s.perDay ?? 0), true)}
      </dl>
      <p className="mt-3 text-xs text-ink-2">{t.how.rounded} {ledger.recurring.length ? t.how.note : t.how.addBills}</p>
      {ledger.recurring.length ? null : <Button kind="soft" className="mt-3 w-full" onClick={() => void navigate('/settings/recurring', { replace: true })}>{t.recurring.add}</Button>}
    </TitledSheet>
  );
}

/** The running savings number, month by month, newest first. */
export function SavingsSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { ledger } = useData();
  const today = useToday();
  const months = useMemo(() => savedMonths(ledger, today), [ledger, today]);
  const total = months.at(-1)?.total ?? 0;
  const start = savingsStart(ledger) ?? addMonths(monthOf(today), 1);
  return (
    <TitledSheet title={t.saved.title} onClose={onClose}>
      {months.length ? (
        <>
          <p className={`num text-4xl font-semibold tracking-[-0.02em] ${total > 0 ? 'text-good' : total < 0 ? 'text-over' : ''}`}>{rm(total)}</p>
          <p className="mb-3 mt-1 text-xs text-ink-2">{t.saved.rule}</p>
          <table className="num w-full text-sm">
            <thead>
              <tr className="text-xs text-ink-2">
                {[t.saved.month, t.saved.budget, t.saved.spent, t.saved.saved].map((h, i) => <th key={h} scope="col" className={`py-1.5 font-medium ${i ? 'pl-2 text-right' : 'text-left'}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.month} className="border-t border-line">
                  <th scope="row" className="py-2.5 text-left font-medium">{t.date.month(m.month)}</th>
                  {m.empty ? (
                    <td colSpan={3} className="py-2.5 pl-2 text-right text-ink-2">{t.saved.empty}</td>
                  ) : (
                    <>
                      <td className="py-2.5 pl-2 text-right text-ink-2">{amount(m.budget, m.budget % 100 !== 0)}</td>
                      <td className="py-2.5 pl-2 text-right text-ink-2">{amount(m.spent)}</td>
                      <td className={`py-2.5 pl-2 text-right font-semibold ${m.saved < 0 ? 'text-over' : 'text-good'}`}>{signed(m.saved)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="pb-4 text-ink-2">{t.saved.rule} {ledger.budgets.length ? t.saved.none(t.date.month(start)) : t.saved.noBudget}</p>
      )}
    </TitledSheet>
  );
}
