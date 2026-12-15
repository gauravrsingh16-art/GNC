import { Heart, Pause } from 'lucide-react';
import type { Hud } from '../game/events';
import { fmtTime } from '../lib/api';
import { MAX_LIVES } from '../../../shared/types';

const Cell = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <div className="text-xs text-mute">{label}</div>
    <div className="flex h-6 items-center font-mono text-base font-semibold tabular-nums sm:text-lg">{children}</div>
  </div>
);

export function HudBar({ hud, canPause, onPause }: { hud: Hud; canPause: boolean; onPause: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2" data-testid="hud">
      <Cell label="Score">
        <span className="text-amber">{hud.score}</span>
      </Cell>
      <Cell label="Lives">
        <span className="flex gap-1" aria-label={`${hud.lives} lives`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <Heart key={i} size={18} className={i < hud.lives ? 'fill-coral text-coral' : 'text-line'} />
          ))}
        </span>
      </Cell>
      <Cell label="Level">{hud.bossHp === null ? hud.level : 'Boss'}</Cell>
      <Cell label={hud.bossHp === null ? 'Items' : 'Cores'}>
        {hud.collected}/{hud.total}
      </Cell>
      <Cell label="Time">{fmtTime(hud.timeSec)}</Cell>
      <button className="btn w-10 px-0" onClick={onPause} disabled={!canPause} aria-label="Pause">
        <Pause size={16} />
      </button>
    </div>
  );
}
