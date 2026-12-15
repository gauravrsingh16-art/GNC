import type { Troll } from '../types';

export const invisibleWall: Troll = {
  id: 'invisible-wall',
  name: 'Invisible Wall',
  description: 'One floor tile stops you dead. Bump it once and it shows itself and lets you pass.',
  trigger: 'onLevelStart',
  chance: 1,
  cooldownMs: 0,
  armsOnly: true,
  lines: ['Mind the wall you could not see', 'Bonk. That was always there'],
  apply({ scene, reveal }) {
    const spot = scene.randomTile((p) => scene.distToPlayer(p) >= 4);
    if (!spot) return;
    scene.setBlocker(spot, () => {
      // Never springs while an enemy is close, so it cannot cause a death.
      if (scene.nearestEnemyDist() < 7) return false;
      scene.clearBlocker(spot);
      scene.markTile(spot);
      scene.stunPlayer(350);
      reveal('invisible-wall');
      return true;
    });
  },
};
