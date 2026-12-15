import { useEffect, useState } from 'react';
import { MAX_LEVEL } from '../../../shared/types';
import { fireUiTroll } from '../game/trolls/registry';

// Races to 99 percent, stalls for 1.5 seconds, then admits there was nothing to load.
export function FakeLoading({ level, onDone }: { level: number; onDone: () => void }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let value = 0;
    let stall: ReturnType<typeof setTimeout>;
    let finish: ReturnType<typeof setTimeout>;
    const tick = setInterval(() => {
      value = Math.min(99, value + 4 + Math.random() * 10);
      setPct(Math.floor(value));
      if (value < 99) return;
      clearInterval(tick);
      stall = setTimeout(() => {
        setPct(100);
        fireUiTroll('fake-loading');
        finish = setTimeout(onDone, 250);
      }, 1500);
    }, 60);
    return () => {
      clearInterval(tick);
      clearTimeout(stall);
      clearTimeout(finish);
    };
  }, []);
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-ink">
      <p className="font-mono text-sm">{pct === 99 ? 'Almost there...' : level > MAX_LEVEL ? 'Loading final challenge' : `Loading level ${level}`}</p>
      <div className="h-2 w-64 overflow-hidden rounded-sm border border-line bg-panel">
        <div className="h-full bg-amber" style={{ width: `${pct}%` }} />
      </div>
      <p className="font-mono text-sm tabular-nums text-mute">{pct}%</p>
    </div>
  );
}
