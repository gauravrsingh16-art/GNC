import { sfx } from '../../../lib/sound';
import type { Troll } from '../types';

export const screenFlip: Troll = {
  id: 'screen-flip',
  name: 'Screen Flip',
  description: 'Turns the whole maze upside down for 4 seconds.',
  trigger: 'onTimer',
  chance: 0.6,
  cooldownMs: 0,
  oncePerLevel: true,
  durationMs: 4000,
  lines: ['Have you tried it upside down?', 'Gravity is on a short break'],
  canApply: ({ scene }) => scene.nearestEnemyDist() >= 6,
  apply({ scene }) {
    scene.rotateView(180);
  },
  revert({ scene }) {
    sfx.flip();
    scene.rotateView(0);
  },
};
