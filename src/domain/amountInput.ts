import { amount, MAX_AMOUNT, type Sen } from './money';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | '.' | 'del';

/** What has been typed on the number pad. `fresh`: an existing amount that the next key replaces. */
export interface AmountInput {
  text: string;
  fresh: boolean;
}

export const emptyAmount: AmountInput = { text: '', fresh: false };
export const existingAmount = (sen: Sen): AmountInput => ({ text: amount(sen).replace(/,/g, ''), fresh: true });

export const amountValue = ({ text }: AmountInput): Sen => {
  const [whole = '', cents = ''] = text.split('.');
  return Number(whole || 0) * 100 + Number(cents.padEnd(2, '0'));
};

export function press(input: AmountInput, key: PadKey): AmountInput {
  const text = input.fresh ? '' : input.text;
  if (key === 'del') return { text: text.slice(0, -1), fresh: false };
  if (key === '.') return { text: text.includes('.') ? text : `${text || '0'}.`, fresh: false };

  let next = text;
  for (const digit of key) {
    const cents = next.split('.')[1];
    if (cents !== undefined) {
      if (cents.length < 2) next += digit;
    } else if (next === '0' || next === '') {
      next = digit; // no leading zeros
    } else if (amountValue({ text: next + digit, fresh: false }) <= MAX_AMOUNT) {
      next += digit;
    }
  }
  return { text: next, fresh: false };
}

/** The typed text with thousands separators; what was typed after the dot stays as typed. */
export function amountText({ text }: AmountInput): string {
  if (!text) return '0';
  const [whole = '0', cents] = text.split('.');
  const grouped = amount(Number(whole) * 100, false);
  return cents === undefined ? grouped : `${grouped}.${cents}`;
}
