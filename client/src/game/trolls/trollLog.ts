import { bus } from '../events';
import { sfx } from '../../lib/sound';
import type { Troll } from './types';

// Every troll fired since the last saved session, from the game and from React UI alike.
let fired: string[] = [];

export function recordTroll(troll: Troll) {
  fired.push(troll.id);
  sfx.troll(troll.id);
  bus.emit('troll:fired', {
    id: troll.id,
    name: troll.name,
    line: troll.lines[Math.floor(Math.random() * troll.lines.length)],
  });
}

export const takeTrollLog = () => {
  const out = fired;
  fired = [];
  return out;
};
