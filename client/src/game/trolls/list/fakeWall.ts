import type { Troll } from '../types';

export const fakeWall: Troll = {
  id: 'fake-wall',
  name: 'Fake Wall',
  description: 'Some walls are a slightly different shade. You can walk through those.',
  trigger: 'onLevelStart',
  chance: 1,
  cooldownMs: 0,
  armsOnly: true,
  lines: ['That wall was more of a suggestion', 'Walls are a social construct'],
  apply({ scene, reveal }) {
    let revealed = false;
    for (const spot of scene.shortcutWalls().slice(0, 3)) {
      scene.openWall(spot, () => {
        if (revealed) return;
        revealed = true;
        reveal('fake-wall');
      });
    }
  },
};
