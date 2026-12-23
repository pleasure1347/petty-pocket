import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { categoryColor, css, parseHex, readMain, tokens, type CategoryColor, type Main } from '../domain/colors';
import { LangContext, phoneLang, type Lang } from '../i18n';
import { isIos } from '../lib/platform';

/** How this device shows the app. Kept outside the database because it's needed before the first paint. */
export interface Prefs {
  theme: 'system' | 'light' | 'dark';
  lang: 'system' | Lang;
  /** Index into TEXT_SIZES. */
  text: number;
  /** The main colour. Everything else is worked out from it. */
  main: Main;
  /** The last colour the user picked themself, kept while a ready-made theme is on. */
  ownColor?: `#${string}`;
}

/** Every key this app writes starts with this, so clearing never touches another app on the same address. */
export const STORAGE_PREFIX = 'pettypocket.';
const KEY = `${STORAGE_PREFIX}prefs`;
/** The finished colours, so index.html can show them before the app has loaded. */
const COLORS_KEY = `${STORAGE_PREFIX}colors`;
export const TEXT_SIZES = [0.9, 1, 1.15, 1.3] as const;
const defaults: Prefs = { theme: 'system', lang: 'system', text: 1, main: 'purple' };

export function readPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
      lang: saved.lang === 'en' || saved.lang === 'zh' ? saved.lang : 'system',
      text: typeof saved.text === 'number' && saved.text in TEXT_SIZES ? saved.text : 1,
      main: readMain(saved.main),
      ownColor: (typeof saved.ownColor === 'string' ? parseHex(saved.ownColor) : null) ?? undefined,
    };
  } catch {
    return defaults;
  }
}

/** Purple is already in the page; any other choice goes on top of it. */
function applyColors(main: Main): void {
  const old = document.getElementById('my-colors');
  const colors = main === 'purple' ? null : css(main);
  if (colors) {
    const style = old ?? Object.assign(document.createElement('style'), { id: 'my-colors' });
    if (style.textContent !== colors) style.textContent = colors;
    if (!old) document.head.append(style);
  } else old?.remove();
  try {
    if (colors) localStorage.setItem(COLORS_KEY, colors);
    else localStorage.removeItem(COLORS_KEY);
  } catch {
    // Without storage the choice still holds until the app is closed.
  }
}

/** iPhones tell web pages their text size only through this font; 17px is the standard size. */
function phoneText(): number {
  if (!isIos()) return 1; // Android applies its own size to the page (see the text-scale tag in index.html).
  const probe = document.createElement('span');
  probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden';
  document.body.append(probe);
  const size = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return size > 0 ? size / 17 : 1;
}

interface PrefsValue extends Prefs {
  dark: boolean;
  set: (change: Partial<Prefs>) => void;
  reset: () => void;
}
const PrefsContext = createContext<PrefsValue | null>(null);

function useSystemDark(): boolean {
  const query = useMemo(() => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null), []);
  const [dark, setDark] = useState(query?.matches ?? false);
  useEffect(() => {
    const update = () => setDark(query?.matches ?? false);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, [query]);
  return dark;
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(readPrefs);
  const [phone, setPhone] = useState<Lang>(phoneLang);
  const systemDark = useSystemDark();
  const dark = prefs.theme === 'system' ? systemDark : prefs.theme === 'dark';
  const lang = prefs.lang === 'system' ? phone : prefs.lang;

  useLayoutEffect(() => applyColors(prefs.main), [prefs.main]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokens(prefs.main, dark ? 'dark' : 'light')['--page']!);
  }, [dark, prefs.main]);
  useEffect(() => {
    // A change made in another open tab. Without this, the next change here would undo it.
    const update = (e: StorageEvent) => { if (e.key === KEY || e.key === null) setPrefs(readPrefs()); };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);
  useEffect(() => void (document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'), [lang]);
  useEffect(() => document.documentElement.style.setProperty('--app-text', String(TEXT_SIZES[prefs.text])), [prefs.text]);
  useEffect(() => {
    // Checked again on every return to the app, in case the phone's settings were changed meanwhile.
    const update = () => {
      if (document.visibilityState === 'hidden') return;
      document.documentElement.style.setProperty('--phone-text', String(phoneText()));
      setPhone(phoneLang());
    };
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('languagechange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('languagechange', update);
    };
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({
      ...prefs,
      dark,
      set: (change) =>
        setPrefs((old) => {
          const next = { ...old, ...change };
          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            // Without storage the choice still holds until the app is closed.
          }
          return next;
        }),
      reset: () => setPrefs(defaults),
    }),
    [prefs, dark],
  );
  return (
    <PrefsContext value={value}>
      <LangContext value={lang}>{children}</LangContext>
    </PrefsContext>
  );
}

export function usePrefs(): PrefsValue {
  const value = useContext(PrefsContext);
  if (!value) throw new Error('usePrefs needs <PrefsProvider>');
  return value;
}

/** A category's colours in the mode that's showing now. */
export function useCategoryColor(): (stored: string | undefined) => CategoryColor {
  const { dark } = usePrefs();
  return useCallback((stored = 'grey') => categoryColor(stored, dark ? 'dark' : 'light'), [dark]);
}
