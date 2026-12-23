import { Component, useEffect, type ReactNode } from 'react';
import { HashRouter } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { DEMO_DB, PettyDB } from '../db/db';
import { messages, phoneLang, useT } from '../i18n';
import { keepFontsOffline, lookForUpdates } from '../lib/pwa';
import { Button } from '../ui/Sheet';
import { readPrefs } from './prefs';
import { AppProviders } from './Providers';
import { useToast } from './toast';

const real = new PettyDB();
const demo = new PettyDB(DEMO_DB);

export function App() {
  return (
    <Problem>
      <AppProviders real={real} demo={demo} router={HashRouter}>
        <Updates />
      </AppProviders>
    </Problem>
  );
}

/** Offers a new version when there is one. It only switches when tapped. */
function Updates() {
  const t = useT();
  const { show } = useToast();
  const { needRefresh: [ready], updateServiceWorker } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      if (registration) lookForUpdates(registration);
      void keepFontsOffline();
    },
  });
  const update = () => {
    // Reloads as soon as the new version has taken over. The library only does so when the app was already
    // stored on the device at the start, so on someone's first day tapping Update would seem to do nothing.
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    void updateServiceWorker(true);
  };
  useEffect(() => {
    if (ready) show({ text: t.toast.update, sticky: true, action: { label: t.toast.updateNow, run: update } });
    // Asked once per new version, not again when the language changes.
    // eslint-disable-next-line
  }, [ready]);
  return null;
}

/** A plain message instead of a blank page when something breaks. The entries are safe in the database. */
class Problem extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError = (error: Error) => ({ error });
  override render() {
    if (!this.state.error) return this.props.children;
    const { lang } = readPrefs();
    const t = messages[lang === 'system' ? phoneLang() : lang].error;
    const blocked = /MissingAPI|OpenFailed|InvalidState|Security/.test(this.state.error.name);
    return (
      <div role="alert" className="mx-auto flex h-full max-w-[24rem] flex-col justify-center gap-3 px-5">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="text-ink-2">{blocked ? t.storage : t.body}</p>
        <Button kind="primary" onClick={() => window.location.reload()}>{t.reload}</Button>
      </div>
    );
  }
}
