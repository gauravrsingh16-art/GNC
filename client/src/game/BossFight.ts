import type Phaser from 'phaser';
import type { Enemy, GameScene } from './GameScene';
import { DIRS, type Dir, type Pt } from './grid';
import { COLORS, COLS, RENDER_SCALE, ROWS, TILE } from './theme';
import { music } from '../lib/music';
import { sfx } from '../lib/sound';

const FIREBALL_EVERY = 3500;
const FIREBALL_SPEED = 4; // tiles per second, well below the player's 6.6
const SLAM_EVERY = 8000;
const SLAM_WARNING = 1200;
const SLAM_RADIUS = 2.5; // tiles. Getting out takes under half a second of running
const PHASE_HINTS = { 2: 'Dodge the fireballs', 3: 'Get out of the red circle' };

const px = (n: number) => n * TILE + TILE / 2;

interface Fireball {
  x: number;
  y: number;
  dir: Dir;
  view: { setPosition(x: number, y: number): unknown; destroy(): void };
}

// Everything the Troll King does beyond chasing: health, phases and attacks.
export class BossFight {
  hp = 100;
  phase = 1;
  private fireballs: Fireball[] = [];
  private fireIn = FIREBALL_EVERY;
  private slamIn = SLAM_EVERY;
  private aura: Phaser.GameObjects.Particles.ParticleEmitter;
  private bubble: Phaser.GameObjects.Container | null = null;
  private slam: { x: number; y: number; left: number; view: Phaser.GameObjects.Container; fill: Phaser.GameObjects.Arc } | null = null;

  constructor(
    private scene: GameScene,
    readonly boss: Enemy,
  ) {
    this.buildScenery();
  }

  // Rising embers, flames around the boss and glowing eyes. Particles only, no effect on play.
  private buildScenery() {
    const { scene, boss } = this;
    scene.addToLevel(
      scene.add.particles(0, 0, 'fire', {
        x: { min: TILE, max: (COLS - 1) * TILE },
        y: { min: TILE * 2, max: (ROWS - 1) * TILE },
        speedX: { min: -6, max: 6 },
        speedY: { min: -32, max: -14 },
        lifespan: { min: 2200, max: 3800 },
        scale: { start: 0.11, end: 0.03 },
        alpha: { start: 0.75, end: 0 },
        frequency: 80,
      }),
    );
    this.aura = scene.add.particles(0, 0, 'fire', {
      x: { min: -9, max: 9 },
      y: { min: 2, max: 10 },
      speedY: { min: -48, max: -22 },
      lifespan: { min: 250, max: 520 },
      scale: { start: 0.26, end: 0.04 },
      alpha: { start: 0.7, end: 0 },
      frequency: 45,
    });
    boss.view.addAt(this.aura, 1); // above his shadow, behind his body
    boss.whites.forEach((eye) => eye.setFillStyle(COLORS.flame));
    const glow = boss.whites.map((eye) => scene.add.image(eye.x, eye.y, 'fire').setDisplaySize(17, 17).setAlpha(0.75));
    glow.forEach((g) => boss.body.addAt(g, 1));
  }

  // He stands still while winding up a slam, so he can never block the way out.
  get holding() {
    return !!this.slam;
  }

  get hasHazard() {
    return this.fireballs.length > 0 || !!this.slam;
  }

  get hazards() {
    return { slam: this.slam as Pt | null, fireballs: this.fireballs as (Pt & { dir: Dir })[] };
  }

  get speedMul() {
    return this.phase === 3 ? 1.15 : 1;
  }

  damage(amount: number) {
    this.hp = Math.max(0, this.hp - amount);
  }

  // Moves to the phase that matches the current health, with a roar and a short pause.
  checkPhase() {
    const next = this.hp > 50 ? 1 : this.hp > 25 ? 2 : 3;
    if (next <= this.phase) return;
    this.phase = next;
    this.reset();
    const { scene } = this;
    scene.frozen = true;
    sfx.roar(0);
    if (next === 3) music.play('bossFinal');
    scene.cameras.main.shake(450, 0.01);
    scene.showOverlay({ kind: 'intro', title: `PHASE ${next}`, sub: PHASE_HINTS[next] });
    scene.after(1000, () => {
      scene.showOverlay(null);
      scene.frozen = false;
      scene.grantInvulnerability(500);
    });
  }

  // Clears attacks in progress and gives a moment before the next ones.
  reset() {
    this.fireballs.forEach((f) => f.view.destroy());
    this.fireballs = [];
    this.slam?.view.destroy();
    this.slam = null;
    sfx.cancelSlamWarning();
    this.fireIn = 2000;
    this.slamIn = 1500;
  }

  fall() {
    this.reset();
    this.bubble?.setVisible(false);
    this.aura.stop();
    this.scene.tweens.add({ targets: this.boss.body, angle: 90, alpha: 0.55, duration: 500, ease: 'Bounce.easeOut' });
  }

  revive(hp: number) {
    this.hp = hp;
    this.scene.emitHud();
    this.scene.cameras.main.shake(450, 0.01);
    sfx.roar(0.3);
    this.aura.start();
    this.scene.tweens.add({ targets: this.boss.body, angle: 0, alpha: 1, duration: 600, ease: 'Back.easeOut' });
  }

  // A short speech bubble that follows him.
  say(text: string) {
    sfx.taunt(text);
    this.bubble?.destroy();
    const { add } = this.scene;
    const label = add
      .text(0, 0, text, { fontFamily: '"Inter Variable", sans-serif', fontSize: '13px', fontStyle: '600', color: '#0b0d12' })
      .setOrigin(0.5)
      .setResolution(RENDER_SCALE * 2);
    const w = label.width + 18;
    const box = add.graphics().fillStyle(COLORS.white, 1).fillRoundedRect(-w / 2, -13, w, 26, 5);
    const bubble = this.scene.addToLevel(add.container(0, 0, [box, label]));
    bubble.setSize(w, 26);
    this.bubble = bubble;
    this.animate();
    this.scene.after(2400, () => {
      bubble.destroy();
      if (this.bubble === bubble) this.bubble = null;
    });
  }

  // Keeps the bubble above him and inside the arena.
  animate() {
    if (!this.bubble) return;
    const { x, y } = this.boss.view;
    const half = this.bubble.width / 2 + 4;
    this.bubble.setPosition(Math.min(Math.max(x, half), COLS * TILE - half), y > 90 ? y - 56 : y + 44);
  }

  // Runs only while the game is live, so pauses and overlays hold every attack.
  update(dt: number) {
    if (!this.boss.asleep) this.updateAttackTimers(dt);
    if (this.updateSlam(dt)) return;
    this.updateFireballs(dt);
  }

  private updateAttackTimers(dt: number) {
    if (this.phase >= 2 && !this.slam) {
      this.fireIn -= dt;
      // Never at point blank range, there has to be time to step aside.
      if (this.fireIn <= 0 && this.distance(this.boss.pos) >= 3 && this.shoot()) this.fireIn = FIREBALL_EVERY;
    }
    if (this.phase >= 3 && !this.slam) {
      this.slamIn -= dt;
      // Waits for reversed controls to wear off so the escape is always fair.
      if (this.slamIn <= 0 && !this.scene.controlsReversed) this.startSlam();
    }
  }

  private distance(p: { x: number; y: number }) {
    const me = this.scene.player.pos;
    return Math.hypot(p.x - me.x, p.y - me.y);
  }

  // ---------- Fireballs ----------

  private shoot(): boolean {
    const from = this.boss.tile;
    const me = this.scene.player.pos;
    const dx = me.x - from.x;
    const dy = me.y - from.y;
    const horizontal: Dir = dx < 0 ? 'left' : 'right';
    const vertical: Dir = dy < 0 ? 'up' : 'down';
    const order = Math.abs(dx) > Math.abs(dy) ? [horizontal, vertical] : [vertical, horizontal];
    const dir = order.find((d) => this.scene.isFloor(from.x + DIRS[d].x, from.y + DIRS[d].y));
    if (!dir) return false;
    const view = this.scene.addToLevel(this.scene.add.image(px(from.x), px(from.y), 'fire').setDisplaySize(34, 34));
    this.fireballs.push({ x: from.x, y: from.y, dir, view });
    sfx.fireball();
    return true;
  }

  private updateFireballs(dt: number) {
    for (const f of [...this.fireballs]) {
      const d = DIRS[f.dir];
      f.x += (d.x * FIREBALL_SPEED * dt) / 1000;
      f.y += (d.y * FIREBALL_SPEED * dt) / 1000;
      f.view.setPosition(px(f.x), px(f.y));
      this.scene.flame(px(f.x), px(f.y));
      if (!this.scene.isFloor(Math.round(f.x + d.x * 0.4), Math.round(f.y + d.y * 0.4))) {
        this.scene.flame(px(f.x), px(f.y), 8);
        sfx.fireballHit();
        f.view.destroy();
        this.fireballs = this.fireballs.filter((o) => o !== f);
      } else if (this.distance(f) < 0.55 && this.scene.hurtPlayer()) {
        return;
      }
    }
  }

  // ---------- Slam ----------

  private startSlam() {
    const at = this.scene.player.tile;
    const r = SLAM_RADIUS * TILE;
    const { add } = this.scene;
    const fill = add.circle(0, 0, r, COLORS.danger, 0.28).setScale(0);
    const edge = add.circle(0, 0, r, COLORS.danger, 0.12).setStrokeStyle(2.5, COLORS.danger, 1);
    // Arrows point the way out.
    const arrows = add.graphics().fillStyle(COLORS.danger, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const point = (dist: number, side: number) => [
        Math.cos(a) * dist - Math.sin(a) * side,
        Math.sin(a) * dist + Math.cos(a) * side,
      ];
      const [x1, y1] = point(r - 10, 0);
      const [x2, y2] = point(r - 24, 8);
      const [x3, y3] = point(r - 24, -8);
      arrows.fillTriangle(x1, y1, x2, y2, x3, y3);
    }
    const view = this.scene.addToLevel(add.container(px(at.x), px(at.y), [fill, edge, arrows]), true);
    this.slam = { ...at, left: SLAM_WARNING, view, fill };
    this.slamIn = SLAM_EVERY;
    sfx.slamWarning();
  }

  // Returns true if the player was hit.
  private updateSlam(dt: number): boolean {
    const s = this.slam;
    if (!s) return false;
    s.left -= dt;
    s.fill.setScale(Math.min(1, 1 - s.left / SLAM_WARNING));
    if (s.left > 0) return false;
    this.slam = null;
    s.view.destroy();
    const ring = this.scene.addToLevel(
      this.scene.add.circle(px(s.x), px(s.y), SLAM_RADIUS * TILE).setStrokeStyle(6, COLORS.danger, 1).setScale(0.15),
    );
    this.scene.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    this.scene.cameras.main.shake(220, 0.009);
    sfx.slam();
    return this.distance(s) < SLAM_RADIUS && this.scene.hurtPlayer();
  }
}
