import type { Sen } from '../../domain/money';
import type { CategoryShare } from '../../domain/stats';

export interface Slice {
  /** More than one: the small categories that share one slice. */
  categoryIds: string[];
  amount: Sen;
  share: number;
}

const MAX_SLICES = 7;

/** The largest categories get their own slice and the rest share one; more colours than that can't be told apart. */
export function slicesFor(shares: CategoryShare[]): Slice[] {
  const own = shares.length > MAX_SLICES ? shares.slice(0, MAX_SLICES - 1) : shares;
  const rest = shares.slice(own.length);
  const slices: Slice[] = own.map((s) => ({ categoryIds: [s.categoryId], amount: s.amount, share: s.share }));
  if (rest.length) slices.push({ categoryIds: rest.map((s) => s.categoryId), amount: rest.reduce((t, s) => t + s.amount, 0), share: rest.reduce((t, s) => t + s.share, 0) });
  return slices;
}

const [CENTER, INNER, OUTER] = [108, 70, 104];
const point = (r: number, turn: number) => `${(CENTER + r * Math.sin(turn * 2 * Math.PI)).toFixed(2)} ${(CENTER - r * Math.cos(turn * 2 * Math.PI)).toFixed(2)}`;

/** Ring pieces, clockwise from the top, with the middle of each for its label. */
export function donutPaths(slices: Slice[]): { slice: Slice; d: string; middle: [x: string, y: string] }[] {
  let start = 0;
  return slices.map((slice) => {
    // A full circle can't be drawn as one arc, so a single category stops just short of it.
    const end = start + Math.min(slice.share, 0.9999);
    const big = end - start > 0.5 ? 1 : 0;
    const d = `M${point(OUTER, start)}A${OUTER} ${OUTER} 0 ${big} 1 ${point(OUTER, end)}L${point(INNER, end)}A${INNER} ${INNER} 0 ${big} 0 ${point(INNER, start)}Z`;
    const middle = point((INNER + OUTER) / 2, (start + end) / 2).split(' ') as [string, string];
    start += slice.share;
    return { slice, d, middle };
  });
}
