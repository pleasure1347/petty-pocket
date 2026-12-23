import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { useCategoryColor } from '../../app/prefs';
import { useToast } from '../../app/toast';
import { addAccount, addCategory, cleanName, editAccount, editCategory, hideAccount, hideCategory, MAX_NAME } from '../../db/lists';
import type { Account, Category, CategoryKind } from '../../domain/types';
import { accountName, categoryName, useT } from '../../i18n';
import { CategoryColorField } from '../../ui/ColorPicker';
import { Field, PageHeader, RowButton, Segmented } from '../../ui/controls';
import { ACCOUNT_ICONS, CategoryChip, Chip, EXPENSE_ICONS, iconFor, INCOME_ICONS } from '../../ui/icons';
import { Button, TitledSheet } from '../../ui/Sheet';

type Item = Category | Account;
const isCategory = (item: Item): item is Category => 'kind' in item;

/** Categories and payment methods work the same way: tap to change, removing only hides. */
function ListPage({ title, items, addLabel, nameOf, before, kind }: { title: string; items: Item[]; addLabel: string; nameOf: (item: Item) => string; before?: React.ReactNode; kind: CategoryKind | null }) {
  const t = useT();
  const { sheet, open, close } = useLocalSheet();
  const shown = items.filter((i) => !i.hidden);
  const removed = items.filter((i) => i.hidden);
  const editing = sheet?.startsWith('edit:') ? items.find((i) => i.id === sheet.slice(5)) : undefined;
  const row = (item: Item) => (
    <RowButton key={item.id} onClick={() => open(`edit:${item.id}`)}>
      <span className="flex items-center gap-3">
        {isCategory(item) ? <CategoryChip category={item} size={2.125} /> : <Chip icon={iconFor(item.icon)} color="var(--ink-2)" size={2.125} />}
        <span className="one-line min-w-0">{nameOf(item)}</span>
      </span>
    </RowButton>
  );
  return (
    <>
      <PageHeader title={title} back="/settings" />
      <div className="px-5 pb-24">
        {before}
        <div className="mt-1">{shown.map(row)}</div>
        <Button kind="soft" className="mt-3 w-full" onClick={() => open('new')}><Plus aria-hidden className="size-5" />{addLabel}</Button>
        {removed.length ? (
          <section className="mt-6">
            <h2 className="text-xs font-medium text-ink-2">{t.lists.hidden}</h2>
            <div className="opacity-70">{removed.map(row)}</div>
          </section>
        ) : null}
      </div>
      {sheet === 'new' || editing ? <Editor key={sheet} item={editing} kind={kind} last={shown.length === 1 && !editing?.hidden} taken={items.filter((i) => i.id !== editing?.id).map(nameOf)} nameOf={nameOf} onClose={close} /> : null}
    </>
  );
}

function Editor({ item, kind, last, taken, nameOf, onClose }: { item?: Item; kind: CategoryKind | null; last: boolean; taken: string[]; nameOf: (item: Item) => string; onClose: () => void }) {
  const t = useT();
  const { db } = useData();
  const toast = useToast();
  const icons = kind === null ? ACCOUNT_ICONS : kind === 'income' ? INCOME_ICONS : EXPENSE_ICONS;
  const [name, setName] = useState(item ? nameOf(item) : '');
  const [icon, setIcon] = useState(item?.icon ?? icons[0]!);
  const [color, setColor] = useState(item && isCategory(item) ? item.color : kind === 'income' ? 'green' : 'teal');
  const [error, setError] = useState<string | null>(null);
  const builtinName = item?.builtin ? (kind === null ? t.accounts : t.categories)[item.builtin] : undefined;
  const { icon: strong, fill } = useCategoryColor()(color);
  const iconColor = kind === null ? 'var(--ink-2)' : strong;

  const run = async (work: () => Promise<unknown>) => {
    try {
      await work();
      onClose();
    } catch {
      toast.failed();
    }
  };
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const clean = cleanName(name);
    if (!clean && !builtinName) return setError(t.lists.nameNeeded);
    if (taken.some((other) => other.toLocaleLowerCase() === (clean || builtinName!).toLocaleLowerCase())) return setError(t.lists.nameTaken);
    // A built-in one that still has its own name keeps following the language.
    const stored = clean === builtinName ? '' : clean;
    void run(() =>
      kind === null
        ? item ? editAccount(db, item.id, { name: stored, icon }) : addAccount(db, { name: clean, icon })
        : item ? editCategory(db, item.id, { name: stored, icon, color }) : addCategory(db, { kind, name: clean, icon, color }),
    );
  };
  const hide = (hidden: boolean) => {
    if (!item) return;
    const set = kind === null ? hideAccount : hideCategory;
    void run(async () => {
      await set(db, item.id, hidden);
      if (hidden) toast.undoable(t.toast.removed(nameOf(item)), () => set(db, item.id, false));
    });
  };
  const swatch = (on: boolean) => `grid size-11 place-items-center rounded-xl ${on ? 'bg-main-soft shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle'}`;

  return (
    <TitledSheet title={kind === null ? (item ? t.lists.editAccount : t.lists.newAccount) : item ? t.lists.editCategory : t.lists.newCategory} onClose={onClose} footer={<Button kind="primary" type="submit" form="list-editor" className="w-full">{t.save}</Button>}>
      <form id="list-editor" onSubmit={save} noValidate className="flex flex-col gap-4 pb-2">
        <div className="flex items-end gap-3">
          <span className="mb-0.5"><Chip icon={iconFor(icon)} color={iconColor} tint={kind === null ? undefined : fill} size={2.75} /></span>
          <div className="min-w-0 flex-1">
            <Field label={t.lists.name} error={error}>{(p) => <input {...p} value={name} maxLength={MAX_NAME} placeholder={builtinName} autoComplete="off" enterKeyHint="done" onChange={(e) => { setName(e.target.value); setError(null); }} />}</Field>
          </div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-ink-2">{t.lists.icon}</legend>
          <div className="grid grid-cols-[repeat(auto-fill,2.75rem)] justify-between gap-1.5">
            {icons.map((name, i) => {
              const Icon = iconFor(name);
              return <button key={name} type="button" aria-label={`${t.lists.icon} ${i + 1}`} aria-pressed={name === icon} onClick={() => setIcon(name)} className={swatch(name === icon)}><Icon aria-hidden className="size-[1.375rem]" strokeWidth={1.9} style={{ color: iconColor }} /></button>;
            })}
          </div>
        </fieldset>
        {kind === null ? null : <CategoryColorField value={color} onChange={setColor} />}
        {item ? (
          <div>
            <Button className="w-full" disabled={last && !item.hidden} onClick={() => hide(!item.hidden)}>{item.hidden ? t.lists.show : t.lists.hide}</Button>
            {item.hidden ? null : <p className="mt-1.5 text-xs text-ink-2">{last ? t.lists.last : t.lists.hideNote}</p>}
          </div>
        ) : null}
      </form>
    </TitledSheet>
  );
}

export function CategoriesPage() {
  const t = useT();
  const { ledger } = useData();
  const [kind, setKind] = useState<CategoryKind>('expense');
  return (
    <ListPage
      key={kind}
      title={t.settings.categories}
      kind={kind}
      items={ledger.categories.filter((c) => c.kind === kind)}
      addLabel={t.lists.addCategory}
      nameOf={(c) => categoryName(t, c as Category)}
      before={<Segmented label={t.settings.categories} value={kind} onChange={setKind} options={[{ value: 'expense', label: t.lists.expense }, { value: 'income', label: t.lists.income }]} />}
    />
  );
}

export function AccountsPage() {
  const t = useT();
  const { ledger } = useData();
  return <ListPage title={t.settings.accounts} kind={null} items={ledger.accounts} addLabel={t.lists.addAccount} nameOf={(a) => accountName(t, a as Account)} />;
}
