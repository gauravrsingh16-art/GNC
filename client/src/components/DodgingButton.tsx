import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fireUiTroll } from '../game/trolls/registry';

const DODGES = 2;
const REACH = 36; // px around the button that counts as approaching it

// Jumps away from the pointer twice, then behaves. Keyboard users can always press it.
export function DodgingButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const dodges = useRef(0);
  const readyAt = useRef(0);
  const offset = useRef({ x: 0, y: 0 });
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const dodge = (cx: number, cy: number) => {
    const r = ref.current.getBoundingClientRect();
    const home = { x: r.left - offset.current.x, y: r.top - offset.current.y };
    const spots = [
      { x: 0, y: 0 }, { x: 210, y: 0 }, { x: -210, y: 0 }, { x: 0, y: 96 }, { x: 0, y: -96 }, { x: 210, y: 96 }, { x: 120, y: -96 },
    ].filter((s) => {
      const x = home.x + s.x;
      const y = home.y + s.y;
      const onScreen = x >= 8 && y >= 64 && x + r.width <= window.innerWidth - 8 && y + r.height <= window.innerHeight - 8;
      const clear = cx < x - REACH || cx > x + r.width + REACH || cy < y - REACH || cy > y + r.height + REACH;
      return onScreen && clear;
    });
    dodges.current++;
    readyAt.current = Date.now() + 350;
    if (!spots.length) return;
    offset.current = spots[Math.floor(Math.random() * spots.length)];
    setPos(offset.current);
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
        // Touch has no hover, so the tap itself is the approach.
        if (e.pointerType !== 'mouse' && dodges.current < DODGES) {
          e.preventDefault();
          ref.current.dataset.skip = '1';
          dodge(e.clientX, e.clientY);
        }
      }}
      onClick={() => {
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
