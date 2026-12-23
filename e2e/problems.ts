import type { Page } from 'playwright-core';

/** Looks for things a person would trip over: text that's cut off, things off screen, small or covered buttons, faint text. */
export function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found = new Set<string>();
    const width = document.documentElement.clientWidth;
    const say = (what: string, e: Element) => found.add(`${what}: ${(e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 48)}`);

    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    const known = new Map<string, number[]>();
    const rgba = (color: string): number[] => { if (!known.has(color)) known.set(color, read(color)); return known.get(color)!; };
    const read = (color: string): number[] => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data; return [r!, g!, b!, a! / 255]; };
    const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!)).concat(1);
    const light = (c: number[]) => [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => { const v = c[i]! / 255; return sum + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
    // The tint of a button that was just tapped, or is pointed at, lies on top of its background.
    const tint = (e: Element): number[] => { const image = getComputedStyle(e).backgroundImage; return e.matches('a, button') && image.startsWith('linear-gradient(') ? rgba(image.slice(16, image.indexOf(')') + 1)) : [0, 0, 0, 0]; };
    const background = (e: Element | null): number[] => { if (!e) return rgba(getComputedStyle(document.body).backgroundColor); const c = rgba(getComputedStyle(e).backgroundColor); return over(tint(e), c[3]! > 0.99 ? c : over(c, background(e.parentElement))); };

    // With a sheet open, only the sheet counts: the page behind it is switched off.
    const roots = [...document.querySelectorAll('[role=dialog]')].slice(-1);
    if (!roots.length) roots.push(document.getElementById('root')!);
    roots.push(...document.querySelectorAll('[role=status]'));
    for (const root of roots) for (const e of root.querySelectorAll('*')) {
      if (e instanceof SVGElement || e.closest('[aria-hidden=true], [hidden]')) continue;
      const style = getComputedStyle(e);
      const box = e.getBoundingClientRect();
      if (!box.width || !box.height || style.visibility === 'hidden') continue;

      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) {
        if (box.right > width + 1 || box.left < -1) say('off screen', e);
        if (style.display !== 'inline' && e.scrollWidth > e.clientWidth + 1) say(style.textOverflow === 'ellipsis' ? 'shortened' : 'wider than its box', e);
        if (style.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 2) say('too many lines', e);
        for (let up = e.parentElement; up && up !== document.body; up = up.parentElement) {
          const s = getComputedStyle(up);
          if (/auto|scroll/.test(s.overflowY + s.overflowX)) break;
          const b = up.getBoundingClientRect();
          if (/hidden|clip/.test(s.overflowX) && (box.right > b.right + 2 || box.left < b.left - 2 || box.bottom > b.bottom + 2 || box.top < b.top - 2)) say('cut off', e);
        }
        let opacity = 1;
        for (let up: Element | null = e; up; up = up.parentElement) opacity *= +getComputedStyle(up).opacity;
        if (!e.closest(':disabled')) {
          const under = background(e);
          const ink = rgba(style.color);
          const [a, b] = [light(over([...ink.slice(0, 3), ink[3]! * opacity], under)), light(under)].sort((x, y) => y - x) as [number, number];
          const size = parseFloat(style.fontSize);
          const ratio = (a + 0.05) / (b + 0.05);
          if (ratio < (size >= 24 || (size >= 18.66 && +style.fontWeight >= 700) ? 3 : 4.5)) say(`contrast ${ratio.toFixed(2)}`, e);
        }
      }
      if (e.matches('a, button, input, select') && !e.closest('label') && style.opacity !== '0') {
        if (box.height < 43.5 || box.width < 43.5) say(`only ${Math.round(box.width)}×${Math.round(box.height)}`, e);
        const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
        const at = document.elementFromPoint(x, y);
        const scroller = e.closest('main, [role=dialog] .overflow-y-auto')?.getBoundingClientRect();
        const visible = y > (scroller?.top ?? 0) + 4 && y < (scroller?.bottom ?? innerHeight) - 4 && x > 0 && x < width;
        if (visible && at && !e.contains(at) && !at.contains(e) && !at.closest('[role=status], header')) say('covered', e);
      }
    }
    if (document.documentElement.scrollWidth > width) found.add('the page scrolls sideways');
    return [...found];
  });
}
