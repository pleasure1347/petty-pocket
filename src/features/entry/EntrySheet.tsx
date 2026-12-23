import { useMemo, useRef, useState } from 'react';
import { Calendar, Pencil, SkipForward, Trash, X, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useData } from '../../app/data';
import { useCategoryColor } from '../../app/prefs';
import { useHoldToasts, useToast } from '../../app/toast';
import { useToday } from '../../app/today';
import { addEntry, deleteEntry, editEntry, undoEntry, type EntryChange } from '../../db/entries';
import { restoreRecurring, skipDue } from '../../db/lists';
import { amountText, amountValue, press, type PadKey } from '../../domain/amountInput';
import { findProblem, isEntryDate, MAX_NOTE, OLDEST_DATE, tidy, type EntryDraft, type EntryProblem } from '../../domain/entry';
import { newId } from '../../domain/ids';
import { rm } from '../../domain/money';
import type { EntryType } from '../../domain/types';
import { accountName, categoryName, dayWord, entryTitle, useT } from '../../i18n';
import { buzz } from '../../lib/haptics';
import { Segmented } from '../../ui/controls';
import { iconFor } from '../../ui/icons';
import { NumberPad } from '../../ui/NumberPad';
import { Sheet } from '../../ui/Sheet';
import { outlook, park, startForm, unpark, usualAccount, usualTarget, type EntryMode, type FormState } from './draft';

/** After a mouse click the button gives up focus, so Enter saves instead of pressing it again. */
const letGo = (e: React.MouseEvent<HTMLElement>) => {
  if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') e.currentTarget.blur();
};
const calmMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;

export function EntrySheet({ mode, onClose }: { mode: EntryMode; onClose: () => void }) {
  const t = useT();
  const { db, ledger } = useData();
  const today = useToday();
  const toast = useToast();
  const navigate = useNavigate();
  useHoldToasts('pads');
  const before = mode.kind === 'edit' ? mode.entry : null;

  const [form, setForm] = useState<FormState>(() => (mode.kind === 'new' && unpark()) || startForm(mode, ledger, today));
  const [panel, setPanel] = useState<'category' | 'account'>('category');
  const [need, setNeed] = useState<EntryProblem | 'failed' | null>(null);
  const [saved, setSaved] = useState(false);
  /** Once it's used, the note gets a whole line, so what's typed can be read. It stays that way: things that jump back get mistapped. */
  const [noteOpen, setNoteOpen] = useState(form.draft.note !== '');
  const [id] = useState(newId);
  const busy = useRef(false);
  /** The category picked under each type comes back when switching types and back again. */
  const picked = useRef<Partial<Record<EntryType, string | null>>>({});

  const { draft, amount } = form;
  const full: EntryDraft = { ...draft, amount: amountValue(amount) };
  const change = (fields: Partial<EntryDraft>) => {
    setNeed(null);
    setForm((f) => ({ ...f, draft: { ...f.draft, ...fields } }));
  };
  const onKey = (key: PadKey) => {
    setNeed(null);
    // Typing my share over a full bill settles it. Tapping AA again keeps it pending.
    setForm((f) => ({ amount: press(f.amount, key), draft: f.amount.fresh && before?.aaPending ? { ...f.draft, aaPending: false } : f.draft }));
  };

  const setType = (type: EntryType) => {
    if (type === draft.type) return;
    picked.current[draft.type] = draft.categoryId;
    const accountId = usualAccount(ledger, type);
    change({
      type, categoryId: picked.current[type] ?? null, accountId, toAccountId: type === 'transfer' ? usualTarget(ledger, accountId) : null, direction: type === 'repayment' ? 'in' : null,
    });
    setPanel('category');
  };

  const finish = (text: string, done: EntryChange) => {
    onClose();
    // The very first entry leads into the budget step, where a message would cover the number pad.
    if (ledger.settings.setup !== 'new') toast.undoable(text, () => undoEntry(db, done));
  };

  async function save() {
    if (busy.current) return;
    const problem = findProblem(full, today);
    if (problem) {
      setNeed(problem);
      if (problem === 'category') setPanel('category');
      return;
    }
    const clean = tidy(full);
    if (before && (Object.keys(clean) as (keyof EntryDraft)[]).every((key) => clean[key] === before[key])) return onClose();
    busy.current = true;
    buzz();
    try {
      const done = before
        ? await editEntry(db, before.id, full, today)
        : await addEntry(db, full, today, mode.kind === 'due' ? { confirms: { templateId: mode.item.template.id, period: mode.item.period } } : { id });
      // Asks the browser to keep this data even when the phone runs low on space.
      void navigator.storage?.persist?.().catch(() => false);
      setSaved(true);
      if (!calmMotion()) await new Promise((resolve) => setTimeout(resolve, 280));
      const isMove = done.after.type === 'transfer' || done.after.type === 'repayment';
      finish(before ? t.toast.changed : isMove ? t.toast.savedMove : t.toast.saved(entryTitle(t, ledger, done.after), rm(done.after.amount)), done);
    } catch {
      busy.current = false;
      setNeed('failed');
    }
  }

  async function remove() {
    if (busy.current || !before) return;
    busy.current = true;
    try {
      const done = await deleteEntry(db, before.id);
      if (done) finish(t.toast.deleted(entryTitle(t, ledger, before), rm(before.amount)), done);
      else onClose();
    } catch {
      busy.current = false;
      setNeed('failed');
    }
  }

  async function skip() {
    if (busy.current || mode.kind !== 'due') return;
    busy.current = true;
    try {
      const row = await skipDue(db, mode.item);
      onClose();
      toast.undoable(t.toast.skipped(row.name, t.date.monthName(mode.item.period)), () => restoreRecurring(db, row));
    } catch {
      busy.current = false;
      setNeed('failed');
    }
  }

  const isMove = draft.type === 'transfer' || draft.type === 'repayment';
  const account = ledger.account(draft.accountId);
  const { lines, over } = outlook(t, ledger, form, before, today);
  const title = mode.kind === 'new' ? t.add_.title : mode.kind === 'edit' ? t.add_.editTitle : t.add_.dueTitle;

  return (
    <Sheet label={title} onClose={onClose} tall>
      <div className="flex min-h-0 flex-1 flex-col px-3 pb-safe pt-1.5">
        <header className="flex min-h-13 items-center justify-between gap-1">
          <button type="button" aria-label={t.close} onClick={onClose} className="-ml-2 grid size-11 shrink-0 place-items-center">
            <X aria-hidden className="size-[1.375rem]" />
          </button>
          {mode.kind === 'due' ? (
            <h2 className="text-lg font-semibold">{title}</h2>
          ) : (
            <Segmented
              label={t.add_.type}
              value={isMove ? 'transfer' : draft.type}
              onChange={(type) => setType(type as EntryType)}
              options={[{ value: 'expense', label: t.add_.expense }, { value: 'income', label: t.add_.income }, { value: 'transfer', label: t.add_.transfer }]}
            />
          )}
          {before ? (
            <button type="button" aria-label={t.add_.delete} onClick={() => void remove()} className="-mr-1 grid size-11 shrink-0 place-items-center text-over">
              <Trash aria-hidden className="size-[1.375rem]" />
            </button>
          ) : (
            <span className="w-9 shrink-0" />
          )}
        </header>

        <div className="flex shrink-0 items-center justify-between gap-2" style={{ minHeight: 'clamp(56px, 8.8dvh, 74px)' }}>
          <p role="group" aria-label={t.add_.amount} className="@container min-w-0 flex-1">
            <AmountLine text={amountText(amount)} empty={!amount.text} fresh={amount.fresh} />
          </p>
          <p role={need ? 'alert' : undefined} className={`max-w-[46%] shrink-0 text-right text-xs leading-snug ${need ? 'font-semibold text-amber' : over ? 'font-medium text-over' : 'text-ink-2'}`}>
            {need ? (need === 'failed' ? t.add_.failed : t.add_.need[need]) : lines.map((line) => <span key={line} className="block">{line}</span>)}
          </p>
        </div>

        <div className="mt-1 flex shrink-0 flex-wrap gap-1.5">
          <DateChip value={draft.date} today={today} onChange={(date) => change({ date })} />
          {draft.type !== 'transfer' ? (
            <button type="button" aria-expanded={panel === 'account'} aria-label={`${t.add_.payment}: ${accountName(t, account)}`} onClick={(e) => { letGo(e); setPanel(panel === 'account' ? 'category' : 'account'); }} className={`${CHIP} max-w-[11rem] ${panel === 'account' ? 'border-chart bg-main-soft' : 'border-line-strong'}`}>
              <ChipIcon icon={iconFor(account?.icon ?? 'wallet')} />
              <span className="truncate">{accountName(t, account)}</span>
            </button>
          ) : null}
          {draft.type === 'expense' ? (
            <Toggle on={draft.aaPending} label={t.add_.aaLabel} onChange={(aaPending) => change({ aaPending })}>{t.add_.aa}</Toggle>
          ) : null}
          {before && draft.type === 'expense' && !before.recurringId ? (
            <Toggle on={draft.oneOff} label={t.add_.oneOffLabel} onChange={(oneOff) => change({ oneOff })}>{t.add_.oneOff}</Toggle>
          ) : null}
          {mode.kind === 'due' ? (
            <button type="button" onClick={() => void skip()} className={`${CHIP} border-line-strong`}>
              <ChipIcon icon={SkipForward} />
              {t.add_.skip}
            </button>
          ) : null}
          {/* A new entry's four chips fit on one line on any phone. The other forms have more, so there the note wraps. */}
          <NoteChip width={mode.kind !== 'new' ? 'min-w-32' : noteOpen ? 'min-w-full' : 'min-w-[4.5rem]'} value={draft.note} onChange={(note) => change({ note })} onFocus={() => setNoteOpen(true)} />
        </div>

        <div className="my-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {panel === 'account' && draft.type !== 'transfer' ? (
            <AccountTiles label={t.add_.payment} value={draft.accountId} onPick={(accountId) => { change({ accountId }); setPanel('category'); }} />
          ) : isMove ? (
            <MovePanel draft={draft} onChange={change} onType={setType} />
          ) : (
            <CategoryTiles
              draft={draft}
              keep={before?.categoryId ?? null}
              onPick={(categoryId) => change({ categoryId })}
              onEdit={mode.kind !== 'new' ? undefined : () => {
                // What's typed so far is kept, and is there again the next time Add is tapped.
                park(form);
                void navigate('/settings/categories', { replace: true });
              }}
            />
          )}
        </div>

        <NumberPad onKey={onKey} onDone={() => void save()} ready={!findProblem(full, today)} celebrate={saved} done={t.save} />
      </div>
    </Sheet>
  );
}

const CHIP = 'flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[10px] border px-2 text-sm font-medium';
const ChipIcon = ({ icon: Icon }: { icon: LucideIcon }) => <Icon aria-hidden className="size-4 shrink-0 text-ink-2" />;

function AmountLine({ text, empty, fresh }: { text: string; empty: boolean; fresh: boolean }) {
  // Shrinks as digits are added, so the whole amount always fits next to the hint.
  const units = [...text].reduce((w, c) => w + (/[.,]/.test(c) ? 0.28 : 0.6), 0) + 0.38 * 1.7;
  return (
    <span className="inline-flex items-baseline whitespace-nowrap leading-none" style={{ fontSize: `min(3.625rem, 6.9dvh, ${(94 / units).toFixed(1)}cqi)` }}>
      <span className="text-ink-2"><span className="text-[0.38em] font-medium">RM&nbsp;</span></span>
      <span className={`font-semibold tracking-[-0.03em] ${empty ? 'text-ink-3' : ''} ${fresh ? 'rounded-md bg-main-soft' : ''}`}>{text}</span>
      {fresh ? null : <span aria-hidden className="ml-[0.08em] h-[0.78em] w-[3px] self-center rounded-sm bg-chart" />}
    </span>
  );
}

/** Shows "Today"; tapping opens the phone's or browser's own date picker. */
function DateChip({ value, today, onChange }: { value: string; today: string; onChange: (date: string) => void }) {
  const t = useT();
  // What's typed is kept apart: with a keyboard the field passes through dates like year 0002 on the way.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <span className={`${CHIP} relative border-line-strong focus-within:border-chart`}>
      <ChipIcon icon={Calendar} />
      {dayWord(t, value, today)}
      <input
        type="date"
        aria-label={t.add_.date}
        value={typed ?? value}
        min={OLDEST_DATE}
        max={today}
        onChange={(e) => {
          setTyped(e.target.value);
          if (isEntryDate(e.target.value, today)) onChange(e.target.value);
        }}
        onBlur={() => setTyped(null)}
        onClick={(e) => {
          // On a computer a click only puts the cursor in the field, so open the calendar too. Phones do it by themselves.
          if (window.matchMedia?.('(pointer: fine)').matches) try { e.currentTarget.showPicker?.(); } catch { /* the field still works by typing */ }
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
      />
    </span>
  );
}

function NoteChip({ value, width, onChange, onFocus }: { value: string; width: string; onChange: (note: string) => void; onFocus: () => void }) {
  const t = useT();
  return (
    <label className={`${CHIP} ${width} flex-1 justify-start border-line-strong focus-within:border-chart`}>
      <ChipIcon icon={Pencil} />
      <input
        type="text"
        value={value}
        maxLength={MAX_NOTE}
        placeholder={t.add_.note}
        aria-label={t.add_.note}
        enterKeyHint="done"
        autoComplete="off"
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // The phone keyboard's Done only closes the keyboard; on a computer Enter saves.
          if (e.key === 'Enter' && window.matchMedia?.('(pointer: coarse)').matches) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        className="h-full w-full min-w-0 bg-transparent font-medium outline-none"
      />
    </label>
  );
}

function Toggle({ on, label, onChange, children }: { on: boolean; label: string; onChange: (on: boolean) => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={(e) => { letGo(e); onChange(!on); }} className={`${CHIP} ${on ? 'border-amber bg-amber-soft font-semibold text-amber' : 'border-line-strong text-ink-2'}`}>
      {children}
    </button>
  );
}

const TILE = 'flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 text-center text-2xs leading-[1.1]';
/** A long word like "Accommodation" gets slightly smaller, tighter letters instead of breaking in the middle. */
function fitWord(name: string): React.CSSProperties | undefined {
  const longest = Math.max(...name.split(/[\s\u2e80-\uffff]+/).map((word) => word.length));
  // 0.57: the average letter's width as a part of the text size, measured on the longest built-in names.
  return longest > 9 ? { fontSize: `clamp(9px, ${(100 / (longest * 0.57)).toFixed(2)}cqi, var(--text-2xs))`, letterSpacing: '-0.02em' } : undefined;
}
const tileHeight = { minHeight: 'clamp(54px, 8.3dvh, 70px)' };
function Tile({ on, icon: Icon, color, name, onPick }: { on: boolean; icon: LucideIcon; color: string; name: string; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} style={tileHeight} onClick={(e) => { letGo(e); onPick(); }} className={`${TILE} @container ${on ? 'bg-main-soft font-semibold shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle font-medium'}`}>
      <Icon aria-hidden className="size-[1.375rem] shrink-0" strokeWidth={1.9} style={{ color }} />
      <span className="line-clamp-2 w-full [overflow-wrap:anywhere]" style={fitWord(name)}>{name}</span>
    </button>
  );
}

function CategoryTiles({ draft, keep, onPick, onEdit }: { draft: EntryDraft; keep: string | null; onPick: (id: string) => void; onEdit?: () => void }) {
  const t = useT();
  const colorOf = useCategoryColor();
  const { ledger } = useData();
  // A removed category still shows on an old entry that uses it.
  const list = useMemo(() => ledger.categories.filter((c) => c.kind === draft.type && (!c.hidden || c.id === keep || c.id === draft.categoryId)), [ledger, draft.type, draft.categoryId, keep]);
  const span = 4 - (list.length % 4);
  return (
    <div role="group" aria-label={t.add_.category} className="grid grid-cols-4 gap-1.5 big-text:grid-cols-3">
      {list.map((c) => (
        <Tile key={c.id} on={c.id === draft.categoryId} icon={iconFor(c.icon)} color={colorOf(c.color).icon} name={categoryName(t, c)} onPick={() => onPick(c.id)} />
      ))}
      {onEdit ? (
        <button type="button" onClick={onEdit} style={{ ...tileHeight, '--span': `span ${span}` } as React.CSSProperties} className={`${TILE} col-(--span) big-text:col-span-full border border-dashed border-line-strong font-medium text-ink-2 ${span > 1 ? 'flex-row gap-2 text-xs' : ''}`}>
          <Pencil aria-hidden className="size-[1.0625rem] shrink-0" />
          {t.add_.editCategories}
        </button>
      ) : null}
    </div>
  );
}

function AccountTiles({ label, value, onPick }: { label: string; value: string | null; onPick: (id: string) => void }) {
  const t = useT();
  const { ledger } = useData();
  return (
    <div role="group" aria-label={label} className="grid grid-cols-4 gap-1.5 big-text:grid-cols-3">
      {ledger.accounts.filter((a) => !a.hidden || a.id === value).map((a) => (
        <Tile key={a.id} on={a.id === value} icon={iconFor(a.icon)} color="var(--ink-2)" name={accountName(t, a)} onPick={() => onPick(a.id)} />
      ))}
    </div>
  );
}

/** Transfers between my own accounts, and money to or from a friend. */
function MovePanel({ draft, onChange, onType }: { draft: EntryDraft; onChange: (fields: Partial<EntryDraft>) => void; onType: (type: EntryType) => void }) {
  const t = useT();
  const { ledger } = useData();
  const names = useMemo(() => [...new Set(ledger.transactions.map((e) => e.person).filter(Boolean))].slice(0, 12), [ledger]);
  const pick = (side: 'accountId' | 'toAccountId', id: string) => {
    const other = side === 'accountId' ? 'toAccountId' : 'accountId';
    // Picking the account that's on the other side swaps the two.
    onChange(draft[other] === id ? { [side]: id, [other]: draft[side] } : { [side]: id });
  };
  return (
    <div className="flex flex-col gap-3">
      <Segmented label={t.add_.transfer} value={draft.type} onChange={(type) => onType(type as EntryType)} options={[{ value: 'transfer', label: t.add_.between }, { value: 'repayment', label: t.add_.friend }]} />
      {draft.type === 'transfer' ? (
        (['accountId', 'toAccountId'] as const).map((side) => (
          <div key={side}>
            <h3 className="mb-1.5 text-xs font-medium text-ink-2">{side === 'accountId' ? t.add_.from : t.add_.to}</h3>
            <AccountTiles label={side === 'accountId' ? t.add_.from : t.add_.to} value={draft[side]} onPick={(id) => pick(side, id)} />
          </div>
        ))
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            {(['in', 'out'] as const).map((direction) => (
              <button key={direction} type="button" aria-pressed={draft.direction === direction} onClick={(e) => { letGo(e); onChange({ direction }); }} className={`min-h-12 rounded-xl px-2 text-center ${draft.direction === direction ? 'bg-main-soft font-semibold shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle font-medium'}`}>
                {direction === 'in' ? t.add_.theyPaid : t.add_.iPaid}
              </button>
            ))}
          </div>
          <input type="text" list="friends" value={draft.person} maxLength={60} placeholder={t.add_.friendName} aria-label={t.add_.friendName} autoComplete="off" onChange={(e) => onChange({ person: e.target.value })} className="h-12 rounded-xl border border-line-strong bg-transparent px-3.5" />
          <datalist id="friends">{names.map((n) => <option key={n} value={n} />)}</datalist>
        </>
      )}
    </div>
  );
}
