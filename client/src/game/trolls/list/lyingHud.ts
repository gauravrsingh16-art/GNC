import type { Troll } from '../types';

export const lyingHud: Troll = {
  id: 'lying-hud',
  name: 'Lying HUD',
  description: 'The HUD briefly shows 1 life or a draining score, then corrects itself.',
  trigger: 'onTimer',
  chance: 0.6,
  cooldownMs: 20000,
  durationMs: 2000,
  lines: ['Those numbers looked better before', 'The HUD is having a bad day'],
  canApply: ({ scene }) => scene.lives > 1 || scene.score >= 100,
  apply({ scene }) {
    if (scene.lives > 1 && (scene.score < 100 || Math.random() < 0.5)) {
      scene.setHudLie({ lives: 1 });
      return;
    }
    for (let i = 1; i <= 15; i++) {
      scene.trollAfter(i * 110, () => scene.setHudLie({ score: Math.round((scene.score * (1 - i / 16)) / 10) * 10 }));
    }
  },
  revert({ scene }) {
    scene.cancelTrollTimers();
    scene.setHudLie(null);
  },
};
