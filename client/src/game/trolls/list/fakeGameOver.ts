import { sfx } from '../../../lib/sound';
import type { Troll } from '../types';

export const fakeGameOver: Troll = {
  id: 'fake-game-over',
  name: 'Fake Game Over',
  description: 'Declares the game over while you still have lives.',
  trigger: 'onDeath',
  chance: 0.5,
  cooldownMs: 10000,
  lines: ['Nope, you still have lives', 'Reports of your death were exaggerated'],
  canApply: ({ scene }) => scene.lives > 0,
  apply({ scene }) {
    scene.frozen = true;
    scene.showOverlay({ kind: 'lose', title: 'Game Over', sub: 'You are out of lives.' });
    scene.after(1500, () => {
      sfx.recordScratch();
      scene.showOverlay({ kind: 'lose', title: 'Nope, you still have lives', sub: 'Back to work.' });
    });
    scene.after(2500, () => {
      sfx.respawn();
      scene.showOverlay(null);
      scene.frozen = false;
      scene.grantInvulnerability(1500);
    });
  },
};
