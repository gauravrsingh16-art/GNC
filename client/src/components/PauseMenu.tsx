import { useRef, useState } from 'react';
import { LogOut, Play } from 'lucide-react';
import { fireUiTroll } from '../game/trolls/registry';

// Resume and Quit swap once on hover. Quit asks again, so a swap can never end a run by accident.
export function PauseMenu({ onResume, onQuit }: { onResume: () => void; onQuit: () => void }) {
  const [swapped, setSwapped] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const done = useRef(false);
  const swappedAt = useRef(0);

  const onHover = (e: React.PointerEvent) => {
    if (done.current || e.pointerType !== 'mouse') return;
    done.current = true;
    swappedAt.current = Date.now();
    setSwapped(true);
    fireUiTroll('pause-swap');
  };
  // A click already on its way when the buttons swap would hit the wrong one, so it is ignored.
  const press = (action: () => void) => () => {
    if (Date.now() - swappedAt.current > 400) action();
  };
  const resume = (
    <button key="resume" className="btn-primary w-full" onPointerEnter={onHover} onClick={press(onResume)}>
      <Play size={16} /> Resume
    </button>
  );
  const quit = (
    <button key="quit" className="btn w-full" onPointerEnter={onHover} onClick={press(() => (confirm ? onQuit() : setConfirm(true)))}>
      <LogOut size={16} /> {confirm ? 'Quit and lose this run?' : 'Quit'}
    </button>
  );
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/80">
      <div className="card w-64 p-6" role="dialog" aria-label="Paused">
        <h2 className="mb-4 text-center text-xl font-semibold">Paused</h2>
        <div className="flex flex-col gap-2">{swapped ? [quit, resume] : [resume, quit]}</div>
        <p className="mt-4 text-center text-xs text-mute">Esc or P also resumes</p>
      </div>
    </div>
  );
}
