import { Crown } from 'lucide-react';

export function BossBar({ hp }: { hp: number }) {
  return (
    <div className="mb-2 rounded-md border border-coral bg-panel px-3 py-2" data-testid="boss-bar">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span className="text-coral">FINAL CHALLENGE ACTIVE</span>
        <span className="flex items-center gap-2 font-mono">
          <Crown size={16} className="text-amber" /> THE TROLL KING <span className="w-10 text-right tabular-nums">{hp}%</span>
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-sm bg-ink" role="progressbar" aria-label="Boss health" aria-valuenow={hp}>
        <div className="h-full bg-coral transition-[width] duration-300" style={{ width: `${hp}%` }} />
      </div>
    </div>
  );
}
