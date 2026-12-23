/**
 * Every colour in the app, and the maths that keeps them readable. The page gets them as CSS variables named after
 * their job. This file imports nothing, so the build and the icon script can load it too.
 *
 * What the colours mean, on every screen:
 * main = buttons, links and what's selected; chart = spending in charts, in shades of the main colour;
 * good = money coming in or saved; amber = needs you; over = over budget or delete.
 * Category colours always come with an icon and a name.
 */
export type Mode = 'light' | 'dark';
export const THEMES = ['purple', 'blue', 'teal', 'pink', 'slate'] as const;
export type Theme = (typeof THEMES)[number];
/** A ready-made theme, or the user's own colour as `#rrggbb`. */
export type Main = Theme | `#${string}`;

const MAIN: Record<Theme, Record<Mode, string>> = {
  purple: { light: '#6d28d9', dark: '#8b5cf6' },
  blue: { light: '#2563eb', dark: '#3b82f6' },
  teal: { light: '#0f766e', dark: '#14b8a6' },
  pink: { light: '#be185d', dark: '#ec4899' },
  slate: { light: '#475569', dark: '#94a3b8' },
};
/** Purple's own colours for links and charts. The other themes work theirs out from the main colour. */
const PURPLE: Record<Mode, { text: string; chart: string }> = {
  light: { text: '#7c3aed', chart: '#7c3aed' },
  dark: { text: '#a78bfa', chart: '#8b5cf6' },
};
/** Surfaces, lines and text. Tinted with purple here; other main colours lend them their own tint. */
const NEUTRALS: Record<Mode, Record<string, string>> = {
  light: {
    page: '#f5f3fa', raised: '#ffffff', subtle: '#f2eff9', line: '#e3ddf0', 'line-strong': '#c8bfdd', ink: '#1c1530', 'ink-2': '#5d5577', 'ink-3': '#6b6385',
    mute: '#b3aac8', rest: '#7a7391', thumb: '#ffffff', toast: '#1c1530', 'on-toast': '#ffffff', scrim: '#1c1530',
  },
  dark: {
    page: '#0c0914', raised: '#15111f', subtle: '#1d1729', line: '#2a2340', 'line-strong': '#453b63', ink: '#efeaf9', 'ink-2': '#a99fc4', 'ink-3': '#9288ae',
    mute: '#544a72', rest: '#8b82a6', thumb: '#3a3056', toast: '#efeaf9', 'on-toast': '#1c1530', scrim: '#050309',
  },
};
/** The same for every main colour, because they have a meaning. */
const FIXED: Record<Mode, Record<string, string>> = {
  light: { over: '#b5321a', 'on-over': '#ffffff', 'over-soft': '#fbeae5', amber: '#855600', 'amber-soft': '#fbf2dc', good: '#0b6b50', knob: '#ffffff', shadow: '#00000033' },
  dark: { over: '#f28068', 'on-over': '#2a0f09', 'over-soft': '#3a211b', amber: '#e3b252', 'amber-soft': '#2f2713', good: '#4cc79c', knob: '#ffffff', shadow: '#00000033' },
};
/** How strong a tint is, from 0 to 1, or as the last two digits of a colour. */
const STRENGTH = { light: { chip: 0.12, soft: 0.12, hover: '0a', press: '1a', scrim: '75' }, dark: { chip: 0.2, soft: 0.2, hover: '0d', press: '1f', scrim: '9e' } } as const;
/** The last two digits for a colour that lets half, or a quarter, of what's behind it through. */
const [HALF, MOST] = ['80', 'c0'];

/** Category colours by the name that's stored, chosen to be as different from each other as fifteen can be. */
const CATEGORY: Record<string, Record<Mode, string>> = {
  orange: { light: '#bc5b28', dark: '#eb7002' },
  brown: { light: '#623100', dark: '#8e6d5c' },
  gold: { light: '#b37f00', dark: '#f5ca7a' },
  olive: { light: '#5e5f01', dark: '#acbb53' },
  green: { light: '#006a44', dark: '#47aa63' },
  teal: { light: '#409596', dark: '#35c1bf' },
  cyan: { light: '#056d90', dark: '#0096b0' },
  blue: { light: '#127eee', dark: '#3ba1ff' },
  indigo: { light: '#2b2d69', dark: '#a3b4fe' },
  violet: { light: '#672baa', dark: '#8865d1' },
  purple: { light: '#a160c0', dark: '#d273dd' },
  pink: { light: '#b42d7f', dark: '#c95a8b' },
  rose: { light: '#690830', dark: '#f5909a' },
  red: { light: '#bb220d', dark: '#cf3921' },
  grey: { light: '#4f4b57', dark: '#cecdd4' },
};
export const COLORS = Object.keys(CATEGORY);

const WHITE = '#ffffff';
const NEAR_BLACK = '#0c0914';
const BLACK = '#000000';
/** What large shapes and icons need against what's behind them, and what text needs. */
export const SHAPE = 3;
export const TEXT = 4.5;

type Three = [number, number, number];
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encoded = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (hex: string): Three => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Three;
const toHex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;

/** Lightness, strength and hue as the eye sees them (OKLCH). */
function toLch(hex: string): Three {
  const [r, g, b] = rgb(hex).map(linear) as Three;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(x, y), Math.atan2(y, x)];
}
/** Back to a hex colour. When a screen can't show it that strong, it gets paler, not another hue. */
function fromLch(light: number, strength: number, hue: number): string {
  for (let c = Math.max(0, strength); ; c = Math.max(0, c - 0.002)) {
    const [x, y] = [c * Math.cos(hue), c * Math.sin(hue)];
    const l = (light + 0.3963377774 * x + 0.2158037573 * y) ** 3;
    const m = (light - 0.1055613458 * x - 0.0638541728 * y) ** 3;
    const s = (light - 0.0894841775 * x - 1.291485548 * y) ** 3;
    const out = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (!c || out.every((v) => v > -0.0005 && v < 1.0005)) return toHex(out.map((v) => encoded(Math.max(0, v))));
  }
}
const mix = (a: string, b: string, part: number) => toHex(rgb(a).map((v, i) => v * (1 - part) + rgb(b)[i]! * part));
const brightness = (hex: string) => { const [r, g, b] = rgb(hex).map(linear) as Three; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** From 1 (the same) to 21 (black on white). */
export function contrast(a: string, b: string): number {
  const [x, y] = [brightness(a), brightness(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The text colour that can be read on a filled button or slice. */
export const textOn = (fill: string): string => [WHITE, NEAR_BLACK].find((c) => contrast(c, fill) >= TEXT) ?? BLACK;

/** The same hue, moved just far enough from every background: darker in light mode, lighter in dark mode. */
export function nudge(color: string, backgrounds: string[] | ((color: string) => string[]), min: number, mode: Mode): string {
  let [light, strength, hue] = toLch(color);
  let out = color;
  const tooClose = () => (typeof backgrounds === 'function' ? backgrounds(out) : backgrounds).some((b) => contrast(out, b) < min);
  while (tooClose() && (mode === 'light' ? light > 0 : light < 1)) {
    light += mode === 'light' ? -0.01 : 0.01;
    out = fromLch(light, strength, hue);
  }
  return out;
}

/** Reads what a person types: `abc`, `#abc`, `aabbcc` or `#AABBCC`. Gives `#rrggbb`, or null. */
export function parseHex(text: string): `#${string}` | null {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text.trim().toLowerCase())?.[1];
  if (!digits) return null;
  return `#${digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits}`;
}
/** A stored choice. Anything that isn't one gives purple. */
export function readMain(value: unknown): Main {
  if (typeof value !== 'string') return 'purple';
  return THEMES.find((name) => name === value) ?? (value.startsWith('#') ? parseHex(value) : null) ?? 'purple';
}

/** Every colour of the app for one main colour, as CSS variables. */
export function tokens(main: Main, mode: Mode): Record<`--${string}`, string> {
  const theme = THEMES.find((name) => name === main);
  const fill = theme ? MAIN[theme][mode] : main;
  const own = theme === 'purple' ? PURPLE[mode] : { text: fill, chart: fill };
  const n = { ...NEUTRALS[mode] } as Record<string, string>;
  if (theme !== 'purple') {
    const [, strength, hue] = toLch(fill);
    const part = Math.min(1, strength / 0.15);
    for (const [name, color] of Object.entries(n)) {
      if (color === WHITE) continue;
      const [light, tint] = toLch(color);
      n[name] = fromLch(light, tint * part, hue);
    }
  }
  const surfaces = [n.page!, n.raised!, n.subtle!];
  const chart = nudge(own.chart, surfaces, SHAPE, mode);
  let strength: number = STRENGTH[mode].soft;
  let soft = mix(n.raised!, chart, strength);
  while (strength > 0 && contrast(n['ink-2']!, soft) < TEXT) soft = mix(n.raised!, chart, (strength -= 0.02));
  const { hover, press, scrim, chip } = STRENGTH[mode];
  const all: Record<string, string> = {
    ...n,
    ...FIXED[mode],
    scrim: n.scrim + scrim,
    hover: n.ink + hover,
    press: n.ink + press,
    // On buttons and links in the main colour, a tap's tint moves away from the text, so it never gets harder to read.
    'main-hover': (textOn(fill) === WHITE ? BLACK : WHITE) + hover,
    'main-press': (textOn(fill) === WHITE ? BLACK : WHITE) + press,
    'soft-hover': n.raised + HALF,
    'soft-press': n.raised + MOST,
    'link-hover': soft + HALF,
    'link-press': soft,
    tint: `${chip * 100}%`,
    'on-rest': textOn(n.rest!),
    main: fill,
    'on-main': textOn(fill),
    'main-edge': nudge(fill, surfaces, SHAPE, mode),
    'main-text': nudge(own.text, [...surfaces, soft], TEXT, mode),
    'main-soft': soft,
    chart,
    'toast-action': nudge(fill, [n.toast!], TEXT, mode === 'light' ? 'dark' : 'light'),
  };
  return Object.fromEntries(Object.entries(all).map(([name, color]) => [`--${name}`, color]));
}

const block = (selector: string, values: Record<string, string>) => `${selector}{${Object.entries(values).map(([name, value]) => `${name}:${value}`).join(';')}}`;
export const css = (main: Main): string => block(':root', tokens(main, 'light')) + block("[data-theme='dark']", tokens(main, 'dark'));

/** The light tint of its own colour that an icon stands on. */
export const chipTint = (color: string, surface: string, mode: Mode): string => mix(surface, color, STRENGTH[mode].chip);

export interface CategoryColor {
  /** Slices, bars and swatches. */
  fill: string;
  /** Text on the fill. */
  on: string;
  /** The icon on its own tint: the fill, or slightly stronger where the tint asks for it. */
  icon: string;
}
const seen = new Map<string, CategoryColor>();
/** `stored` is a name or the user's own `#rrggbb`; anything else gives grey. */
export function categoryColor(stored: string, mode: Mode): CategoryColor {
  const key = mode + stored;
  let color = seen.get(key);
  if (!color) {
    const { page, raised, subtle } = NEUTRALS[mode] as Record<'page' | 'raised' | 'subtle', string>;
    const surfaces = [page, raised, subtle];
    // A little more than needed, because surfaces change slightly with the main colour.
    const readable = (from: string) => nudge(from, (c) => surfaces.flatMap((s) => [s, chipTint(c, s, mode)]), SHAPE + 0.1, mode);
    const own = stored.startsWith('#') ? parseHex(stored) : null;
    const fill = own ? readable(own) : (Object.hasOwn(CATEGORY, stored) ? CATEGORY[stored]! : CATEGORY.grey!)[mode];
    color = { fill, on: textOn(fill), icon: readable(fill) };
    seen.set(key, color);
  }
  return color;
}
