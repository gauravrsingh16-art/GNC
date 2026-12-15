import { sfx } from '../../../lib/sound';
import type { Troll } from '../types';

export const fakeWin: Troll = {
  id: 'fake-win',
  name: 'Fake Win',
  description: 'Celebrates your victory, then puts one more coin in the maze.',
  trigger: 'onNearWin',
  chance: 1,
  cooldownMs: 0,
  oncePerLevel: true,
  priority: true,
  lines: ['We counted again. One coin left', 'Victory has been postponed'],
  canApply: (_ctx, p) => p?.remaining === 0,
  apply({ scene }) {
    scene.frozen = true;
    scene.showOverlay({ kind: 'win', title: 'You Win', sub: 'Every item collected. Flawless work.' });
    scene.after(1700, () => {
      sfx.recordScratch();
      scene.showOverlay({ kind: 'win', title: 'Just kidding', sub: 'There is one more coin out there.' });
      const spot =
        scene.randomTile((p) => scene.distToPlayer(p) >= 8 && scene.distToPlayer(p) < 99) ??
        scene.randomTile((p) => scene.distToPlayer(p) >= 2);
      scene.addItem('coin', spot, { counts: true });
    });
    scene.after(3100, () => {
      scene.showOverlay(null);
      scene.frozen = false;
      scene.grantInvulnerability(1000);
    });
  },
};
