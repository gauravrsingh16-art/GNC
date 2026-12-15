export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Pt {
  x: number;
  y: number;
}

export const DIRS: Record<Dir, Pt> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
export const DIR_LIST: Dir[] = ['up', 'left', 'down', 'right'];
export const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export const key = (x: number, y: number) => `${x},${y}`;

// Breadth-first distances from a tile over every passable tile. Unreachable tiles are absent.
export function bfs(from: Pt, passable: (x: number, y: number) => boolean): Map<string, number> {
  const dist = new Map<string, number>([[key(from.x, from.y), 0]]);
  const queue: Pt[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    const d = dist.get(key(c.x, c.y)) + 1;
    for (const dir of DIR_LIST) {
      const x = c.x + DIRS[dir].x;
      const y = c.y + DIRS[dir].y;
      const k = key(x, y);
      if (!dist.has(k) && passable(x, y)) {
        dist.set(k, d);
        queue.push({ x, y });
      }
    }
  }
  return dist;
}

export interface ParsedLevel {
  walls: boolean[][];
  coins: Pt[];
  gems: Pt[];
  player: Pt;
  enemies: Pt[];
}

export function parseLayout(layout: string): ParsedLevel {
  const out: ParsedLevel = { walls: [], coins: [], gems: [], player: { x: 1, y: 1 }, enemies: [] };
  layout.split('\n').forEach((row, y) => {
    out.walls.push([...row].map((c) => c === '#'));
    [...row].forEach((c, x) => {
      if (c === '.') out.coins.push({ x, y });
      if (c === 'o') out.gems.push({ x, y });
      if (c === 'P') out.player = { x, y };
      if (c === 'E') out.enemies.push({ x, y });
    });
  });
  return out;
}

// Tile-to-tile mover. (tx,ty) is the tile being left, (nx,ny) the tile being entered, t is progress 0..1.
export class Mover {
  tx = 0;
  ty = 0;
  nx = 0;
  ny = 0;
  t = 0;
  moving = false;
  dir: Dir | null = null;

  place(p: Pt) {
    this.tx = this.nx = p.x;
    this.ty = this.ny = p.y;
    this.t = 0;
    this.moving = false;
    this.dir = null;
  }

  // Tile the mover mostly occupies.
  get tile(): Pt {
    return this.moving && this.t > 0.5 ? { x: this.nx, y: this.ny } : { x: this.tx, y: this.ty };
  }

  get pos(): Pt {
    return { x: this.tx + (this.nx - this.tx) * this.t, y: this.ty + (this.ny - this.ty) * this.t };
  }

  reverse() {
    if (!this.moving) return;
    [this.tx, this.nx] = [this.nx, this.tx];
    [this.ty, this.ny] = [this.ny, this.ty];
    this.t = 1 - this.t;
    this.dir = OPPOSITE[this.dir];
  }

  // Advance by `tiles`. onArrive may return false to stop processing (for example, level ended).
  advance(tiles: number, choose: () => Dir | null, onArrive: () => boolean | void) {
    for (let guard = 0; guard < 8 && tiles > 0; guard++) {
      if (!this.moving) {
        const d = choose();
        if (!d) return;
        this.dir = d;
        this.nx = this.tx + DIRS[d].x;
        this.ny = this.ty + DIRS[d].y;
        this.t = 0;
        this.moving = true;
      }
      const need = 1 - this.t;
      if (tiles < need) {
        this.t += tiles;
        return;
      }
      tiles -= need;
      this.tx = this.nx;
      this.ty = this.ny;
      this.t = 0;
      this.moving = false;
      if (onArrive() === false) return;
    }
  }
}
