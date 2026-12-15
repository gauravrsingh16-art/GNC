import { useState } from 'react';
import { ArrowLeftRight, BookOpen, BrickWall, CircleHelp, Coins, EyeOff, Gauge, Gem, LoaderCircle, MousePointer2, Skull, SlidersHorizontal, Trophy, Wallpaper, Zap, Moon, type LucideIcon } from 'lucide-react';
import { TROLLS } from '../game/trolls/registry';
import { api, useLoad } from '../lib/api';
import '../components/branding/branding.css';

const entries: Record<string, { icon: LucideIcon; description: string }> = {
  'fake-gem': { icon: Gem, description: 'All that glitters is probably a trap.' },
  'fake-speed': { icon: Zap, description: 'A speed boost. Terms and enemies apply.' },
  'runaway-coin': { icon: Coins, description: 'Even your money is running away from you.' },
  'fake-win': { icon: Trophy, description: 'Congratulations on your premature congratulations.' },
  'fake-wall': { icon: Wallpaper, description: 'A wall with an excellent acting career.' },
  'invisible-wall': { icon: BrickWall, description: 'Nothing to see. Plenty to walk into.' },
  'sleeping-enemy': { icon: Moon, description: 'Five more minutes. Then it is your problem.' },
  'screen-flip': { icon: ArrowLeftRight, description: 'Your other left has entered the chat.' },
  'lying-hud': { icon: Gauge, description: 'The numbers are confident. That makes one of you.' },
  'fake-game-over': { icon: Skull, description: 'Reports of your defeat were greatly exaggerated.' },
  'moving-play-button': { icon: MousePointer2, description: 'The chase starts before the game does.' },
  'pause-swap': { icon: ArrowLeftRight, description: 'Muscle memory has filed a formal complaint.' },
  'fake-loading': { icon: LoaderCircle, description: 'Loading your patience. Still at one percent.' },
  'troll-toggle': { icon: SlidersHorizontal, description: 'An off switch with a very loose definition of off.' },
};

export default function Trollpedia() {
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const stats = useLoad(api.globalStats, []);
  const common = stats.data?.mostCommonTroll;
  const toggle = (id: string) => setRevealed((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="page flex flex-col gap-8">
      <header className="border-b border-line pb-8 pt-4">
        <p className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber"><BookOpen size={16} aria-hidden="true" /> Trollpedia</p>
        <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Know your enemy. It will not help.</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-sm leading-6 text-mute">A field guide to bad surprises. Turn over a card. Consider yourself warned.</p>
          <p className="font-mono text-xs tabular-nums text-mute" aria-live="polite"><span className="text-amber">{String(revealed.size).padStart(2, '0')}</span> / {String(TROLLS.length).padStart(2, '0')} REVEALED</p>
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TROLLS.map((troll, index) => {
          const open = revealed.has(troll.id);
          const entry = entries[troll.id];
          const Icon = entry?.icon ?? EyeOff;
          const count = common?.trollId === troll.id && Number.isFinite(common.count) && common.count >= 0 ? common.count : undefined;
          return (
            <button key={troll.id} type="button" data-sound="flip" onClick={() => toggle(troll.id)} aria-expanded={open} aria-label={open ? `${troll.name}. Hide details` : `Reveal mystery troll ${index + 1}`} className="troll-card h-60 w-full rounded-md border border-line bg-panel text-left transition-colors hover:border-slate-500">
              <span className="troll-card-inner">
                <span className="troll-card-face p-5" aria-hidden={open}>
                  <span className="flex items-center justify-between font-mono text-[10px] tracking-widest text-mute"><span>FILE {String(index + 1).padStart(2, '0')}</span><CircleHelp size={16} /></span>
                  <span className="m-auto font-mono text-4xl font-semibold tracking-widest text-slate-400">???</span>
                  <span className="flex items-center justify-between text-xs text-mute"><span>Unidentified trouble</span><span className="text-amber">Click to reveal</span></span>
                </span>
                <span className="troll-card-face troll-card-back p-5" aria-hidden={!open}>
                  <span className="flex items-center justify-between"><Icon size={24} className="text-amber" aria-hidden="true" /><span className="font-mono text-[10px] tracking-widest text-mute">FILE {String(index + 1).padStart(2, '0')}</span></span>
                  <span className="mt-4 text-lg font-semibold text-slate-100">{troll.name}</span>
                  <span className="mt-2 text-sm leading-6 text-slate-300">{entry?.description ?? troll.description}</span>
                  <span className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs text-mute"><span>Times it got someone</span>{count !== undefined && <span className="font-mono tabular-nums text-amber">{count.toLocaleString()}</span>}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-5 text-mute">The registry is complete. Your preparation will not be.</p>
    </div>
  );
}
