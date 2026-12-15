import { sfx } from '../../../lib/sound';
import type { Troll } from '../types';

export const sleepingEnemy: Troll = {
  id: 'sleeping-enemy',
  name: 'Sleeping Enemy',
  description: 'An enemy naps for 3 seconds, then sprints at double speed for 2.',
  trigger: 'onTimer',
  chance: 0.6,
  cooldownMs: 16000,
  durationMs: 5000,
  lines: ['Shh. It is sleeping. Probably', 'Nap time. Enjoy it while it lasts'],
  // Needs some distance so the sprint can be outrun with the 3 second head start.
  canApply: ({ scene }) => scene.nearestEnemyDist() >= 4,
  apply({ scene }) {
    const enemy = scene.nearestEnemy();
    enemy.asleep = true;
    if (scene.boss) sfx.bossStunned();
    scene.trollAfter(3000, () => {
      sfx.alert();
      enemy.asleep = false;
      enemy.speedMul = 2;
    });
  },
  revert({ scene }) {
    scene.cancelTrollTimers();
    scene.enemies.forEach((e) => {
      e.asleep = false;
      e.speedMul = 1;
    });
  },
};
