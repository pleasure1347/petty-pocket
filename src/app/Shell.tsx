import { useEffect, useRef } from 'react';
import { ChartColumn, House, List, Plus, Settings, type LucideIcon } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation, useParams, type Location } from 'react-router';
import { setSetting } from '../db/settings';
import { isMonth } from '../domain/dates';
import { dueDate } from '../domain/recurring';
import { EntrySheet } from '../features/entry/EntrySheet';
import { EntriesPage } from '../features/entries/EntriesPage';
import { HomePage } from '../features/home/HomePage';
import { ColorsPage } from '../features/settings/ColorsPage';
import { AccountsPage, CategoriesPage } from '../features/settings/ListPages';
import { RecurringPage } from '../features/settings/RecurringPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { BudgetStep } from '../features/start/BudgetStep';
import { TourSheet } from '../features/start/Tour';
import { Welcome } from '../features/start/Welcome';
import { StatsPage } from '../features/stats/StatsPage';
import { useT } from '../i18n';
import { useData } from './data';
import { backgroundOf, useCloseSheet, useOpenSheet } from './nav';

const HOME: Location = { pathname: '/', search: '', hash: '', state: null, key: 'home' } as Location;

/** The frame: one page, the bar at the bottom, and a sheet on top when its address is open. */
export function Shell() {
  const location = useLocation();
  const { ledger, demo, db } = useData();
  const isSheet = /^\/(add|entry|due)(\/|$)/.test(location.pathname);
  const page = isSheet ? (backgroundOf(location) ?? HOME) : location;
  const { setup } = ledger.settings;
  // Someone with entries but no finished setup (restored data, for example) goes straight to Home.
  const starting = page.pathname === '/' && (setup === 'budget' || (setup === 'new' && !ledger.transactions.length));

  return (
    <>
      <div className="@container/page mx-auto flex h-full max-w-[30rem] flex-col bg-page pt-[env(safe-area-inset-top)] sm:border-x sm:border-line">
        {demo ? <DemoBanner /> : null}
        <main key={page.pathname + page.search} id="page" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Routes location={page}>
            <Route path="/" element={starting ? setup === 'budget' ? <BudgetStep /> : <Welcome /> : <HomePage />} />
            <Route path="/entries" element={<EntriesPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/colours" element={<ColorsPage />} />
            <Route path="/settings/categories" element={<CategoriesPage />} />
            <Route path="/settings/accounts" element={<AccountsPage />} />
            <Route path="/settings/recurring" element={<RecurringPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        {starting ? null : <TabBar path={page.pathname} />}
      </div>
      {isSheet ? (
        <Routes>
          <Route path="/add" element={<NewEntry />} />
          <Route path="/entry/:id" element={<ExistingEntry />} />
          <Route path="/due/:id/:period" element={<DueEntry />} />
        </Routes>
      ) : null}
      {setup === 'tour' && page.pathname === '/' && !isSheet ? <TourSheet onClose={() => void setSetting(db, 'setup', 'done')} /> : null}
    </>
  );
}

function NewEntry() {
  return <EntrySheet mode={{ kind: 'new' }} onClose={useCloseSheet()} />;
}

function ExistingEntry() {
  const { id } = useParams();
  const { ledger } = useData();
  const close = useCloseSheet();
  // Kept from when it opened, so the form doesn't change under the person's fingers while it closes.
  const entry = useRef(ledger.transactions.find((e) => e.id === id));
  return entry.current ? <EntrySheet mode={{ kind: 'edit', entry: entry.current }} onClose={close} /> : <Gone onClose={close} />;
}

function DueEntry() {
  const { id, period } = useParams();
  const { ledger } = useData();
  const close = useCloseSheet();
  const template = useRef(ledger.recurring.find((r) => r.id === id));
  const due = template.current && isMonth(period) ? dueDate(template.current, period) : null;
  return due ? <EntrySheet mode={{ kind: 'due', item: { template: template.current!, period: period!, due } }} onClose={close} /> : <Gone onClose={close} />;
}

/** The address points to something that isn't there any more. */
function Gone({ onClose }: { onClose: () => void }) {
  useEffect(onClose, [onClose]);
  return null;
}

function TabBar({ path }: { path: string }) {
  const t = useT();
  const openSheet = useOpenSheet();
  const tab = (to: string, label: string, Icon: LucideIcon) => {
    const on = to === '/' ? path === '/' : path.startsWith(to);
    return (
      <Link
        to={to}
        // Tabs take each other's place, so Back goes to Home and not through every tab visited.
        replace={path !== '/' || on}
        aria-current={on ? 'page' : undefined}
        onClick={() => on && document.getElementById('page')?.scrollTo({ top: 0 })}
        className={`flex h-[52px] min-w-0 flex-col items-center justify-center gap-1 text-[min(0.75rem,14px)] leading-none ${on ? 'font-semibold' : 'font-medium text-ink-3'}`}
      >
        <Icon aria-hidden className={`size-[22px] ${on ? 'text-main-text' : ''}`} strokeWidth={on ? 2.1 : 1.75} />
        <span className="max-w-full truncate leading-tight">{label}</span>
      </Link>
    );
  };
  return (
    <nav aria-label={t.tabs.label} className="grid shrink-0 grid-cols-[1fr_1fr_108px_1fr_1fr] items-start border-t border-line bg-page px-2 pt-2 pb-safe">
      {tab('/', t.tabs.home, House)}
      {tab('/entries', t.tabs.entries, List)}
      <button type="button" onClick={() => openSheet('/add')} className="mx-1 flex h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-main text-[min(1rem,19px)] font-semibold text-on-main">
        <Plus aria-hidden className="size-[22px]" strokeWidth={2.4} />
        {t.tabs.add}
      </button>
      {tab('/stats', t.tabs.stats, ChartColumn)}
      {tab('/settings', t.tabs.settings, Settings)}
    </nav>
  );
}

function DemoBanner() {
  const t = useT();
  const { leaveDemo } = useData();
  return (
    <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 bg-amber-soft pl-5 pr-2 text-xs">
      <span className="font-medium text-amber">{t.demo.banner}</span>
      <Link to="/" onClick={leaveDemo} className="flex min-h-11 items-center px-3 font-semibold">{t.demo.leave}</Link>
    </div>
  );
}
