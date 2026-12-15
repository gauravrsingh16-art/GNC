import type { Dir } from './grid';

export interface Hud {
  score: number;
  lives: number;
  level: number;
  collected: number;
  total: number;
  timeSec: number;
  bossHp: number | null; // percent, null outside the boss arena
}

export interface GameResult {
  won: boolean;
  score: number;
  levelReached: number;
  itemsCollected: number;
  livesLeft: number;
  durationSec: number;
  bossReached: boolean;
  bossDefeated: boolean;
  bossTimeSec: number | null;
}

export interface RunEnd {
  result: GameResult;
  boss: boolean; // the run ended in the boss arena
  practice: boolean; // AI demo or boss practice, never saved
}

export interface Overlay {
  kind: 'intro' | 'win' | 'lose';
  title: string;
  sub: string;
}

export interface TrollFired {
  id: string;
  name: string;
  line: string;
}

// Every message that crosses the Phaser/React boundary.
export interface GameEvents {
  // game -> React
  'scene:ready': void;
  hud: Hud;
  overlay: Overlay | null;
  paused: boolean;
  'level:complete': { level: number; score: number };
  'game:end': RunEnd;
  'troll:fired': TrollFired;
  'autoplay:stopped': void;
  // React -> game
  'cmd:startLevel': number;
  'cmd:resume': void;
  'cmd:pause': void;
  'cmd:dir': Dir;
}

type Handler<T> = (payload: T) => void;

export class TypedEmitter<E> {
  private handlers = new Map<keyof E, Set<Handler<any>>>();

  // Returns an unsubscribe function.
  on<K extends keyof E>(event: K, fn: Handler<E[K]>): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
    return () => {
      this.handlers.get(event)?.delete(fn);
    };
  }

  emit<K extends keyof E>(event: K, ...args: E[K] extends void ? [] : [E[K]]) {
    [...(this.handlers.get(event) ?? [])].forEach((fn) => fn(args[0]));
  }
}

export const bus = new TypedEmitter<GameEvents>();
