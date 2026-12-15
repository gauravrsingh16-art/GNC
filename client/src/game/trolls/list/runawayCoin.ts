import type { Troll } from '../types';

export const runawayCoin: Troll = {
  id: 'runaway-coin',
  name: 'Runaway Coin',
  description: 'The last coin of the level runs away until you corner it.',
  trigger: 'onNearWin',
  chance: 1,
  cooldownMs: 0,
  oncePerLevel: true,
  priority: true,
  durationMs: Infinity,
  lines: ['The last coin has other plans', 'It saw you coming'],
  canApply: (_ctx, p) => p?.remaining === 1,
  apply({ scene, finish }) {
    const coin = scene.itemList().find((i) => i.counts);
    if (!coin) return finish('runaway-coin');
    scene.startFleeing(coin, () => finish('runaway-coin'));
  },
  revert({ scene }) {
    scene.stopFleeing();
  },
};
