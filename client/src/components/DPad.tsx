import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { bus } from '../game/events';
import type { Dir } from '../game/grid';

const pads: { dir: Dir; icon: typeof ChevronUp; cell: string }[] = [
  { dir: 'up', icon: ChevronUp, cell: 'col-start-2 row-start-1' },
  { dir: 'left', icon: ChevronLeft, cell: 'col-start-1 row-start-2' },
  { dir: 'right', icon: ChevronRight, cell: 'col-start-3 row-start-2' },
  { dir: 'down', icon: ChevronDown, cell: 'col-start-2 row-start-3' },
];

// Only shown on touch screens.
export function DPad() {
  return (
    <div className="mx-auto mt-4 hidden touch-none select-none grid-cols-3 grid-rows-3 gap-1 [@media(pointer:coarse)]:grid">
      {pads.map(({ dir, icon: Icon, cell }) => (
        <button
          key={dir}
          aria-label={`Move ${dir}`}
          data-sound="none"
          className={`flex h-14 w-14 items-center justify-center rounded-md border border-line bg-panel active:border-amber active:text-amber ${cell}`}
          onPointerDown={(e) => {
            e.preventDefault();
            bus.emit('cmd:dir', dir);
          }}
        >
          <Icon size={28} />
        </button>
      ))}
    </div>
  );
}
