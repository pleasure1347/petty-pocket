import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Check, Pipette } from 'lucide-react';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { usePrefs } from '../../app/prefs';
import { useToast } from '../../app/toast';
import { editCategory } from '../../db/lists';
import { categoryColor, THEMES, tokens, type Mode } from '../../domain/colors';
import type { Category } from '../../domain/types';
import { categoryName, useT } from '../../i18n';
import { CategoryColorField, colorName, ColorPicker } from '../../ui/ColorPicker';
import { PageHeader, RowButton } from '../../ui/controls';
import { CategoryChip } from '../../ui/icons';
import { Button, TitledSheet } from '../../ui/Sheet';
import { donutPaths } from '../stats/donut';

const SHARES = [0.5, 0.3, 0.2];

/** A small still picture of the app in one mode, whichever mode is on. */
function Preview({ mode, categories }: { mode: Mode; categories: Category[] }) {
  const t = useT();
  const { main } = usePrefs();
  const parts = categories.slice(0, SHARES.length).map((category, i) => ({ category, share: SHARES[i]!, fill: categoryColor(category.color, mode).fill }));
  const slices = donutPaths(parts.map(({ category, share }) => ({ categoryIds: [category.id], amount: 0, share })));
  return (
    <div role="img" aria-label={t.colors.preview(t.settings.themes[mode])} style={tokens(main, mode) as CSSProperties} className="min-w-0 rounded-[14px] border border-line-strong bg-page p-3 text-2xs text-ink">
      <p className="mb-2 text-xs font-semibold">{t.settings.themes[mode]}</p>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-[6px]"><span className="w-[52%] rounded-[2px] bg-chart" /><span className="hatch w-[18%] rounded-[2px]" /><span className="pale flex-1 rounded-[2px] rounded-r-[6px]" /></div>
      <ul className="mt-2 flex flex-col gap-1 text-ink-2">
        {[['bg-chart', t.home.spent], ['hatch', t.home.bills], ['pale', t.home.free]].map(([swatch, label]) => (
          <li key={label} className="flex gap-1.5"><span className={`mt-[0.2rem] size-2.5 shrink-0 rounded-[3px] ${swatch}`} />{label}</li>
        ))}
      </ul>
      <div className="mt-2.5 rounded-[10px] border border-line bg-raised p-2">
        <svg viewBox="0 0 216 216" className="mx-auto block size-16">
          {slices.map(({ d }, i) => <path key={d} d={d} fill={parts[i]!.fill} stroke="var(--raised)" strokeWidth="6" strokeLinejoin="round" />)}
        </svg>
        <ul className="mt-2 flex flex-col gap-1">
          {parts.map(({ category, share, fill }) => (
            <li key={category.id} className="flex gap-1.5"><span className="mt-[0.2rem] size-2.5 shrink-0 rounded-full" style={{ background: fill }} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{categoryName(t, category)}</span><span className="num text-ink-2">{t.stats.percent(share * 100)}</span></li>
          ))}
        </ul>
      </div>
      <p className="mt-2.5 rounded-[10px] bg-main py-2 text-center text-xs font-semibold text-on-main">{t.save}</p>
      <p className="mt-2 text-center text-xs font-medium text-main-text">{t.home.seeAll}</p>
    </div>
  );
}

export function ColorsPage() {
  const t = useT();
  const { ledger } = useData();
  const { main, ownColor, dark, set } = usePrefs();
  const { sheet, open, close } = useLocalSheet();
  const mode: Mode = dark ? 'dark' : 'light';
  const now = tokens(main, mode)['--main']!;
  const own = main.startsWith('#') ? main : null;
  const last = own ?? ownColor;
  const pick = (hex: `#${string}`) => set({ main: hex, ownColor: hex });
  const shown = ledger.categories.filter((c) => !c.hidden);
  const spending = shown.filter((c) => c.kind === 'expense');
  const editing = sheet?.startsWith('color:') ? ledger.categories.find((c) => c.id === sheet.slice(6)) : undefined;
  const tile = (key: string, on: boolean, label: string, swatch: ReactNode, onClick: () => void) => (
    <button key={key} type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 py-2 ${on ? 'bg-main-soft font-semibold shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-raised font-medium shadow-[inset_0_0_0_1px_var(--line-strong)]'}`}>
      {swatch}
      <span className="min-w-0 flex-1">{label}</span>
      {on ? <Check aria-hidden className="size-[1.125rem] shrink-0 text-main-text" strokeWidth={2.5} /> : null}
    </button>
  );
  const dot = (color: string) => <span aria-hidden className="size-6 shrink-0 rounded-full border border-line-strong" style={{ background: color }} />;

  return (
    <>
      <PageHeader title={t.colors.title} back="/settings" />
      <div className="px-5 pb-24">
        <div className="mt-1 grid grid-cols-2 gap-2.5 big-text:grid-cols-1">
          <Preview mode="light" categories={spending} />
          <Preview mode="dark" categories={spending} />
        </div>

        <section className="mt-5">
          <h2 className="mb-2 font-semibold">{t.colors.main}</h2>
          <div role="group" aria-label={t.colors.main} className="grid grid-cols-2 gap-2 big-text:grid-cols-1">
            {THEMES.map((name) => tile(name, main === name, t.colors.themes[name], dot(tokens(name, mode)['--main']!), () => set({ main: name })))}
            {tile('own', own !== null, t.colors.own, last ? dot(last) : <Pipette aria-hidden className="size-6 shrink-0 p-0.5 text-ink-2" />, () => pick((last ?? now) as `#${string}`))}
          </div>
          {own ? <div className="mt-4"><ColorPicker value={own} on onChange={pick} /></div> : null}
          <p className="mt-3 text-xs text-ink-2">{t.colors.mainNote}</p>
          <Button className="mt-4 w-full bg-raised" disabled={main === 'purple'} onClick={() => set({ main: 'purple' })}>{t.colors.reset}</Button>
          <p className="mt-1.5 text-xs text-ink-2">{t.colors.resetNote}</p>
        </section>

        <h2 className="mt-7 font-semibold">{t.colors.category}</h2>
        {([[t.lists.expense, spending], [t.lists.income, shown.filter((c) => c.kind === 'income')]] as const).map(([title, list]) => (
          <section key={title} className="mt-2.5">
            <h3 className="border-b border-line-strong pb-1.5 text-xs font-semibold text-ink-2">{title}</h3>
            {list.map((c) => (
              <RowButton key={c.id} value={colorName(t, c.color)} onClick={() => open(`color:${c.id}`)}>
                <span className="flex items-center gap-3"><CategoryChip category={c} size={2.125} /><span className="one-line min-w-0">{categoryName(t, c)}</span></span>
              </RowButton>
            ))}
          </section>
        ))}
      </div>
      {editing ? <CategoryColorSheet key={editing.id} category={editing} onClose={close} /> : null}
    </>
  );
}

function CategoryColorSheet({ category, onClose }: { category: Category; onClose: () => void }) {
  const t = useT();
  const { db } = useData();
  const toast = useToast();
  const [color, setColor] = useState(category.color);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    try {
      await editCategory(db, category.id, { color });
      onClose();
    } catch {
      toast.failed();
    }
  };
  return (
    <TitledSheet title={categoryName(t, category)} onClose={onClose} footer={<Button kind="primary" type="submit" form="category-color" className="w-full">{t.save}</Button>}>
      <form id="category-color" onSubmit={(e) => void save(e)} noValidate className="flex flex-col gap-4 pb-2">
        <CategoryChip category={{ ...category, color }} size={2.75} />
        <CategoryColorField value={color} onChange={setColor} />
      </form>
    </TitledSheet>
  );
}
