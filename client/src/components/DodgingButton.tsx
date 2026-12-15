import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fireUiTroll } from '../game/trolls/registry';

const DODGES = 2;
const REACH = 36; // px around the button that counts as approaching it

// Jumps away from the pointer twice, then behaves. Keyboard users can always press it.
export function DodgingButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const dodges = useRef(0);
  const readyAt = useRef(0);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const dodge = (cx: number, cy: number) => {
    const r = ref.current.getBoundingClientRect();
    // Where the button sits before any dodge. Read from the row, because the button itself may be mid-slide.
    const row = ref.current.parentElement.getBoundingClientRect();
    const home = { x: row.left, y: row.top };
    const spots = [
      // None of these cover the username field above the button.
      { x: 0, y: 0 }, { x: 180, y: 0 }, { x: 230, y: 0 }, { x: 0, y: 96 }, { x: 180, y: 96 }, { x: 230, y: 96 },
    ].map((s) => ({ ...s, left: home.x + s.x, top: home.y + s.y }))
      .filter((s) => s.left >= 8 && s.top >= 64 && s.left + r.width <= window.innerWidth - 8 && s.top + r.height <= window.innerHeight - 8);
    const awayFromCursor = (gap: number) => (s: { left: number; top: number }) =>
      cx < s.left - gap || cx > s.left + r.width + gap || cy < s.top - gap || cy > s.top + r.height + gap;
    // Do not come to rest on top of the neighbouring buttons.
    const others = [...document.querySelectorAll('[data-keep-clear]')].map((el) => el.getBoundingClientRect());
    const free = spots.filter((s) =>
      others.every((o) => s.left >= o.right || s.left + r.width <= o.left || s.top >= o.bottom || s.top + r.height <= o.top),
    );
    // Best: well clear of the cursor. Next best: merely not under it. Last resort: any spot clear of the cursor.
    const choices = [free.filter(awayFromCursor(REACH)), free.filter(awayFromCursor(4)), spots.filter(awayFromCursor(REACH))].find((c) => c.length);
    if (!choices) return; // nowhere to go, try again on the next move
    dodges.current++;
    readyAt.current = Date.now() + 350;
    const { x, y } = choices[Math.floor(Math.random() * choices.length)];
    setPos({ x, y });
    fireUiTroll('moving-play-button');
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || dodges.current >= DODGES || Date.now() < readyAt.current) return;
      const r = ref.current.getBoundingClientRect();
      const near =
        e.clientX > r.left - REACH && e.clientX < r.right + REACH && e.clientY > r.top - REACH && e.clientY < r.bottom + REACH;
      if (near) dodge(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="btn-primary relative z-10 h-12 w-44 text-base"
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)`, transition: 'transform 160ms ease-out' }}
      onPointerDown={(e) => {
        // Touch has no hover, and a fast mouse can press before the second dodge. Both count as an approach.
        delete ref.current.dataset.skip;
        if (dodges.current < DODGES) {
          const before = dodges.current;
          dodge(e.clientX, e.clientY);
          if (dodges.current > before) ref.current.dataset.skip = '1';
        }
      }}
      onClick={() => {
        // This click belongs to the press that made the button jump.
        if (ref.current.dataset.skip) {
          delete ref.current.dataset.skip;
          return;
        }
        onClick();
      }}
    >
      {children}
    </button>
  );
}
