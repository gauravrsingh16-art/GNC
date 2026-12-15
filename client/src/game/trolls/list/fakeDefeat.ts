import { sfx } from '../../../lib/sound';
import type { Troll } from '../types';

export const fakeDefeat: Troll = {
  id: 'fake-defeat',
  name: 'Fake Boss Defeat',
  description: 'The Troll King falls, you win, and then he gets back up with 10 percent health.',
  trigger: 'onNearWin',
  chance: 1,
  cooldownMs: 0,
  oncePerLevel: true,
  priority: true,
  armsOnly: true, // the toast waits for the reveal, or it would spoil the trick
  lines: ['Kings do not fall on the first try', 'Check his pulse next time'],
  canApply: ({ scene }, p) => !!scene.boss && p?.boss === true,
  apply({ scene, reveal }) {
    scene.playVictory();
    scene.after(900, () => scene.showOverlay({ kind: 'win', title: 'YOU WIN', sub: 'The Troll King has fallen.' }));
    scene.after(2700, () => {
      sfx.recordScratch();
      scene.showOverlay({ kind: 'intro', title: 'Did you really think it was that easy?', sub: 'One more core to go' });
      scene.boss.revive(10);
      reveal('fake-defeat');
    });
    scene.after(4500, () => {
      scene.showOverlay(null);
      scene.total++;
      scene.spawnCore();
      scene.frozen = false;
      scene.grantInvulnerability(1500);
    });
  },
};
