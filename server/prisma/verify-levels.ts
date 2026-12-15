import { LEVELS } from '../../shared/levels';

// BFS check: every row is 21 wide, 15 rows, every non-wall tile reachable from P, enemy count matches.
let failed = false;
for (const lvl of LEVELS) {
  const rows = lvl.layout.split('\n');
  const errs: string[] = [];
  if (rows.length !== 15) errs.push(`rows=${rows.length}`);
  rows.forEach((r, i) => r.length !== 21 && errs.push(`row ${i} len=${r.length}`));
  let start: [number, number] | null = null;
  let floor = 0;
  let enemies = 0;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '#') floor++;
    if (c === 'P') start = [x, y];
    if (c === 'E') enemies++;
  }));
  if (!start) errs.push('no P');
  if (enemies !== lvl.enemyCount) errs.push(`enemies=${enemies} expected ${lvl.enemyCount}`);
  if (start) {
    const seen = new Set<string>([start.join(',')]);
    const q: [number, number][] = [start];
    while (q.length) {
      const [x, y] = q.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const k = `${nx},${ny}`;
        if (rows[ny]?.[nx] && rows[ny][nx] !== '#' && !seen.has(k)) { seen.add(k); q.push([nx, ny]); }
      }
    }
    if (seen.size !== floor) errs.push(`reachable ${seen.size}/${floor}`);
  }
  console.log(`Level ${lvl.number}: ${errs.length ? 'FAIL ' + errs.join('; ') : 'OK'}`);
  if (errs.length) failed = true;
}
process.exit(failed ? 1 : 0);
