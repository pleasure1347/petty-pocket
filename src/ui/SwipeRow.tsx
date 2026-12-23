import { useEffect, useRef, type ReactNode } from 'react';
import { Trash } from 'lucide-react';

const REVEAL = 76;
interface Drag { id: number; x: number; y: number; from: number; at: number; now: number; moving: boolean }

/**
 * Swipe left a little to show Delete, or all the way to delete at once. Up and down still scroll:
 * the browser keeps vertical moves (`pan-y`) and only sideways ones arrive here. Without a touch
 * screen, dragging with the mouse works the same, and the edit form has its own Delete button.
 */
export function SwipeRow({ open, onOpen, onDelete, label, children }: { open: boolean; onOpen: (open: boolean) => void; onDelete: () => void; label: string; children: ReactNode }) {
  const front = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const swallowClick = useRef(false);

  const place = (x: number, animate: boolean) => {
    const el = front.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 160ms ease-out' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
  };
  useEffect(() => place(open ? -REVEAL : 0, true), [open]);

  const start = (e: React.PointerEvent) => {
    swallowClick.current = false;
    if (e.button !== 0 || !e.isPrimary) return;
    const from = open ? -REVEAL : 0;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from, at: e.timeStamp, now: from, moving: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moving) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) drag.current = null;
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
      d.moving = true;
      front.current?.setPointerCapture?.(e.pointerId);
    }
    d.now = Math.min(0, d.from + dx);
    place(d.now, false);
  };
  const end = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moving) return;
    // The browser may send a click after the drag; it must not open the entry.
    swallowClick.current = true;
    const width = front.current?.offsetWidth || 390;
    const speed = (e.clientX - d.x) / Math.max(1, e.timeStamp - d.at);
    if (d.now < -width * 0.5 || (speed < -0.7 && d.now < -width * 0.3)) {
      place(-width, true);
      onDelete();
      // Still here after that means it couldn't be deleted.
      setTimeout(() => place(0, true), 1500);
      return;
    }
    const next = d.now < -REVEAL / 2;
    place(next ? -REVEAL : 0, true);
    if (next !== open) onOpen(next);
  };
  const cancel = () => {
    if (drag.current?.moving) place(open ? -REVEAL : 0, true);
    drag.current = null;
  };

  return (
    <div className="relative overflow-hidden bg-over">
      <button type="button" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={onDelete} style={{ width: REVEAL }} className="absolute inset-y-0 right-0 flex flex-col rounded-none items-center justify-center gap-0.5 text-xs font-semibold text-on-over">
        <Trash aria-hidden className="size-5" />
        {label}
      </button>
      <div
        ref={front}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={cancel}
        onClickCapture={(e) => {
          if (!swallowClick.current && !open) return;
          e.preventDefault();
          e.stopPropagation();
          // A tap on an open row just closes it.
          if (!swallowClick.current) onOpen(false);
          swallowClick.current = false;
        }}
        onDragStart={(e) => e.preventDefault()}
        className="relative touch-pan-y bg-page"
      >
        {children}
      </div>
    </div>
  );
}
