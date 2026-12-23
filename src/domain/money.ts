/** Money is always whole sen (RM 6.50 is 650), so adding it up never drifts. */
export type Sen = number;

export const MAX_AMOUNT: Sen = 999_999_999; // RM 9,999,999.99
const NBSP = '\u00a0';
const MINUS = '\u2212';

const group = (whole: number) => String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** `1,292.00`, without sign or currency. */
export function amount(sen: Sen, cents = true): string {
  const abs = Math.abs(Math.round(sen));
  const whole = Math.floor(abs / 100);
  return cents ? `${group(whole)}.${String(abs % 100).padStart(2, '0')}` : group(whole);
}

/** `RM 1,292.00`, or `−RM 45.40` below zero. The space never breaks across lines. */
export const rm = (sen: Sen, cents = true): string => `${sen < 0 ? MINUS : ''}RM${NBSP}${amount(sen, cents)}`;
/** Always with a sign: `+RM 120.00`. */
export const signedRm = (sen: Sen): string => (sen < 0 ? rm(sen) : `+${rm(sen)}`);
/** Whole ringgit when there are no sen to show: `RM 1,650`, `RM 15.90`. */
export const shortRm = (sen: Sen): string => rm(sen, sen % 100 !== 0);

/**
 * Reads what a person types: `6`, `6.5`, `1,234.50`, `RM 12`. A lone comma with one or two digits
 * after it is a decimal comma, because some phones show that key instead of a dot.
 */
export function parseAmount(text: string): Sen | null {
  let s = text.trim().replace(/^rm/i, '').replace(/\s/g, '');
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  s = s.replace(/,(?=\d{3}(\D|$))/g, '');
  const m = /^(\d*)(?:\.(\d{0,2}))?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return null;
  const sen = Number(m[1] || 0) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return sen <= MAX_AMOUNT ? sen : null;
}
