import Phaser from 'phaser';
import { MAX_LIVES, type LevelDTO } from '../../../shared/types';
import { PLAYER_SPEED } from '../../../shared/levels';
import { sfx } from '../lib/sound';
import { bus, type Hud, type Overlay } from './events';
import { bfs, DIR_LIST, DIRS, key, Mover, OPPOSITE, parseLayout, type Dir, type Pt } from './grid';
import { COLORS, COLS, RENDER_SCALE, ROWS, TILE } from './theme';
import { TrollManager } from './trolls/TrollManager';

const center = (n: number) => n * TILE + TILE / 2;
const BOOST_CAP = PLAYER_SPEED * 0.96;

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export interface Item {
  kind: 'coin' | 'gem' | 'speed';
  x: number;
  y: number;
  counts: boolean; // needed to finish the level
  trollId?: string;
  view: Phaser.GameObjects.Container;
}

export class Enemy extends Mover {
  asleep = false;
  speedMul = 1;
  view: Phaser.GameObjects.Container;
  pupils: Phaser.GameObjects.Arc[] = [];
  zzz: Phaser.GameObjects.Text;
  constructor(
    public start: Pt,
    public index: number,
  ) {
    super();
  }
}

interface Timer {
  left: number;
  fn: () => void;
  troll: boolean;
}

export class GameScene extends Phaser.Scene {
  // Run state
  score = 0;
  lives = MAX_LIVES;
  levelIndex = 0;
  itemsCollected = 0;
  durationMs = 0;

  // Level state
  state: 'idle' | 'running' | 'ended' = 'idle';
  isPaused = false;
  frozen = false; // overlays hold the action, timers keep going
  walls: boolean[][] = [];
  enemies: Enemy[] = [];
  player = new Mover();
  want: Dir | null = null;
  collected = 0;
  total = 0;

  // Knobs used by trolls
  controlsReversed = false;
  enemyBoost = false;
  trolls: TrollManager;

  private items = new Map<string, Item>();
  private openWalls = new Map<string, () => void>();
  private blockers = new Map<string, () => boolean>();
  private timers: Timer[] = [];
  private hudLie: Partial<Hud> | null = null;
  private fleeing: { item: Item; wait: number; tired: number; done: () => void } | null = null;
  private playerStart: Pt = { x: 1, y: 1 };
  private invulnMs = 0;
  private stunMs = 0;
  private enemyHoldMs = 0;
  private lastSecond = -1;
  private wallGfx: Phaser.GameObjects.Graphics;
  private playerView: Phaser.GameObjects.Container;
  private visor: Phaser.GameObjects.Rectangle;
  private levelLayer: Phaser.GameObjects.Container;
  private unsubscribe: (() => void)[] = [];

  constructor(private levels: LevelDTO[]) {
    super('game');
  }

  create() {
    const cam = this.cameras.main;
    cam.setBackgroundColor(COLORS.bg);
    cam.setZoom(RENDER_SCALE);
    cam.centerOn((COLS * TILE) / 2, (ROWS * TILE) / 2);
    this.trolls = new TrollManager(this);

    this.input.keyboard.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.unsubscribe = [
      bus.on('cmd:startLevel', (n) => this.startLevel(n - 1)),
      bus.on('cmd:resume', () => this.setPaused(false)),
      bus.on('cmd:pause', () => this.setPaused(true)),
      bus.on('cmd:dir', (d) => this.press(d)),
    ];
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.unsubscribe.forEach((off) => off()));
    bus.emit('scene:ready');
  }

  // ---------- Input ----------

  private onKey(e: KeyboardEvent) {
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) this.press(dir);
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      this.setPaused(!this.isPaused);
    }
  }

  press(dir: Dir) {
    if (this.state !== 'running' || this.isPaused) return;
    this.want = this.controlsReversed ? OPPOSITE[dir] : dir;
    // Turning back is allowed mid-tile, which keeps the controls responsive.
    if (this.player.moving && this.want === OPPOSITE[this.player.dir]) this.player.reverse();
  }

  setPaused(paused: boolean) {
    if (this.state !== 'running' || this.frozen || paused === this.isPaused) return;
    this.isPaused = paused;
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    bus.emit('paused', paused);
  }

  // ---------- Level lifecycle ----------

  startLevel(index: number) {
    const level = this.levels[index];
    const parsed = parseLayout(level.layout);
    this.state = 'idle';
    this.levelIndex = index;
    this.walls = parsed.walls;
    this.playerStart = parsed.player;
    this.timers = [];
    this.openWalls.clear();
    this.blockers.clear();
    this.items.clear();
    this.fleeing = null;
    this.hudLie = null;
    this.collected = 0;
    this.total = 0;
    this.lastSecond = -1;

    this.levelLayer?.destroy(true);
    this.levelLayer = this.add.container(0, 0);
    this.wallGfx = this.add.graphics();
    this.levelLayer.add(this.wallGfx);

    parsed.coins.forEach((p) => this.addItem('coin', p, { counts: true }));
    parsed.gems.forEach((p) => this.addItem('gem', p, { counts: true }));
    this.buildPlayer();
    this.enemies = parsed.enemies.map((p, i) => this.buildEnemy(p, i));
    this.resetPositions();

    this.state = 'running';
    this.isPaused = false;
    this.trolls.startLevel();
    this.drawWalls();
    this.emitHud();

    this.frozen = true;
    this.showOverlay({ kind: 'intro', title: `Level ${level.number}`, sub: level.name });
    this.after(1300, () => {
      this.frozen = false;
      this.showOverlay(null);
    });
  }

  private resetPositions() {
    this.player.place(this.playerStart);
    this.want = null;
    this.stunMs = 0;
    this.enemyHoldMs = 900;
    this.enemies.forEach((e) => e.place(e.start));
    this.syncViews(0);
  }

  private completeLevel() {
    this.state = 'ended';
    this.trolls.clearActive();
    sfx.win();
    if (this.levelIndex < this.levels.length - 1) {
      bus.emit('level:complete', { level: this.levelIndex + 1, score: this.score });
    } else {
      this.endRun(true);
    }
  }

  private endRun(won: boolean) {
    this.state = 'ended';
    this.trolls.clearActive();
    bus.emit('game:end', {
      won,
      score: this.score,
      levelReached: this.levelIndex + 1,
      itemsCollected: this.itemsCollected,
      livesLeft: this.lives,
      durationSec: Math.max(1, Math.ceil(this.durationMs / 1000)),
    });
  }

  private loseLife() {
    this.trolls.clearActive();
    this.lives--;
    sfx.hurt();
    this.cameras.main.shake(260, 0.012);
    this.cameras.main.flash(260, 255, 70, 60);
    this.emitHud();
    if (this.lives <= 0) {
      sfx.lose();
      this.endRun(false);
      return;
    }
    this.resetPositions();
    this.grantInvulnerability(1500);
    this.trolls.trigger('onDeath');
  }

  // ---------- Main loop ----------

  update(time: number, delta: number) {
    if (this.state !== 'running' || this.isPaused) return;
    const dt = Math.min(delta, 50);
    this.tickTimers(dt);
    if (this.frozen) return this.syncViews(time);

    this.durationMs += dt;
    this.invulnMs = Math.max(0, this.invulnMs - dt);
    this.stunMs = Math.max(0, this.stunMs - dt);
    this.enemyHoldMs = Math.max(0, this.enemyHoldMs - dt);
    this.trolls.update(dt);

    const sec = dt / 1000;
    this.player.advance(PLAYER_SPEED * sec, () => this.choosePlayerDir(), () => this.onPlayerArrive());
    if (!this.isHalted()) this.updateFleeing(dt);
    if (this.isHalted()) return this.syncViews(time);
    if (this.enemyHoldMs === 0) this.enemies.forEach((e) => this.updateEnemy(e, sec));
    this.syncViews(time);
    this.checkCaught();

    const s = Math.floor(this.durationMs / 1000);
    if (s !== this.lastSecond) {
      this.lastSecond = s;
      this.emitHud();
    }
  }

  private isHalted() {
    return this.state !== 'running' || this.frozen;
  }

  // Buffered direction first, then keep going straight, else stop.
  private choosePlayerDir(): Dir | null {
    if (this.stunMs > 0) return null;
    for (const d of [this.want, this.player.dir]) {
      if (!d) continue;
      const x = this.player.tx + DIRS[d].x;
      const y = this.player.ty + DIRS[d].y;
      if (!this.isFloor(x, y) && !this.openWalls.has(key(x, y))) continue;
      if (this.blockers.get(key(x, y))?.()) return null;
      return d;
    }
    return null;
  }

  private onPlayerArrive(): boolean {
    const k = key(this.player.tx, this.player.ty);
    this.openWalls.get(k)?.();
    const item = this.items.get(k);
    if (item) this.pickup(item);
    return !this.isHalted();
  }

  private pickup(item: Item) {
    this.items.delete(key(item.x, item.y));
    this.tweens.killTweensOf(item.view);
    this.tweens.add({
      targets: item.view,
      scale: 2,
      alpha: 0,
      duration: 170,
      onComplete: () => item.view.destroy(),
    });
    if (item.kind === 'coin') sfx.coin();
    else sfx.gem();

    if (item.counts) {
      this.score += item.kind === 'gem' ? 50 : 10;
      this.collected++;
      this.itemsCollected++;
      this.emitHud();
    }
    this.trolls.trigger('onPickup', item);
    if (this.fleeing?.item === item) {
      const { done } = this.fleeing;
      this.fleeing = null;
      done();
    }
    if (!item.counts) return;

    const remaining = this.total - this.collected;
    if (remaining > 1) return;
    const trolled = this.trolls.trigger('onNearWin', { remaining });
    if (remaining === 0 && !trolled) this.completeLevel();
  }

  // ---------- Enemies ----------

  private updateEnemy(e: Enemy, sec: number) {
    if (e.asleep) return;
    const base = this.levels[this.levelIndex].enemySpeed;
    const speed = this.enemyBoost ? Math.max(base, Math.min(base * 1.35, BOOST_CAP)) : base;
    e.advance(speed * e.speedMul * sec, () => this.chooseEnemyDir(e), () => undefined);
  }

  // BFS toward the player on every tile step.
  private chooseEnemyDir(e: Enemy): Dir | null {
    const p = this.player.tile;
    const passable = (x: number, y: number) => this.isFloor(x, y) || (x === p.x && y === p.y);
    const toPlayer = bfs(p, passable);
    const gap = toPlayer.get(key(e.tx, e.ty)) ?? 99;
    const options = DIR_LIST.filter((d) => passable(e.tx + DIRS[d].x, e.ty + DIRS[d].y));
    if (!options.length) return null;

    // The second enemy aims ahead of the player and the third wanders now and then, so they do not stack up.
    let dist = toPlayer;
    if (e.index % 3 === 1 && gap > 4 && this.player.dir) {
      let ahead = p;
      for (let i = 0; i < 4; i++) {
        const n = { x: ahead.x + DIRS[this.player.dir].x, y: ahead.y + DIRS[this.player.dir].y };
        if (!this.isFloor(n.x, n.y)) break;
        ahead = n;
      }
      dist = bfs(ahead, passable);
    } else if (e.index % 3 === 2 && gap > 3 && Math.random() < 0.5) {
      return options[Math.floor(Math.random() * options.length)];
    }
    const cost = (d: Dir) => {
      const x = e.tx + DIRS[d].x;
      const y = e.ty + DIRS[d].y;
      const crowded = this.enemies.some((o) => o !== e && o.nx === x && o.ny === y);
      return (dist.get(key(x, y)) ?? 999) + (crowded ? 3 : 0);
    };
    return options.reduce((best, d) => (cost(d) < cost(best) ? d : best));
  }

  private checkCaught() {
    if (this.invulnMs > 0) return;
    const p = this.player.pos;
    if (this.enemies.some((e) => Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < 0.6)) this.loseLife();
  }

  // ---------- Troll API: everything below is safe for trolls to call ----------

  after(ms: number, fn: () => void) {
    this.timers.push({ left: ms, fn, troll: false });
  }

  // Timers owned by the active troll, dropped by cancelTrollTimers when it reverts.
  trollAfter(ms: number, fn: () => void) {
    this.timers.push({ left: ms, fn, troll: true });
  }

  cancelTrollTimers() {
    this.timers = this.timers.filter((t) => !t.troll);
  }

  private tickTimers(dt: number) {
    for (const t of [...this.timers]) {
      // An earlier callback may have cancelled this one.
      if (!this.timers.includes(t)) continue;
      t.left -= dt;
      if (t.left <= 0) {
        this.timers = this.timers.filter((o) => o !== t);
        t.fn();
      }
    }
  }

  isFloor(x: number, y: number) {
    return this.walls[y]?.[x] === false;
  }

  itemAt(x: number, y: number) {
    return this.items.get(key(x, y));
  }

  itemList() {
    return [...this.items.values()];
  }

  distToPlayer(p: Pt) {
    return bfs(this.player.tile, (x, y) => this.isFloor(x, y)).get(key(p.x, p.y)) ?? 99;
  }

  nearestEnemy() {
    return [...this.enemies].sort((a, b) => this.distToPlayer(a.tile) - this.distToPlayer(b.tile))[0];
  }

  nearestEnemyDist() {
    return Math.min(...this.enemies.map((e) => this.distToPlayer(e.tile)));
  }

  randomTile(ok: (p: Pt) => boolean): Pt | null {
    const tiles: Pt[] = [];
    this.walls.forEach((row, y) =>
      row.forEach((wall, x) => {
        if (!wall && ok({ x, y })) tiles.push({ x, y });
      }),
    );
    return tiles.length ? tiles[Math.floor(Math.random() * tiles.length)] : null;
  }

  // Inner walls with floor on two opposite sides, shuffled. Opening one makes a shortcut.
  shortcutWalls(): Pt[] {
    const out: Pt[] = [];
    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        if (!this.walls[y][x]) continue;
        const horizontal = this.isFloor(x - 1, y) && this.isFloor(x + 1, y);
        const vertical = this.isFloor(x, y - 1) && this.isFloor(x, y + 1);
        if (horizontal !== vertical) out.push({ x, y });
      }
    }
    return Phaser.Utils.Array.Shuffle(out);
  }

  openWall(p: Pt, onEnter: () => void) {
    this.openWalls.set(key(p.x, p.y), onEnter);
  }

  // fn runs when the player tries to enter the tile. Return true to stop them.
  setBlocker(p: Pt, fn: () => boolean) {
    this.blockers.set(key(p.x, p.y), fn);
  }

  clearBlocker(p: Pt) {
    this.blockers.delete(key(p.x, p.y));
  }

  stunPlayer(ms: number) {
    this.stunMs = ms;
    sfx.bump();
    this.cameras.main.shake(90, 0.004);
  }

  markTile(p: Pt) {
    const r = this.add.rectangle(center(p.x), center(p.y), TILE - 6, TILE - 6, COLORS.wallLine, 0.25);
    r.setStrokeStyle(1.5, COLORS.wallLine, 1);
    this.levelLayer.addAt(r, 1);
  }

  grantInvulnerability(ms: number) {
    this.invulnMs = Math.max(this.invulnMs, ms);
  }

  showOverlay(o: Overlay | null) {
    bus.emit('overlay', o);
  }

  setHudLie(lie: Partial<Hud> | null) {
    this.hudLie = lie;
    this.emitHud();
  }

  rotateView(deg: number) {
    this.cameras.main.setAngle(deg);
  }

  addItem(kind: Item['kind'], p: Pt, opts: { counts: boolean; trollId?: string }) {
    const view = this.add.container(center(p.x), center(p.y));
    if (kind === 'coin') {
      view.add(this.add.circle(0, 0, 4, COLORS.amber));
    } else if (kind === 'gem') {
      view.add(this.add.circle(0, 0, 12, COLORS.amber, 0.14));
      view.add(this.add.rectangle(0, 0, 12, 12, COLORS.gem).setAngle(45).setStrokeStyle(1.5, COLORS.amber));
    } else {
      view.add(this.add.circle(0, 0, 14, COLORS.speed, 0.16));
      view.add(this.add.circle(0, 0, 10, COLORS.speed, 0.22));
      view.add(this.add.triangle(0, 0, 0, 0, 12, 7, 0, 14, COLORS.speed));
    }
    this.levelLayer.add(view);
    // Keep the characters above items that appear mid-level.
    if (this.state === 'running') {
      this.levelLayer.bringToTop(this.playerView);
      this.enemies.forEach((e) => this.levelLayer.bringToTop(e.view));
    }
    const item: Item = { kind, x: p.x, y: p.y, view, ...opts };
    // An item may be replaced only if it is a bonus, never one that counts.
    this.items.get(key(p.x, p.y))?.view.destroy();
    this.items.set(key(p.x, p.y), item);
    if (opts.counts) {
      this.total++;
      if (this.state === 'running') this.emitHud();
    }
    return item;
  }

  startFleeing(item: Item, done: () => void) {
    this.fleeing = { item, wait: 300, tired: 14000, done };
  }

  stopFleeing() {
    this.fleeing = null;
  }

  // One tile at a time, slower than the player, and it gives up after 14s, so it can always be caught.
  private updateFleeing(dt: number) {
    const f = this.fleeing;
    if (!f) return;
    const { item } = f;
    const p = this.player.pos;
    if (Math.hypot(item.view.x / TILE - 0.5 - p.x, item.view.y / TILE - 0.5 - p.y) < 0.55) return this.pickup(item);
    f.tired -= dt;
    f.wait -= dt;
    if (f.wait > 0 || f.tired <= 0) return;
    const dist = bfs(this.player.tile, (x, y) => this.isFloor(x, y));
    const here = dist.get(key(item.x, item.y)) ?? 99;
    if (here > 5) return;
    const next = DIR_LIST.map((d) => ({ x: item.x + DIRS[d].x, y: item.y + DIRS[d].y }))
      .filter((n) => this.isFloor(n.x, n.y) && !this.itemAt(n.x, n.y) && (dist.get(key(n.x, n.y)) ?? 0) > here)
      .sort(() => Math.random() - 0.5)[0];
    if (!next) return; // cornered
    this.items.delete(key(item.x, item.y));
    item.x = next.x;
    item.y = next.y;
    this.items.set(key(next.x, next.y), item);
    this.tweens.add({ targets: item.view, x: center(next.x), y: center(next.y), duration: 150 });
    f.wait = 270;
  }

  // ---------- Views ----------

  emitHud() {
    bus.emit('hud', {
      score: this.score,
      lives: this.lives,
      level: this.levelIndex + 1,
      collected: this.collected,
      total: this.total,
      timeSec: Math.floor(this.durationMs / 1000),
      ...this.hudLie,
    });
  }

  private drawWalls() {
    const g = this.wallGfx;
    const solid = (x: number, y: number) => this.walls[y]?.[x] !== false;
    const inset = 4;
    g.clear();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!this.walls[y][x]) continue;
        const px = x * TILE;
        const py = y * TILE;
        g.fillStyle(this.openWalls.has(key(x, y)) ? COLORS.fakeWall : COLORS.wall, 1);
        g.fillRect(px, py, TILE, TILE);
        g.lineStyle(1.5, COLORS.wallLine, 1);
        const up = solid(x, y - 1);
        const down = solid(x, y + 1);
        const left = solid(x - 1, y);
        const right = solid(x + 1, y);
        const x0 = px + (left ? 0 : inset);
        const x1 = px + TILE - (right ? 0 : inset);
        const y0 = py + (up ? 0 : inset);
        const y1 = py + TILE - (down ? 0 : inset);
        if (!up) g.lineBetween(x0, py + inset, x1, py + inset);
        if (!down) g.lineBetween(x0, py + TILE - inset, x1, py + TILE - inset);
        if (!left) g.lineBetween(px + inset, y0, px + inset, y1);
        if (!right) g.lineBetween(px + TILE - inset, y0, px + TILE - inset, y1);
        // Inner corners, where two wall runs meet around a floor tile.
        const corners: [number, number, boolean, boolean][] = [
          [-1, -1, left, up],
          [1, -1, right, up],
          [-1, 1, left, down],
          [1, 1, right, down],
        ];
        for (const [sx, sy, a, b] of corners) {
          if (!a || !b || solid(x + sx, y + sy)) continue;
          const ex = sx < 0 ? px : px + TILE;
          const ey = sy < 0 ? py : py + TILE;
          g.lineBetween(ex - sx * inset, ey, ex - sx * inset, ey - sy * inset);
          g.lineBetween(ex, ey - sy * inset, ex - sx * inset, ey - sy * inset);
        }
      }
    }
  }

  private buildPlayer() {
    this.visor = this.add.rectangle(4, 0, 12, 6, COLORS.ink);
    this.playerView = this.add.container(0, 0, [this.add.circle(0, 0, 11, COLORS.amber), this.visor]);
    this.levelLayer.add(this.playerView);
  }

  private buildEnemy(start: Pt, index: number): Enemy {
    const e = new Enemy(start, index);
    const body = this.add.graphics();
    body.fillStyle(COLORS.enemy[index % COLORS.enemy.length], 1);
    body.fillRoundedRect(-11, -10, 22, 21, 5);
    body.fillTriangle(-11, -5, -11, -15, -3, -9);
    body.fillTriangle(11, -5, 11, -15, 3, -9);
    const whites = [-5, 5].map((x) => this.add.circle(x, -1, 4, COLORS.white));
    e.pupils = [-5, 5].map((x) => this.add.circle(x, -1, 2, COLORS.ink));
    e.zzz = this.add
      .text(8, -24, 'zzz', { fontFamily: '"JetBrains Mono Variable", monospace', fontSize: '12px', color: '#f5f7fb' })
      .setResolution(RENDER_SCALE * 2)
      .setVisible(false);
    e.view = this.add.container(0, 0, [body, ...whites, ...e.pupils, e.zzz]);
    this.levelLayer.add(e.view);
    return e;
  }

  private syncViews(time: number) {
    const p = this.player.pos;
    this.playerView.setPosition(center(p.x), center(p.y));
    this.playerView.setAlpha(this.invulnMs > 0 && Math.floor(this.invulnMs / 110) % 2 ? 0.3 : 1);
    if (this.player.dir) {
      const d = DIRS[this.player.dir];
      this.visor.setPosition(d.x * 4, d.y * 4);
    }
    for (const e of this.enemies) {
      const q = e.pos;
      const jitter = e.speedMul > 1 ? Math.sin(time / 18) * 1.2 : 0;
      e.view.setPosition(center(q.x) + jitter, center(q.y));
      e.zzz.setVisible(e.asleep);
      const d = e.dir ? DIRS[e.dir] : { x: 0, y: 0 };
      e.pupils.forEach((pupil, i) => {
        pupil.setPosition((i ? 5 : -5) + d.x * 2, -1 + d.y * 2);
        pupil.setScale(1, e.asleep ? 0.3 : 1);
      });
    }
    for (const item of this.items.values()) {
      item.view.setScale(1 + 0.14 * Math.sin(time / 260 + (item.x + item.y) * 0.5));
    }
  }
}
