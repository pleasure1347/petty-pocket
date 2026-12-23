import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';
import { categoryColor, chipTint, COLORS, contrast, css, parseHex, readMain, SHAPE, TEXT, textOn, THEMES, tokens, type Main, type Mode } from './colors';
import { defaultCategories } from './defaults';

const MODES: Mode[] = ['light', 'dark'];
const STEPS = ['00', '33', '66', '99', 'cc', 'ff'];
const GRID = STEPS.flatMap((r) => STEPS.flatMap((g) => STEPS.map((b): Main => `#${r}${g}${b}`)));
const SURFACES = ['page', 'raised', 'subtle'];
/** A see-through colour lying on a solid one. */
function over(surface: string, top: string): string {
  const alpha = top.length > 7 ? parseInt(top.slice(7), 16) / 255 : 1;
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(surface.slice(i, i + 2), 16) * (1 - alpha) + parseInt(top.slice(i, i + 2), 16) * alpha).toString(16).padStart(2, '0')).join('')}`;
}
const table = (main: Main, mode: Mode, names: string[]) => names.map((n) => tokens(main, mode)[`--${n}`]).join(' ');

describe('the purple theme', () => {
  const names = ['page', 'raised', 'subtle', 'line', 'line-strong', 'ink', 'ink-2', 'ink-3', 'main', 'on-main', 'main-text', 'chart', 'main-soft', 'mute', 'rest', 'over', 'on-over', 'over-soft', 'amber', 'amber-soft', 'good', 'thumb', 'knob', 'toast', 'on-toast', 'scrim', 'shadow'];
  it('has exactly the chosen colours', () => {
    expect(table('purple', 'light', names)).toBe('#f5f3fa #ffffff #f2eff9 #e3ddf0 #c8bfdd #1c1530 #5d5577 #6b6385 #6d28d9 #ffffff #7c3aed #7c3aed #efe7fd #b3aac8 #7a7391 #b5321a #ffffff #fbeae5 #855600 #fbf2dc #0b6b50 #ffffff #ffffff #1c1530 #ffffff #1c153075 #00000033');
    expect(table('purple', 'dark', names)).toBe('#0c0914 #15111f #1d1729 #2a2340 #453b63 #efeaf9 #a99fc4 #9288ae #8b5cf6 #0c0914 #a78bfa #8b5cf6 #2d204a #544a72 #8b82a6 #f28068 #2a0f09 #3a211b #e3b252 #2f2713 #4cc79c #3a3056 #ffffff #efeaf9 #1c1530 #0503099e #00000033');
  });
});

describe('reading a colour', () => {
  it('accepts short and long codes, with or without #', () => {
    expect(['abc', '#abc', 'aabbcc', '#AABBCC', '  #Abc '].map(parseHex)).toEqual(Array(5).fill('#aabbcc'));
    expect(['', '#', 'ab', '#abcd', '#aabbc', '#aabbccdd', 'purple', '#ggg', 'a b c', 'url(x)'].map(parseHex)).toEqual(Array(10).fill(null));
  });
  it('falls back to purple when a stored choice makes no sense', () => {
    expect(THEMES.map(readMain)).toEqual([...THEMES]);
    expect(readMain('#FFF000')).toBe('#fff000');
    expect([undefined, null, 5, {}, '', 'jade', 'aabbcc', 'constructor', '#12', '#fff;}body{'].map(readMain)).toEqual(Array(10).fill('purple'));
  });
  it('writes both modes as plain CSS', () => {
    expect(css('#ff0000')).toMatch(/^:root\{(--[\w-]+:[#\w%]+;?)+\}\[data-theme='dark'\]\{(--[\w-]+:[#\w%]+;?)+\}$/);
  });
});

describe('everything stays readable, whatever main colour is picked', () => {
  it.each(MODES)('%s', (mode) => {
    const bad: string[] = [];
    for (const main of [...THEMES, ...GRID]) {
      const t = tokens(main, mode) as Record<string, string>;
      const need = (min: number, color: string, on: string) => {
        const ratio = contrast(t[`--${color}`]!, t[`--${on}`]!);
        if (ratio < min) bad.push(`${main}: ${color} on ${on} ${ratio.toFixed(2)}`);
      };
      for (const color of ['ink', 'ink-2', 'ink-3', 'main-text', 'good', 'amber', 'over']) for (const on of SURFACES) need(TEXT, color, on);
      for (const color of ['ink', 'ink-2', 'main-text']) need(TEXT, color, 'main-soft');
      for (const [color, on] of [['on-main', 'main'], ['on-over', 'over'], ['on-rest', 'rest'], ['on-toast', 'toast'], ['toast-action', 'toast'], ['ink', 'thumb'], ['ink', 'amber-soft'], ['amber', 'amber-soft']] as const) need(TEXT, color, on);
      for (const color of ['chart', 'main-edge', 'rest', 'over']) for (const on of SURFACES) need(SHAPE, color, on);
      // The pointer's and the finger's tint lie on top of a surface, under the text.
      for (const tint of ['hover', 'press']) {
        const on = (surface: string, top = t[`--${tint}`]!) => over(surface, top);
        const under = (color: string, surface: string) => { if (contrast(t[`--${color}`]!, on(t[`--${surface}`]!, t[`--${{ main: 'main', 'main-soft': 'soft' }[surface] ?? 'link'}-${tint}`]!)) < TEXT) bad.push(`${main}: ${color} on ${tint} over ${surface}`); };
        under('on-main', 'main');
        for (const surface of [...SURFACES, 'main-soft']) under('main-text', surface);
        for (const surface of SURFACES) if (contrast(t['--ink']!, on(t[`--${surface}`]!)) < TEXT) bad.push(`${main}: ink on ${tint} over ${surface}`);
      }
      // A category keeps its colour while the surfaces around it change.
      for (const stored of [...COLORS, '#ffff00', '#ff0000', '#808080']) for (const on of SURFACES) {
        const { fill, icon } = categoryColor(stored, mode);
        const surface = t[`--${on}`]!;
        if (contrast(fill, surface) < SHAPE || contrast(icon, chipTint(fill, surface, mode)) < SHAPE) bad.push(`${main}: category ${stored} on ${on}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('keeps the picked colour itself on buttons', () => {
    for (const mode of MODES) for (const main of GRID) expect(tokens(main, mode)['--main']).toBe(main);
    expect([textOn('#ffff00'), textOn('#000080')]).toEqual(['#0c0914', '#ffffff']);
  });
});

describe('category colours', () => {
  it.each(MODES)('every named and picked one can be seen, and read on: %s', (mode) => {
    const t = tokens('purple', mode) as Record<string, string>;
    for (const stored of [...COLORS, ...GRID]) {
      const { fill, on, icon } = categoryColor(stored, mode);
      expect([stored, contrast(fill, on) >= TEXT]).toEqual([stored, true]);
      for (const surface of SURFACES.map((s) => t[`--${s}`]!)) {
        expect([stored, contrast(fill, surface) >= SHAPE, contrast(icon, chipTint(fill, surface, mode)) >= SHAPE]).toEqual([stored, true, true]);
      }
    }
  });
  it('has fifteen different ones, and every starting category uses one', () => {
    for (const mode of MODES) expect(new Set(COLORS.map((c) => categoryColor(c, mode).fill)).size).toBe(15);
    expect(defaultCategories().every((c) => COLORS.includes(c.color))).toBe(true);
  });
  it('shows an unknown name or a broken code as grey', () => {
    const grey = categoryColor('grey', 'dark');
    for (const stored of ['', 'mauve', 'constructor', '#12', 'aabbcc']) expect(categoryColor(stored, 'dark')).toEqual(grey);
  });
  it('comes back from a backup, a picked one too', () => {
    const categories = defaultCategories().map((c, i) => (i ? c : { ...c, color: '#12ab9f' }));
    const read = parseBackup(JSON.stringify({ app: 'petty-pocket', version: 1, savedAt: '', data: { transactions: [], categories, accounts: [], budgets: [], recurring: [], settings: [] } }));
    expect(read.ok && read.data.categories[0]!.color).toBe('#12ab9f');
  });
});
