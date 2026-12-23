import { isIos } from './platform';

/**
 * A short buzz when something is saved. Android vibrates. iPhones have no official way for web apps;
 * flipping a hidden switch control gives a tap on some iOS versions and does nothing on others.
 * Must be called straight from the tap, not later.
 */
export function buzz(): void {
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    } else if (isIos()) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      label.append(input);
      document.body.append(label);
      label.click();
      label.remove();
    }
  } catch {
    // The buzz is an extra; saving never depends on it.
  }
}
