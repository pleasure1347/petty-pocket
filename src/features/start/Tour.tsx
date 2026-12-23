import { useState } from 'react';
import { Check, Repeat, Trash } from 'lucide-react';
import { useCategoryColor } from '../../app/prefs';
import { useT } from '../../i18n';
import { Chip, CategoryChip, iconFor } from '../../ui/icons';
import { Button, Sheet } from '../../ui/Sheet';

const frame = 'mx-auto w-full max-w-[17.5rem] rounded-[14px] border border-line bg-page p-3.5 text-left';

/** Small still pictures of the real screens. */
function Picture({ card }: { card: number }) {
  const t = useT();
  const colorOf = useCategoryColor();
  if (card === 0) {
    return (
      <div className={frame}>
        <p className="text-xs font-medium">{t.home.left}</p>
        <p className="mt-0.5 text-[2.25rem] font-semibold leading-none tracking-[-0.035em]"><span className="mr-1 text-[0.4em] font-medium tracking-normal text-ink-2">RM</span>358</p>
        <p className="mt-2.5 flex h-2 gap-0.5 overflow-hidden rounded-full"><span className="w-[78%] bg-chart" /><span className="hatch w-[6%]" /><span className="pale flex-1 rounded-r-full" /></p>
        <p className="mt-2.5 border-t border-line pt-2 text-xs text-ink-2">{t.home.canSpend} <span className="font-semibold text-ink">RM 34</span> {t.home.aDay}</p>
      </div>
    );
  }
  if (card === 1) {
    return (
      <div className={frame}>
        <p className="text-[1.75rem] font-semibold leading-none"><span className="mr-1 text-[0.45em] font-medium text-ink-2">RM</span>6.00</p>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[['utensils', 'orange'], ['coffee', 'brown'], ['tram', 'blue']].map(([icon, color], i) => {
            const Icon = iconFor(icon!);
            return <span key={icon} className={`grid h-11 place-items-center rounded-[10px] ${i === 1 ? 'bg-main-soft shadow-[inset_0_0_0_2px_var(--chart)]' : 'bg-subtle'}`}><Icon className="size-5" style={{ color: colorOf(color).icon }} /></span>;
          })}
          <span className="grid h-11 place-items-center rounded-[10px] bg-main text-on-main"><Check className="size-5" strokeWidth={2.5} /></span>
        </div>
      </div>
    );
  }
  if (card === 2) {
    return (
      <div className={`${frame} overflow-hidden px-0`}>
        <div className="flex items-center gap-2.5 px-3.5 pb-2.5"><CategoryChip category={{ icon: 'utensils', color: 'orange' }} size={2} /><span className="flex-1 font-medium">{t.categories.food}</span><span className="font-semibold">−RM 9.50</span></div>
        <div className="flex h-12 items-stretch bg-over"><div className="-ml-8 flex flex-1 items-center gap-2.5 bg-page pr-3.5"><span className="w-8" /><CategoryChip category={{ icon: 'tram', color: 'blue' }} size={2} /><span className="flex-1 font-medium">{t.categories.transport}</span><span className="font-semibold">−RM 14.00</span></div><span className="grid w-14 place-items-center text-on-over"><Trash className="size-5" /></span></div>
      </div>
    );
  }
  return (
    <div className={`${frame} flex items-center gap-2.5`}>
      <Chip icon={Repeat} color="var(--amber)" size={2.125} />
      <span className="flex-1"><span className="block font-semibold">Spotify</span><span className="block text-xs font-medium text-amber">{t.home.dueToday}</span></span>
      <span className="rounded-[10px] bg-main-soft px-3 py-2.5 text-sm font-semibold text-main-text">{t.home.confirm}</span>
    </div>
  );
}

/** Four cards on what the app does. Shown once after the first steps, and again from Settings. */
export function TourSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [card, setCard] = useState(0);
  const { cards } = t.tour;
  const last = card === cards.length - 1;
  const [title, text] = cards[card]!;
  return (
    <Sheet label={title!} onClose={onClose}>
      <div className="overflow-y-auto px-5 pb-safe pt-6">
        <div aria-hidden className="flex h-44 items-center rounded-2xl bg-subtle px-4"><Picture card={card} /></div>
        <div aria-live="polite" className="min-h-[8.5rem]">
          <h2 className="mt-5 text-2xl font-semibold tracking-[-0.01em]">{title}</h2>
          <p className="mt-2 text-ink-2">{text}</p>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span role="img" aria-label={t.tour.label(card + 1, cards.length)} className="flex gap-1.5">
            {cards.map((_, i) => <span key={i} className={`h-1.5 rounded-full ${i === card ? 'w-5 bg-chart' : 'w-1.5 bg-line-strong'}`} />)}
          </span>
          <span className="flex gap-2">
            <Button kind="plain" onClick={card ? () => setCard(card - 1) : onClose}>{card ? t.back : t.tour.skip}</Button>
            <Button kind="primary" className="min-w-24" onClick={last ? onClose : () => setCard(card + 1)}>{last ? t.tour.start : t.next}</Button>
          </span>
        </div>
      </div>
    </Sheet>
  );
}
