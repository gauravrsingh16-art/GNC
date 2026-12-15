import type { GameScene } from '../GameScene';
import { TROLLS } from './registry';
import { recordTroll } from './trollLog';
import type { Troll, TrollContext, TrollTrigger } from './types';

const FIRST_TIMER_MS = 7000;
const TIMER_EVERY_MS = 5000;

export class TrollManager {
  private clock = 0;
  private nextTimer = 0;
  private active: { troll: Troll; endsAt: number } | null = null;
  private lastFired = new Map<string, number>();
  private usedThisLevel = new Set<string>();
  private ctx: TrollContext;

  constructor(scene: GameScene) {
    this.ctx = {
      scene,
      reveal: (id) => recordTroll(TROLLS.find((t) => t.id === id)),
      finish: (id) => {
        if (this.active?.troll.id === id) this.clearActive();
      },
    };
  }

  get activeId() {
    return this.active?.troll.id ?? null;
  }

  startLevel() {
    this.clearActive();
    this.usedThisLevel.clear();
    this.nextTimer = this.clock + FIRST_TIMER_MS;
    TROLLS.forEach((t) => t.setup?.(this.ctx));
    // Level-start trolls all get their chance; every other trigger fires at most one.
    TROLLS.filter((t) => t.trigger === 'onLevelStart').forEach((t) => this.tryFire(t));
  }

  // Runs only while the game itself is running, so pausing also pauses trolls.
  update(dtMs: number) {
    this.clock += dtMs;
    if (this.active && this.clock >= this.active.endsAt) this.clearActive();
    if (this.clock >= this.nextTimer) {
      this.nextTimer = this.clock + TIMER_EVERY_MS;
      this.trigger('onTimer');
    }
  }

  // Returns true if a troll fired.
  trigger(trigger: TrollTrigger, payload?: any): boolean {
    const candidates = TROLLS.filter((t) => t.trigger === trigger).sort(() => Math.random() - 0.5);
    return candidates.some((t) => this.tryFire(t, payload));
  }

  clearActive() {
    const current = this.active;
    this.active = null;
    current?.troll.revert?.(this.ctx);
  }

  private tryFire(troll: Troll, payload?: any): boolean {
    if (troll.oncePerLevel && this.usedThisLevel.has(troll.id)) return false;
    if (this.clock < (this.lastFired.get(troll.id) ?? -Infinity) + troll.cooldownMs) return false;
    if (troll.durationMs && this.active && !troll.priority) return false;
    if (troll.canApply && !troll.canApply(this.ctx, payload)) return false;
    if (Math.random() > troll.chance) return false;

    if (troll.priority) this.clearActive();
    this.lastFired.set(troll.id, this.clock);
    this.usedThisLevel.add(troll.id);
    if (troll.durationMs) this.active = { troll, endsAt: this.clock + troll.durationMs };
    if (!troll.armsOnly) recordTroll(troll);
    troll.apply(this.ctx, payload);
    return true;
  }
}
