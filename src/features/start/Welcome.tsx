import { FlaskConical, Plus } from 'lucide-react';
import { useData } from '../../app/data';
import { useOpenSheet } from '../../app/nav';
import { usePrefs } from '../../app/prefs';
import { usePeriod, useToday } from '../../app/today';
import { monthOf } from '../../domain/dates';
import { useLang, useT } from '../../i18n';
import { isInstalled, isIos } from '../../lib/platform';
import { Logo } from '../../ui/icons';
import { Button } from '../../ui/Sheet';
import { useRestore } from '../settings/DataSection';

/** First open: straight into logging one expense. The budget and the tour come after it. */
export function Welcome() {
  const t = useT();
  const lang = useLang();
  const prefs = usePrefs();
  const { enterDemo } = useData();
  const { setMonth } = usePeriod();
  const today = useToday();
  const openSheet = useOpenSheet();
  const { element, pick } = useRestore();
  return (
    <div className="flex min-h-full flex-col px-5 pb-safe">
      <header className="flex min-h-12 items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-lg font-semibold"><Logo />{t.app}</span>
        <button type="button" lang={lang === 'zh' ? 'en' : 'zh-Hans'} onClick={() => prefs.set({ lang: lang === 'zh' ? 'en' : 'zh' })} className="-mr-2 min-h-11 px-2 font-medium text-main-text">{t.welcome.language}</button>
      </header>

      <h1 className="mt-5 text-4xl font-semibold leading-[1.12] tracking-[-0.025em]">{t.welcome.title[0]}<br />{t.welcome.title[1]}</h1>
      <p className="mt-2.5 text-md text-ink-2">{t.welcome.sub}</p>

      <button type="button" onClick={() => openSheet('/add')} className="mt-5 flex min-h-19 w-full items-center gap-3 rounded-2xl border-2 border-chart bg-main-soft px-3.5 py-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-main"><Plus className="size-6 text-on-main" strokeWidth={2.4} /></span>
        <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{t.welcome.first}</span><span className="block text-xs text-ink-2">{t.welcome.firstSub}</span></span>
        <span className="num shrink-0 font-semibold text-ink-2 big-text:hidden">RM&nbsp;0.00</span>
      </button>

      <div aria-hidden className="mt-1.5">
        {[['32%', '16%', 1], ['23%', '18%', 0.7], ['28%', '13%', 0.4]].map(([a, b, opacity]) => (
          <div key={a} className="flex h-[3.25rem] items-center gap-3" style={{ opacity }}>
            <span className="size-9 rounded-[10px] bg-line" /><span className="flex-1"><span className="block h-2.5 rounded-full bg-line" style={{ width: a }} /></span><span className="h-2.5 rounded-full bg-line" style={{ width: b }} />
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-4 font-semibold">{t.welcome.steps}</h2>
      <ol className="flex flex-col gap-4">
        {t.welcome.list.map(([title, sub], i) => (
          <li key={title} className="flex items-start gap-3">
            <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${i ? 'text-ink-2 shadow-[inset_0_0_0_1.5px_var(--line-strong)]' : 'bg-main text-on-main'}`}>{i + 1}</span>
            <span><span className={`block ${i ? 'font-medium' : 'font-semibold'}`}>{title}</span><span className="block text-xs text-ink-2">{sub}</span></span>
          </li>
        ))}
      </ol>
      {isIos() && !isInstalled() ? <p className="mt-5 rounded-xl bg-amber-soft px-3.5 py-3 text-xs text-ink">{t.welcome.iphone}</p> : null}

      <div className="mt-auto flex flex-col gap-1 pt-6">
        <Button onClick={() => { setMonth(monthOf(today)); void enterDemo(); }}><FlaskConical aria-hidden className="size-[1.125rem] text-ink-2" />{t.welcome.demo}</Button>
        <Button kind="plain" onClick={pick}>{t.welcome.restore}</Button>
      </div>
      {element}
    </div>
  );
}
