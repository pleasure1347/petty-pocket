import { describe, expect, it } from 'vitest';
import { amountText, amountValue, emptyAmount, existingAmount, press, type PadKey } from './amountInput';
import { addDays, addMonths, dayInMonth, daysIn, diffDays, eachMonth, firstFullMonth, isDate, isMonth, toDateStr, weekday } from './dates';
import { idFrom, isId, newId } from './ids';
import { amount, parseAmount, rm, shortRm, signedRm } from './money';

const plain = (s: string) => s.replace(/\u00a0/g, ' ');

describe('dates', () => {
  it('only accepts days that exist', () => {
    expect(['2026-12-23', '2028-02-29'].every(isDate)).toBe(true);
    expect(['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-1', '', null, 20261223].some(isDate)).toBe(false);
    expect(isMonth('2026-12')).toBe(true);
    expect(isMonth('2026-13')).toBe(false);
  });
  it('steps over month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-05', -17)).toBe('2024-12');
    expect(diffDays('2027-01-01', '2026-12-23')).toBe(9);
    expect(eachMonth('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(eachMonth('2027-01', '2026-12')).toEqual([]);
  });
  it('uses the last day when a month is too short', () => {
    expect(daysIn('2028-02')).toBe(29);
    expect(dayInMonth('2027-02', 31)).toBe('2027-02-28');
    expect(dayInMonth('2026-12', 31)).toBe('2026-12-31');
  });
  it('knows the first full month and the weekday', () => {
    expect(firstFullMonth('2026-12-01')).toBe('2026-12');
    expect(firstFullMonth('2026-12-23')).toBe('2027-01');
    expect(weekday('2026-12-23')).toBe(3);
  });
  it('reads the day from the device clock, not from UTC', () => {
    expect(toDateStr(new Date(2026, 11, 23, 0, 5))).toBe('2026-12-23');
    expect(toDateStr(new Date(2026, 11, 23, 23, 55))).toBe('2026-12-23');
  });
});

describe('money', () => {
  it('formats', () => {
    expect(amount(129200)).toBe('1,292.00');
    expect(amount(5)).toBe('0.05');
    expect(amount(165000, false)).toBe('1,650');
    expect(amount(123456789)).toBe('1,234,567.89');
    expect(plain(rm(-4540))).toBe('−RM 45.40');
    expect(plain(signedRm(12000))).toBe('+RM 120.00');
    expect(plain(signedRm(-600))).toBe('−RM 6.00');
    expect([165000, 1590].map((n) => plain(shortRm(n)))).toEqual(['RM 1,650', 'RM 15.90']);
  });
  it('reads what people type', () => {
    const cases: [string, number | null][] = [
      ['6', 600], ['6.5', 650], ['6.50', 650], ['.5', 50], ['1,234.50', 123450], ['1,234', 123400], ['RM 12', 1200], ['12,5', 1250], ['12,50', 1250],
      ['1,234,567', 123456700], ['', null], ['.', null], ['abc', null], ['-5', null], ['1.234', null], ['1.2.3', null], ['99999999999', null],
    ];
    for (const [text, sen] of cases) expect([text, parseAmount(text)]).toEqual([text, sen]);
  });
  it('never drifts when many amounts are added', () => {
    expect(Array.from({ length: 1000 }, () => parseAmount('0.10')!).reduce((a, b) => a + b, 0)).toBe(10000);
  });
});

describe('number pad', () => {
  const type = (...keys: PadKey[]) => keys.reduce(press, emptyAmount);
  it('builds an amount key by key', () => {
    expect(amountText(type('6', '.', '5', '0'))).toBe('6.50');
    expect(amountValue(type('6', '.', '5'))).toBe(650);
    expect(amountText(type('1', '2', '3', '4', '.'))).toBe('1,234.');
    expect(amountValue(type('.', '5'))).toBe(50);
    expect(amountText(emptyAmount)).toBe('0');
  });
  it('ignores keys that make no sense', () => {
    expect(type('0', '0', '7').text).toBe('7');
    expect(type('00').text).toBe('0');
    expect(type('6', '.', '.', '5').text).toBe('6.5');
    expect(type('6', '.', '5', '5', '9').text).toBe('6.55');
    expect(type('6', '.', '5', '00').text).toBe('6.50');
    expect(amountValue(type('9', '9', '9', '9', '9', '9', '9', '9', '9'))).toBe(999999900);
  });
  it('deletes the last key', () => {
    expect(type('6', '.', '5', 'del').text).toBe('6.');
    expect(type('6', 'del', 'del').text).toBe('');
  });
  it('replaces an existing amount with the first key', () => {
    expect(amountText(existingAmount(9600))).toBe('96.00');
    expect(press(existingAmount(9600), '2')).toEqual({ text: '2', fresh: false });
    expect(press(existingAmount(9600), '.')).toEqual({ text: '0.', fresh: false });
    expect(press(existingAmount(9600), 'del')).toEqual({ text: '', fresh: false });
  });
});

describe('ids', () => {
  it('makes valid, different UUIDs', () => {
    const ids = Array.from({ length: 500 }, newId);
    expect(ids.every(isId)).toBe(true);
    expect(new Set(ids).size).toBe(500);
  });
  it('gives the same UUID for the same text and different ones otherwise', () => {
    expect(idFrom('rent|2026-12')).toBe(idFrom('rent|2026-12'));
    const many = Array.from({ length: 5000 }, (_, i) => idFrom(`template-${i % 50}|${2000 + Math.floor(i / 50)}-01`));
    expect(many.every(isId)).toBe(true);
    expect(new Set(many).size).toBe(5000);
  });
});
