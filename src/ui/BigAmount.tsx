import { amount, type Sen } from '../domain/money';

/** Rough width of the number in units of its own font size, so long amounts shrink instead of running off the screen. */
const widthOf = (whole: string): number => [...whole].reduce((w, c) => w + (c === ',' ? 0.28 : 0.6), 0) + 0.36 * 1.45 + 0.1 + 0.42 * 1.5;

/** An amount on one line that gets smaller instead of running out of its box. `size` is in rem. */
export function FitAmount({ children: text, size, className = '' }: { children: string; size: number; className?: string }) {
  const units = [...text].reduce((w, c) => w + (/[.,\u00a0]/.test(c) ? 0.28 : /[A-Z]/.test(c) ? 0.75 : 0.61), 0);
  return (
    <span className="@container block w-full">
      <span className={`num block whitespace-nowrap ${className}`} style={{ fontSize: `min(${size}rem, ${(100 / units).toFixed(2)}cqi)` }}>{text}</span>
    </span>
  );
}

/** RM 358.00 with a quiet currency and quiet sen. `size` is in rem. */
export function BigAmount({ sen, size, tone = 'ink' }: { sen: Sen; size: number; tone?: 'ink' | 'over' }) {
  const [whole = '0', cents] = amount(sen).split('.');
  const soft = tone === 'over' ? 'text-over' : 'text-ink-2';
  return (
    <span className="@container block w-full">
      <span className={`inline-flex items-baseline whitespace-nowrap leading-none ${tone === 'over' ? 'text-over' : ''}`} style={{ fontSize: `min(${size}rem, ${(98 / widthOf(whole)).toFixed(2)}cqi)` }}>
        <span className={soft}><span className="text-[0.36em] font-medium">{sen < 0 ? '−' : ''}RM&nbsp;</span></span>
        <span className="font-semibold tracking-[-0.035em]">{whole}</span>
        <span className={soft}><span className="text-[0.42em] font-medium">.{cents}</span></span>
      </span>
    </span>
  );
}
