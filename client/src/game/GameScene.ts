import Phaser from 'phaser';
import { MAX_LEVEL, MAX_LIVES, type LevelDTO } from '../../../shared/types';
import { PLAYER_SPEED } from '../../../shared/levels';
import { music, type TrackName } from '../lib/music';
import { sfx } from '../lib/sound';
import { BOSS_CORES, BOSS_LEVEL, BOSS_MIN_LIVES } from './boss';
import { BossFight } from './BossFight';
import { AUTOPLAY_PACE, steer } from './autoplay';
import { bus, type Hud, type Overlay } from './events';
import { bfs, DIR_LIST, DIRS, key, Mover, OPPOSITE, parseLayout, type Dir, type Pt } from './grid';
import { COLORS, COLS, RENDER_SCALE, ROWS, TILE, WALL_HEIGHT } from './theme';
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
  kind: 'coin' | 'gem' | 'speed' | 'core';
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
  body: Phaser.GameObjects.Container; // hovers above the shadow
  shadow: Phaser.GameObjects.Image;
  whites: Phaser.GameObjects.Arc[] = [];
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
  private bossStartMs = 0;
  autoplay = false; // AI demo, only with ?autoplay=1
  practice = false; // reached the boss with Shift+B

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
  boss: BossFight | null = null; // set only in the boss arena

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
  private heartbeatIn = 0; // sound only
  private mazeLayer: Phaser.GameObjects.Container;
  private flames: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private playerView: Phaser.GameObjects.Container;
  private playerBody: Phaser.GameObjects.Container;
  private playerShadow: Phaser.GameObjects.Image;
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
    this.makeTextures();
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
    if (this.autoplay) {
      if (e.code !== 'Escape') return;
      this.autoplay = false;
      this.want = null;
      if (this.isPaused) this.setPaused(false);
      bus.emit('autoplay:stopped');
      return;
    }
    if (e.shiftKey && e.code === 'KeyB') {
      if (this.state !== 'running' || this.isPaused || this.isBoss) return;
      this.practice = true;
      this.lives = MAX_LIVES;
      this.startLevel(this.levels.indexOf(BOSS_LEVEL));
      return;
    }
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) this.press(dir);
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      this.setPaused(!this.isPaused);
    }
  }

  press(dir: Dir) {
    if (this.state !== 'running' || this.isPaused || this.autoplay) return;
    this.want = this.controlsReversed ? OPPOSITE[dir] : dir;
    // Turning back is allowed mid-tile, which keeps the controls responsive.
    if (this.player.moving && this.want === OPPOSITE[this.player.dir]) this.player.reverse();
    const { tx, ty, moving } = this.player;
    if (!moving && !this.walkable(tx + DIRS[this.want].x, ty + DIRS[this.want].y)) sfx.bump();
  }

  setPaused(paused: boolean) {
    if (this.state !== 'running' || paused === this.isPaused) return;
    this.isPaused = paused;
    music.setPaused(paused);
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    bus.emit('paused', paused);
  }

  // ---------- Level lifecycle ----------

  get isBoss() {
    return this.levels[this.levelIndex] === BOSS_LEVEL;
  }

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
    this.mazeLayer = this.add.container(0, 0);
    this.levelLayer.add(this.mazeLayer);

    parsed.coins.forEach((p) => this.addItem('coin', p, { counts: true }));
    parsed.gems.forEach((p) => this.addItem('gem', p, { counts: true }));
    this.buildPlayer();
    this.enemies = parsed.enemies.map((p, i) => this.buildEnemy(p, i));
    this.buildSparks();
    this.boss = null;
    if (this.isBoss) {
      this.boss = new BossFight(this, this.enemies[0]);
      this.bossStartMs = this.durationMs;
      this.lives = Math.max(this.lives, BOSS_MIN_LIVES);
      this.total = BOSS_CORES;
    }
    this.resetPositions();

    this.state = 'running';
    this.isPaused = false;
    if (this.isBoss) this.spawnCore();
    this.trolls.startLevel();
    this.drawWalls();
    this.dropIn();
    this.emitHud();

    music.play(this.isBoss ? 'boss' : (`level${Math.min(index + 1, MAX_LEVEL)}` as TrackName));
    if (this.isBoss) {
      sfx.siren();
      sfx.roar(0.95);
    }

    this.frozen = true;
    this.showOverlay(
      this.isBoss
        ? { kind: 'intro', title: level.name, sub: `Collect ${BOSS_CORES} power cores to defeat the boss` }
        : { kind: 'intro', title: `Level ${level.number}`, sub: level.name },
    );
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
    this.boss?.reset();
    this.syncViews(0);
  }

  private completeLevel() {
    this.state = 'ended';
    this.trolls.clearActive();
    music.jingle('levelComplete');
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
      result: {
        won,
        score: this.score,
        levelReached: Math.min(this.levelIndex + 1, MAX_LEVEL),
        itemsCollected: this.itemsCollected,
        livesLeft: this.lives,
        durationSec: Math.max(1, Math.ceil(this.durationMs / 1000)),
        bossReached: this.isBoss,
        bossDefeated: this.isBoss && won,
        bossTimeSec: this.isBoss ? Math.max(1, Math.ceil((this.durationMs - this.bossStartMs) / 1000)) : null,
      },
      boss: this.isBoss,
      practice: this.practice,
    });
  }

  private loseLife() {
    this.trolls.clearActive();
    // The demo bot never runs out of lives, so it always reaches the ending.
    if (this.autoplay && this.lives === 1) this.lives++;
    this.lives--;
    sfx.hurt();
    this.cameras.main.shake(260, 0.012);
    this.cameras.main.flash(260, 255, 70, 60);
    this.emitHud();
    if (this.lives <= 0) {
      music.jingle('gameOver');
      this.endRun(false);
      return;
    }
    this.resetPositions();
    this.grantInvulnerability(1500);
    sfx.enemyHome();
    if (!this.trolls.trigger('onDeath')) sfx.respawn();
  }

  // ---------- Main loop ----------

  update(time: number, delta: number) {
    if (this.state !== 'running' || this.isPaused) return;
    const dt = Math.min(delta, 50) * (this.autoplay ? AUTOPLAY_PACE : 1);
    this.tickTimers(dt);
    if (this.frozen) return this.syncViews(time);

    this.durationMs += dt;
    if (Math.floor(this.invulnMs / 220) > Math.floor((this.invulnMs - dt) / 220) && this.invulnMs > 0) sfx.blink();
    this.invulnMs = Math.max(0, this.invulnMs - dt);
    this.stunMs = Math.max(0, this.stunMs - dt);
    if (this.enemyHoldMs > 0 && this.enemyHoldMs <= dt) sfx.alert(); // the chase is on
    this.enemyHoldMs = Math.max(0, this.enemyHoldMs - dt);
    this.trolls.update(dt);

    const sec = dt / 1000;
    if (this.autoplay) steer(this);
    const wasMoving = this.player.moving;
    this.player.advance(PLAYER_SPEED * sec, () => this.choosePlayerDir(), () => this.onPlayerArrive());
    if (wasMoving && !this.player.moving && this.stunMs === 0 && !this.isHalted()) sfx.bump();
    if (!this.isHalted()) this.updateFleeing(dt);
    if (this.isHalted()) return this.syncViews(time);
    if (this.enemyHoldMs === 0) this.enemies.forEach((e) => this.updateEnemy(e, sec));
    this.boss?.update(dt);
    if (this.isHalted()) return this.syncViews(time);
    this.syncViews(time);
    this.updateHeartbeat(dt);
    this.checkCaught();

    const s = Math.floor(this.durationMs / 1000);
    if (s !== this.lastSecond) {
      this.lastSecond = s;
      this.emitHud();
    }
  }

  // A soft heartbeat that speeds up as the nearest awake enemy closes in.
  private updateHeartbeat(dt: number) {
    this.heartbeatIn -= dt;
    if (this.heartbeatIn > 0) return;
    const gap = Math.min(99, ...this.enemies.filter((e) => !e.asleep).map((e) => this.distToPlayer(e.tile)));
    this.heartbeatIn = gap <= 6 ? 340 + gap * 100 : 250;
    if (gap <= 6) sfx.heartbeat(1 - gap / 6);
  }

  private walkable(x: number, y: number) {
    return this.isFloor(x, y) || this.openWalls.has(key(x, y));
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
      if (!this.walkable(x, y)) continue;
      if (this.blockers.get(key(x, y))?.()) return null;
      return d;
    }
    return null;
  }

  private onPlayerArrive(): boolean {
    const k = key(this.player.tx, this.player.ty);
    if (this.openWalls.has(k)) sfx.shimmer();
    this.openWalls.get(k)?.();
    const item = this.items.get(k);
    if (!item) sfx.step();
    if (item) this.pickup(item);
    return !this.isHalted();
  }

  private pickup(item: Item) {
    this.items.delete(key(item.x, item.y));
    this.tweens.killTweensOf(item.view);
    this.burst(item);
    this.tweens.add({
      targets: item.view,
      scale: 2,
      alpha: 0,
      duration: 170,
      onComplete: () => item.view.destroy(),
    });
    // Cores sound different when real or fake, and the fake gem has its own sound, see below.
    if (item.kind === 'gem' && !item.trollId) {
      sfx.gem();
      music.lift(5000);
    } else if (item.kind === 'coin' || item.kind === 'speed') sfx.coin();

    if (item.kind === 'core') {
      const decoy = item.trollId && this.trolls.trigger('onPickup', item);
      if (!decoy) {
        sfx.core();
        music.lift(3000);
        this.hitBoss();
      }
      return;
    }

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

  // ---------- Boss ----------

  spawnCore() {
    const boss = this.enemies[0].tile;
    const free = (p: Pt) => !this.itemAt(p.x, p.y) && Math.hypot(p.x - boss.x, p.y - boss.y) >= 4;
    const spot = this.randomTile((p) => free(p) && this.distToPlayer(p) >= 7) ?? this.randomTile((p) => free(p) && this.distToPlayer(p) >= 2);
    this.addItem('core', spot, { counts: false });
  }

  private hitBoss() {
    this.collected++;
    this.score += 50;
    sfx.bossHit();
    this.boss.damage(100 / BOSS_CORES);
    this.emitHud();
    this.cameras.main.shake(140, 0.005);
    if (this.boss.hp > 0) {
      this.spawnCore();
      this.boss.checkPhase();
      return;
    }
    if (!this.trolls.trigger('onNearWin', { boss: true })) this.defeatBoss();
  }

  private defeatBoss() {
    this.playVictory();
    this.after(1600, () => this.endRun(true));
  }

  // The boss topples and the arena fills with sparks. Shared by the real ending and the fake one.
  playVictory() {
    this.frozen = true;
    this.trolls.clearActive();
    this.boss.fall();
    sfx.explosion();
    music.jingle('victory');
    const { x, y } = this.enemies[0].view;
    [COLORS.amber, COLORS.flame, COLORS.gem, COLORS.danger, COLORS.amber].forEach((tint, i) =>
      this.after(i * 150, () => {
        this.sparks.setParticleTint(tint);
        this.sparks.explode(26, x + Phaser.Math.Between(-70, 70), y + Phaser.Math.Between(-60, 40));
      }),
    );
  }

  // ---------- Enemies ----------

  private updateEnemy(e: Enemy, sec: number) {
    if (e.asleep || this.boss?.holding) return;
    e.advance(this.speedOf(e) * sec, () => this.chooseEnemyDir(e), () => undefined);
  }

  // Tiles per second, including phases and troll effects.
  speedOf(e: Enemy): number {
    const base = this.levels[this.levelIndex].enemySpeed * (this.boss?.speedMul ?? 1);
    const speed = this.enemyBoost ? Math.max(base, Math.min(base * 1.35, BOOST_CAP)) : base;
    return speed * e.speedMul;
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
    if (this.enemies.some((e) => Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < (this.isBoss ? 0.85 : 0.6))) this.loseLife();
  }

  // Hazards other than touch. Returns true if it cost a life.
  hurtPlayer(): boolean {
    if (this.invulnMs > 0) return false;
    this.loseLife();
    return true;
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
    if (this.boss?.hasHazard) return 0; // attacks count as danger, so trolls that need calm wait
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
    sfx.thud();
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
      view.add(this.makeShadow(13, 7, 6));
      view.add(this.add.image(0, 0, 'coin').setScale(4 / 14));
    } else if (kind === 'gem') {
      view.add(this.makeShadow(22, 10, 11));
      view.add(this.add.circle(0, 0, 12, COLORS.amber, 0.14));
      view.add(this.add.rectangle(0, 0, 12, 12, COLORS.gem).setAngle(45).setStrokeStyle(1.5, COLORS.amber));
    } else if (kind === 'core') {
      view.add(this.makeShadow(26, 12, 13));
      view.add(this.add.circle(0, 0, 15, COLORS.amber, 0.22));
      view.add(this.add.circle(0, 0, 9, COLORS.amber).setStrokeStyle(2, COLORS.white));
    } else {
      view.add(this.makeShadow(22, 10, 11));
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
      bossHp: this.boss ? this.boss.hp : null,
      ...this.hudLie,
    });
  }

  // Small textures drawn once and reused, so hundreds of items stay cheap to render.
  private makeTextures() {
    const shadow = this.textures.createCanvas('shadow', 64, 64);
    const fade = shadow.context.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.55, 'rgba(0,0,0,0.7)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    shadow.context.fillStyle = fade;
    shadow.context.fillRect(0, 0, 64, 64);
    shadow.refresh();

    const dot = (name: string, color: number) => {
      const t = this.textures.createCanvas(name, 32, 32);
      t.context.fillStyle = '#' + color.toString(16).padStart(6, '0');
      t.context.beginPath();
      t.context.arc(16, 16, 14, 0, Math.PI * 2);
      t.context.fill();
      t.refresh();
    };
    dot('coin', COLORS.amber);
    dot('spark', 0xffffff);

    const fire = this.textures.createCanvas('fire', 64, 64);
    const glow = fire.context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255,244,200,1)');
    glow.addColorStop(0.3, 'rgba(255,170,50,1)');
    glow.addColorStop(0.6, 'rgba(255,90,20,0.6)');
    glow.addColorStop(1, 'rgba(255,60,10,0)');
    fire.context.fillStyle = glow;
    fire.context.fillRect(0, 0, 64, 64);
    fire.refresh();
  }

  private makeShadow(width: number, height: number, y: number) {
    return this.add.image(0, y, 'shadow').setDisplaySize(width, height).setAlpha(0.85);
  }

  // Raised walls: a top face, a darker front face below it, and a soft shadow on the floor.
  // One graphics object per row so rows can drop in separately. Purely visual, tiles stay 32px.
  private drawWalls() {
    const solid = (x: number, y: number) => this.walls[y]?.[x] !== false;
    const inset = 4;
    const paint = this.isBoss
      ? { top: COLORS.bossWall, fake: COLORS.bossFakeWall, front: COLORS.bossWallFront, line: COLORS.bossWallLine }
      : { top: COLORS.wall, fake: COLORS.fakeWall, front: COLORS.wallFront, line: COLORS.wallLine };
    this.mazeLayer.removeAll(true);

    const shade = this.add.graphics();
    this.mazeLayer.add(shade);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!this.walls[y][x]) continue;
        const px = x * TILE;
        const py = y * TILE;
        for (let i = 0; i < 6; i++) {
          shade.fillStyle(0x000000, 0.7 * (1 - i / 6) ** 1.5);
          if (!solid(x, y + 1)) shade.fillRect(px, py + TILE + i * 2, TILE, 2);
          if (i < 3 && !solid(x + 1, y)) shade.fillRect(px + TILE + i * 2, py, 2, TILE);
        }
      }
    }

    if (this.isBoss) this.drawFloorCracks(shade);

    for (let y = 0; y < ROWS; y++) {
      const g = this.add.graphics();
      this.mazeLayer.add(g);
      for (let x = 0; x < COLS; x++) {
        if (!this.walls[y][x]) continue;
        const px = x * TILE;
        const py = y * TILE;
        const up = solid(x, y - 1);
        const down = solid(x, y + 1);
        const left = solid(x - 1, y);
        const right = solid(x + 1, y);
        const top = down ? TILE : TILE - WALL_HEIGHT; // height of the top face
        g.fillStyle(this.openWalls.has(key(x, y)) ? paint.fake : paint.top, 1);
        g.fillRect(px, py, TILE, top);
        if (!down) {
          g.fillStyle(paint.front, 1);
          g.fillRect(px, py + top, TILE, WALL_HEIGHT);
        }
        g.lineStyle(1.5, paint.line, 1);
        const x0 = px + (left ? 0 : inset);
        const x1 = px + TILE - (right ? 0 : inset);
        const y0 = py + (up ? 0 : inset);
        const y1 = py + top - (down ? 0 : inset);
        if (!up) g.lineBetween(x0, y0, x1, y0);
        if (!down) g.lineBetween(x0, y1, x1, y1);
        if (!left) g.lineBetween(x0, y0, x0, y1);
        if (!right) g.lineBetween(x1, y0, x1, y1);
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
          // The neighbour's line sits higher when it has a front face below it.
          const cy = sy < 0 ? ey + inset : ey - WALL_HEIGHT - inset;
          g.lineBetween(ex - sx * inset, ey, ex - sx * inset, cy);
          g.lineBetween(ex, cy, ex - sx * inset, cy);
        }
        if (this.isBoss && (x * 7 + y * 5) % 3 === 0) this.drawGlowCrack(g, px, py, top, x * 31 + y * 17);
      }
    }
  }

  // A jagged line as a list of points. Same seed, same crack, so the arena always looks alike.
  private crack(x: number, y: number, angle: number, steps: number, length: number, seed: number) {
    const rnd = new Phaser.Math.RandomDataGenerator([String(seed)]);
    const points = [new Phaser.Math.Vector2(x, y)];
    for (let i = 0; i < steps; i++) {
      const a = angle + rnd.realInRange(-0.9, 0.9);
      const last = points[points.length - 1];
      points.push(new Phaser.Math.Vector2(last.x + Math.cos(a) * length, last.y + Math.sin(a) * length));
    }
    return points;
  }

  private drawGlowCrack(g: Phaser.GameObjects.Graphics, px: number, py: number, height: number, seed: number) {
    const points = this.crack(px + 6, py + height / 2, 0, 4, 5.5, seed).map(
      (p) => new Phaser.Math.Vector2(p.x, Phaser.Math.Clamp(p.y, py + 6, py + height - 6)),
    );
    g.lineStyle(5, COLORS.flame, 0.16).strokePoints(points);
    g.lineStyle(1.2, COLORS.flame, 0.95).strokePoints(points);
  }

  private drawFloorCracks(g: Phaser.GameObjects.Graphics) {
    for (let i = 0; i < 16; i++) {
      const x = TILE * (2 + ((i * 47) % 170) / 10);
      const y = TILE * (1.6 + ((i * 83) % 118) / 10);
      g.lineStyle(1.4, COLORS.floorCrack, 0.6).strokePoints(this.crack(x, y, i * 1.3, 6, 12, i + 1));
    }
  }

  // Rows fall into place from top to bottom in 0.55s, inside the level intro.
  private dropIn() {
    const [shade, ...rows] = this.mazeLayer.list as Phaser.GameObjects.Graphics[];
    shade.setAlpha(0);
    this.tweens.add({ targets: shade, alpha: 1, delay: 300, duration: 250 });
    rows.forEach((row, y) => {
      const items = this.itemList().filter((i) => i.y === y).map((i) => i.view);
      const timing = { delay: y * 22, duration: 240 };
      row.setPosition(0, -36).setAlpha(0);
      this.tweens.add({ targets: row, y: 0, alpha: 1, ease: 'Cubic.easeOut', ...timing });
      if (!items.length) return;
      items.forEach((view) => view.setAlpha(0));
      this.tweens.add({ targets: items, alpha: 1, ...timing });
    });
  }

  private buildSparks() {
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 35, max: 105 },
      lifespan: { min: 180, max: 340 },
      scale: { start: 0.16, end: 0 },
      alpha: { start: 1, end: 0.2 },
      emitting: false,
    });
    this.flames = this.add.particles(0, 0, 'fire', {
      speed: { min: 5, max: 30 },
      lifespan: { min: 160, max: 380 },
      scale: { start: 0.3, end: 0 },
      alpha: { start: 0.8, end: 0 },
      emitting: false,
    });
    this.levelLayer.add([this.sparks, this.flames]);
  }

  flame(x: number, y: number, count = 1) {
    this.flames.emitParticleAt(x, y, count);
  }

  // Adds something that disappears with the level. onFloor keeps it under the characters.
  addToLevel<T extends Phaser.GameObjects.GameObject>(obj: T, onFloor = false): T {
    if (onFloor) this.levelLayer.addAt(obj, 1);
    else this.levelLayer.add(obj);
    return obj;
  }

  private burst(item: Item) {
    const tint = { coin: COLORS.amber, gem: COLORS.gem, speed: COLORS.speed, core: COLORS.amber }[item.kind];
    this.sparks.setParticleTint(tint);
    this.sparks.explode(item.kind === 'coin' ? 6 : 14, item.view.x, item.view.y);
  }

  private buildPlayer() {
    this.visor = this.add.rectangle(4, 0, 12, 6, COLORS.ink);
    this.playerBody = this.add.container(0, 0, [this.add.circle(0, 0, 11, COLORS.amber), this.visor]);
    this.playerShadow = this.makeShadow(26, 12, 11);
    this.playerView = this.add.container(0, 0, [this.playerShadow, this.playerBody]);
    this.levelLayer.add(this.playerView);
  }

  private buildEnemy(start: Pt, index: number): Enemy {
    const e = new Enemy(start, index);
    const body = this.add.graphics();
    body.fillStyle(COLORS.enemy[index % COLORS.enemy.length], 1);
    body.fillRoundedRect(-11, -10, 22, 21, 5);
    body.fillTriangle(-11, -5, -11, -15, -3, -9);
    body.fillTriangle(11, -5, 11, -15, 3, -9);
    e.whites = [-5, 5].map((x) => this.add.circle(x, -1, 4, COLORS.white));
    e.pupils = [-5, 5].map((x) => this.add.circle(x, -1, 2, COLORS.ink));
    e.zzz = this.add
      .text(8, -24, 'zzz', { fontFamily: '"JetBrains Mono Variable", monospace', fontSize: '12px', color: '#f5f7fb' })
      .setResolution(RENDER_SCALE * 2)
      .setVisible(false);
    e.body = this.add.container(0, 0, [body, ...e.whites, ...e.pupils, e.zzz]);
    e.shadow = this.makeShadow(28, 12, 13);
    e.view = this.add.container(0, 0, [e.shadow, e.body]);
    if (this.isBoss) {
      const crown = this.add.graphics().fillStyle(COLORS.amber, 1);
      crown.fillRect(-7, -15, 14, 4);
      [-7, -2, 3].forEach((x) => crown.fillTriangle(x, -14, x + 4, -14, x + 2, -21));
      e.body.add(crown);
      e.view.setScale(1.7);
    }
    this.levelLayer.add(e.view);
    return e;
  }

  private syncViews(time: number) {
    const p = this.player.pos;
    this.playerView.setPosition(center(p.x), center(p.y));
    this.playerView.setAlpha(this.invulnMs > 0 && Math.floor(this.invulnMs / 110) % 2 ? 0.3 : 1);
    // Bounce while moving. The shadow shrinks as the body lifts.
    const lift = this.player.moving ? Math.abs(Math.sin(time / 95)) : 0;
    this.playerBody.setY(-lift * 3);
    this.playerShadow.setDisplaySize(26 - lift * 5, 12 - lift * 2.5);
    if (this.player.dir) {
      const d = DIRS[this.player.dir];
      this.visor.setPosition(d.x * 4, d.y * 4);
    }
    for (const e of this.enemies) {
      const q = e.pos;
      const jitter = e.speedMul > 1 ? Math.sin(time / 18) * 1.2 : 0;
      e.view.setPosition(center(q.x) + jitter, center(q.y));
      // Gentle hover, grounded while asleep.
      const height = e.asleep ? 0 : 0.5 + 0.5 * Math.sin(time / 280 + e.index * 2);
      e.body.setY(-height * 4);
      e.shadow.setDisplaySize(28 - height * 7, 12 - height * 3);
      e.zzz.setVisible(e.asleep);
      const d = e.dir ? DIRS[e.dir] : { x: 0, y: 0 };
      e.pupils.forEach((pupil, i) => {
        pupil.setPosition((i ? 5 : -5) + d.x * 2, -1 + d.y * 2);
        pupil.setScale(1, e.asleep ? 0.3 : 1);
      });
    }
    this.boss?.animate();
    for (const item of this.items.values()) {
      item.view.setScale(1 + 0.14 * Math.sin(time / 260 + (item.x + item.y) * 0.5));
    }
  }
}
