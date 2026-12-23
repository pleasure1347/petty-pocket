import { useSyncExternalStore } from 'react';

/** Chrome's own install dialog, kept until someone asks for it in Settings. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}
let waiting: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = (event: InstallEvent | null) => {
  waiting = event;
  listeners.forEach((run) => run());
};

export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    changed(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => changed(null));
}

export function useInstall(): (() => Promise<void>) | null {
  const event = useSyncExternalStore((run) => (listeners.add(run), () => void listeners.delete(run)), () => waiting, () => null);
  if (!event) return null;
  return async () => {
    changed(null); // each one works once
    await event.prompt();
  };
}

const HOUR = 3_600_000;
/** Browsers look for a new version when a page loads. An installed app can stay open for days, so it also looks when it's opened again. */
export function lookForUpdates(registration: ServiceWorkerRegistration): void {
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < HOUR) return;
    last = Date.now();
    void registration.update().catch(() => undefined); // offline
  });
}

/**
 * The very first visit loads fonts before the offline helper is running. Asking for the pieces in use
 * once more puts them in its cache, so Chinese text looks the same offline.
 */
export async function keepFontsOffline(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  await Promise.all([navigator.serviceWorker.ready, document.fonts.ready]);
  // Being ready isn't enough: until it has taken over this page, requests go past it.
  if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  const used = performance.getEntriesByType('resource').map((r) => r.name).filter((url) => url.startsWith(location.origin) && url.endsWith('.woff2'));
  await Promise.all(used.map((url) => fetch(url).catch(() => undefined)));
}
