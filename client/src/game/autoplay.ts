import type { GameScene } from './GameScene';
import { bfs, DIR_LIST, DIRS, key, type Dir, type Pt } from './grid';
import { PLAYER_SPEED } from '../../../shared/levels';

// AI demo mode, active only with ?autoplay=1 in the URL. The bot sees the same maze and obeys the same rules.
export const isAutoplay = (search: string) => new URLSearchParams(search).get('autoplay') === '1';
export const AUTOPLAY_PACE = 0.85; // the whole game runs a little slower so it is easy to follow

const step = (p: Pt, d: Dir): Pt => ({ x: p.x + DIRS[d].x, y: p.y + DIRS[d].y });

// Picks the next direction: head for the best item that can be reached before any enemy, otherwise run to open space.
export function steer(scene: GameScene) {
  const me: Pt = { x: scene.player.nx, y: scene.player.ny };
  const floor = (x: number, y: number) => scene.isFloor(x, y);
  const threats = scene.enemies.map((e) => ({
    dist: bfs({ x: e.nx, y: e.ny }, floor),
    ratio: PLAYER_SPEED / scene.speedOf(e),
  }));
  // How many tiles the player can run before the closest enemy gets to a tile.
  const lead = (x: number, y: number) => Math.min(...threats.map((t) => (t.dist.get(key(x, y)) ?? 99) * t.ratio));

  const { slam, fireballs } = scene.boss?.hazards ?? { slam: null, fireballs: [] };
  const inSlam = (x: number, y: number) => !!slam && Math.hypot(x - slam.x, y - slam.y) < 2.9;
  const inFire = (x: number, y: number) =>
    fireballs.some((f) => {
      const d = DIRS[f.dir];
      const ahead = (x - f.x) * d.x + (y - f.y) * d.y;
      const aside = Math.abs((x - f.x) * d.y) + Math.abs((y - f.y) * d.x);
      return aside < 0.7 && ahead > -0.8 && ahead < 4;
    });

  const escaping = inSlam(me.x, me.y);
  const margin = scene.boss ? (escaping ? 1 : 2.2) : 1.6;
  const reach = explore(me, (x, y, d) => floor(x, y) && lead(x, y) > d + margin && !inFire(x, y) && (escaping || !inSlam(x, y)));

  let goal: Pt | null = null;
  let best = Infinity;
  const consider = (p: Pt, cost: number) => {
    if (cost < best) {
      best = cost;
      goal = p;
    }
  };
  if (escaping) {
    for (const [k, d] of reach) {
      const [x, y] = k.split(',').map(Number);
      if (!inSlam(x, y)) consider({ x, y }, d);
    }
  } else {
    for (const item of scene.itemList()) {
      const d = reach.get(key(item.x, item.y));
      if (d === undefined || !(item.counts || item.kind === 'core')) continue;
      consider(item, scene.boss ? d : d - Math.min(lead(item.x, item.y) - d, 6) * 0.5);
    }
  }

  let dir: Dir | undefined;
  if (goal) {
    const back = bfs(goal, (x, y) => reach.has(key(x, y)));
    dir = DIR_LIST.find((d) => {
      const n = step(me, d);
      return reach.has(key(n.x, n.y)) && back.get(key(n.x, n.y)) === back.get(key(me.x, me.y)) - 1;
    });
  }
  if (!dir) {
    const room = (d: Dir) => {
      const { x, y } = step(me, d);
      const space = explore({ x, y }, (a, b, n) => floor(a, b) && lead(a, b) > n + 1).size;
      return Math.min(lead(x, y), 14) * 10 + space - (inFire(x, y) ? 200 : 0) - (inSlam(x, y) ? 100 : 0);
    };
    const open = DIR_LIST.filter((d) => floor(step(me, d).x, step(me, d).y));
    dir = open.sort((a, b) => room(b) - room(a))[0];
  }
  if (dir) scene.want = dir;
}

// Breadth-first search whose rule also knows how many steps it took to get to a tile.
function explore(from: Pt, ok: (x: number, y: number, steps: number) => boolean) {
  const dist = new Map<string, number>([[key(from.x, from.y), 0]]);
  const queue = [from];
  for (const c of queue) {
    const d = dist.get(key(c.x, c.y)) + 1;
    for (const dir of DIR_LIST) {
      const n = step(c, dir);
      if (dist.has(key(n.x, n.y)) || !ok(n.x, n.y, d)) continue;
      dist.set(key(n.x, n.y), d);
      queue.push(n);
    }
  }
  return dist;
}
