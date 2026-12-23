import { expect, it } from 'vitest';
import { en } from './en';
import { zh } from './zh';

/** Every text as "path: value", with example values filled in where a text needs them. */
function texts(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (typeof node === 'function') return texts((node as (...args: unknown[]) => unknown)(...(/date\.|daysLeft|count|found|elsewhere/.test(path) ? ['2026-12-23', '2026-12-23'] : ['A', 'B'])), path);
  return Object.entries(node as object).flatMap(([key, value]) => texts(value, path ? `${path}.${key}` : key));
}

it('has every text in both languages', () => {
  const [english, chinese] = [texts(en), texts(zh)];
  expect(chinese.map(([path]) => path).sort()).toEqual(english.map(([path]) => path).sort());
  // Only the empty "a day" in Chinese is on purpose: 每天 already says it.
  expect(chinese.filter(([, text]) => !text.trim()).map(([path]) => path)).toEqual(['home.aDay']);
  expect(english.filter(([, text]) => !text.trim())).toEqual([]);
});

it('leaves no English behind in the Chinese texts, apart from names', () => {
  const names = /Petty Pocket|Touch n Go|English|Wi-Fi|Spotify|Safari|iPhone|DELETE|App|AA|RM|2026-12-23|undefined|NaN|[AB]\b/g;
  expect(texts(zh).filter(([, text]) => /[a-z]{2,}/i.test(text.replace(names, '')))).toEqual([]);
});

it('puts a space between Chinese and other letters in names', () => {
  expect(zh.entries.iPaid('Wei Jie')).toBe('我还 Wei Jie');
  expect(zh.entries.theyPaid('小明')).toBe('小明还我');
  expect(zh.entries.transfer('银行转账', 'Touch n Go')).toBe('银行转账到 Touch n Go');
  expect(zh.entries.transfer('银行转账', '现金')).toBe('银行转账到现金');
});
