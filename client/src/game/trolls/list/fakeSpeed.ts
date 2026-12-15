import { music } from '../../../lib/music';
import type { Troll } from '../types';

export const fakeSpeed: Troll = {
  id: 'fake-speed',
  name: 'Fake Speed Boost',
  description: 'A glowing boost that speeds up the enemies instead of you for 5 seconds.',
  trigger: 'onPickup',
  chance: 1,
  cooldownMs: 0,
  durationMs: 5000,
  lines: ['Speed boost delivered. To them', 'You read the label wrong. Run'],
  setup({ scene }) {
    // Appears on already cleared floor so it never hides a coin. Not needed to finish the level.
    scene.after(10000, () => {
      const spot = scene.randomTile((p) => !scene.itemAt(p.x, p.y) && scene.distToPlayer(p) >= 4);
      if (spot) scene.addItem('speed', spot, { counts: false, trollId: 'fake-speed' });
    });
  },
  canApply: (_ctx, item) => item?.trollId === 'fake-speed',
  apply({ scene }) {
    music.holdLift(true);
    scene.enemyBoost = true; // capped just below player speed, so it is always survivable
  },
  revert({ scene }) {
    music.holdLift(false);
    scene.enemyBoost = false;
  },
};
