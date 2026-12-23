import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useData } from '../../app/data';
import { useLocalSheet } from '../../app/nav';
import { usePrefs, type Prefs } from '../../app/prefs';
import { usePeriod, useToday } from '../../app/today';
import { budgetFor } from '../../domain/budget';
import type { Theme } from '../../domain/colors';
import { monthOf } from '../../domain/dates';
import { shortRm } from '../../domain/money';
import { useT } from '../../i18n';
import { isInstalled, isIos } from '../../lib/platform';
import { useInstall } from '../../lib/pwa';
import { RowButton, Segmented, Switch } from '../../ui/controls';
import { TourSheet } from '../start/Tour';
import { BudgetSheet } from './BudgetSheet';
import { BackupRows, DangerZone } from './DataSection';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-1">
      <h2 className="border-b border-line-strong pb-1.5 text-xs font-semibold text-ink-2">{title}</h2>
      {children}
    </section>
  );
}
const Labelled = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="border-t border-line py-3 first-of-type:border-t-0"><p className="mb-1.5 font-medium">{label}</p>{children}</div>
);

export function SettingsPage() {
  const t = useT();
  const { ledger, demo, enterDemo, leaveDemo } = useData();
  const prefs = usePrefs();
  const today = useToday();
  const { setMonth } = usePeriod();
  const navigate = useNavigate();
  const install = useInstall();
  const { sheet, open, close } = useLocalSheet();
  const month = monthOf(today);
  const budget = budgetFor(ledger.budgets, month);

  const toggleDemo = async (on: boolean) => {
    if (on) await enterDemo();
    else leaveDemo();
    setMonth(month);
    void navigate('/');
  };

  return (
    <>
      <header className="sticky top-0 z-10 flex min-h-12 items-center bg-page px-5"><h1 className="text-xl font-semibold">{t.settings.title}</h1></header>
      <div className="px-5 pb-24">
        <Section title={t.settings.money}>
          <RowButton value={budget ? shortRm(budget) : t.settings.notSet} onClick={() => open('budget')}>{t.settings.budget}</RowButton>
          <RowButton value={ledger.recurring.length || undefined} to="/settings/recurring">{t.settings.recurring}</RowButton>
          <RowButton value={ledger.categories.filter((c) => !c.hidden).length} to="/settings/categories">{t.settings.categories}</RowButton>
          <RowButton value={ledger.accounts.filter((a) => !a.hidden).length} to="/settings/accounts">{t.settings.accounts}</RowButton>
        </Section>

        <Section title={t.settings.display}>
          <Labelled label={t.settings.theme}>
            <Segmented label={t.settings.theme} value={prefs.theme} onChange={(theme) => prefs.set({ theme })} options={(['system', 'light', 'dark'] as const).map((value) => ({ value, label: t.settings.themes[value] }))} />
          </Labelled>
          <RowButton value={prefs.main.startsWith('#') ? t.colors.own : t.colors.themes[prefs.main as Theme]} to="/settings/colours">{t.colors.title}</RowButton>
          <Labelled label={t.settings.language}>
            <Segmented label={t.settings.language} value={prefs.lang} onChange={(lang: Prefs['lang']) => prefs.set({ lang })} options={(['system', 'en', 'zh'] as const).map((value) => ({ value, label: t.settings.languages[value] }))} />
          </Labelled>
          <Labelled label={t.settings.textSize}>
            <Segmented label={t.settings.textSize} value={prefs.text} onChange={(text) => prefs.set({ text })} options={t.settings.sizes.map((label, value) => ({ value, label }))} />
          </Labelled>
          <p className="text-xs text-ink-2">{t.settings.auto}</p>
        </Section>

        <Section title={t.settings.help}>
          <RowButton onClick={() => open('tour')}>{t.settings.tour}</RowButton>
          {install && !isInstalled() ? <RowButton onClick={() => void install()}>{t.settings.install}</RowButton> : null}
          {isIos() && !isInstalled() ? <p className="border-t border-line py-3 text-xs text-ink-2">{t.settings.installIphone}</p> : null}
        </Section>

        <Section title={t.settings.data}>
          <Switch label={t.settings.demo} note={demo ? t.settings.demoLeave : t.settings.demoNote} checked={demo} onChange={(on) => void toggleDemo(on)} />
          {demo ? null : (
            <>
              <div className="border-t border-line"><BackupRows /></div>
              <p className="mt-1 text-xs text-ink-2">{t.settings.dataNote}</p>
            </>
          )}
        </Section>
        {demo ? null : <DangerZone />}
        <p className="mt-6 text-center text-xs text-ink-3">{t.app}{t.comma}{t.settings.version(__APP_VERSION__)}</p>
      </div>
      {sheet === 'budget' ? <BudgetSheet onClose={close} /> : null}
      {sheet === 'tour' ? <TourSheet onClose={close} /> : null}
    </>
  );
}
