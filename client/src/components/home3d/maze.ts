import { LEVELS } from '../../../../shared/levels';

export type Tile = readonly [column: number, row: number];

const level = LEVELS.find(({ number }) => number === 1)!;
export const rows = level.layout.split('\n');
export const mazeWidth = rows[0].length;
export const mazeDepth = rows.length;
export const levelName = level.name;
export const walls: Tile[] = [];
export const coins: Tile[] = [];
export const gems: Tile[] = [];
let spawn: Tile = [1, 1];

rows.forEach((row, z) => [...row].forEach((cell, x) => {
  if (cell === '#') walls.push([x, z]);
  if (cell === '.') coins.push([x, z]);
  if (cell === 'o') gems.push([x, z]);
  if (cell === 'P') spawn = [x, z];
}));

export function world([x, z]: Tile): [number, number] {
  return [x - (mazeWidth - 1) / 2, z - (mazeDepth - 1) / 2];
}

// Build each leg from the source layout; animation never cuts through a wall.
function shortestPath(start: Tile, finish: Tile): Tile[] {
  const key = ([x, z]: Tile) => `${x},${z}`;
  const queue: Tile[] = [start];
  const parents = new Map<string, Tile | null>([[key(start), null]]);
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (key(current) === key(finish)) {
      const path: Tile[] = [];
      for (let tile: Tile | null = current; tile; tile = parents.get(key(tile)) ?? null) path.push(tile);
      return path.reverse();
    }
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const next: Tile = [current[0] + dx, current[1] + dz];
      const cell = rows[next[1]]?.[next[0]];
      if (cell && cell !== '#' && !parents.has(key(next))) {
        parents.set(key(next), current);
        queue.push(next);
      }
    }
  }
  return [start];
}

const stops: Tile[] = [spawn, [5, 3], [19, 1], [19, 13], [1, 11], spawn];
export const route = stops.slice(1).flatMap((stop, index) => shortestPath(stops[index], stop).slice(0, -1)).map(world);

// Reuse the caller's output object instead of allocating every animation frame.
export function sampleRoute(distance: number, output: { x: number; z: number; heading: number }) {
  const wrapped = ((distance % route.length) + route.length) % route.length;
  const index = Math.floor(wrapped);
  const progress = wrapped - index;
  const from = route[index];
  const to = route[(index + 1) % route.length];
  output.x = from[0] + (to[0] - from[0]) * progress;
  output.z = from[1] + (to[1] - from[1]) * progress;
  output.heading = Math.atan2(to[0] - from[0], to[1] - from[1]);
}
