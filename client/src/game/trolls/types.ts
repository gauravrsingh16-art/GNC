import type { GameScene } from '../GameScene';

export type TrollTrigger = 'onPickup' | 'onTimer' | 'onNearWin' | 'onDeath' | 'onUI' | 'onLevelStart';

export interface TrollContext {
  scene: GameScene;
  // Marks an armed (armsOnly) troll as having hit the player: counts it and shows the toast.
  reveal(id: string): void;
  // Ends a running troll that has no fixed duration.
  finish(id: string): void;
}

export interface Troll {
  id: string;
  name: string;
  description: string;
  trigger: TrollTrigger;
  chance: number; // 0..1, rolled each time the trigger happens
  cooldownMs: number;
  lines: string[]; // toast text, one picked at random

  // How long the effect holds the single active gameplay slot. Omit for instant trolls,
  // use Infinity for trolls that end themselves through ctx.finish(id).
  durationMs?: number;
  oncePerLevel?: boolean;
  // Placement trolls: apply() only arms the trap. It counts when ctx.reveal(id) is called.
  armsOnly?: boolean;
  // Cancels whatever troll is active instead of waiting for it.
  priority?: boolean;

  setup?(ctx: TrollContext): void; // runs at every level start
  canApply?(ctx: TrollContext, payload?: any): boolean;
  apply(ctx: TrollContext, payload?: any): void;
  revert?(ctx: TrollContext): void;
}
