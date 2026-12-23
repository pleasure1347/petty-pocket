/** iPhones and iPads (iPads call themselves a Mac, but have a touch screen). */
export const isIos = (): boolean =>
  typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Opened from its own icon, not in a browser tab. */
export const isInstalled = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
