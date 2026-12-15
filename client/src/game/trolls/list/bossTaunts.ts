import type { Troll } from '../types';

const TAUNTS = ['Nice try', 'Is that all?', 'I wrote the rules'];

export const bossTaunts: Troll = {
  id: 'boss-taunts',
  name: 'Boss Taunts',
  description: 'The Troll King comments on your performance every 10 seconds.',
  trigger: 'onLevelStart',
  chance: 1,
  cooldownMs: 0,
  armsOnly: true, // counts once per fight, not once per taunt
  lines: ['He will not stop talking', 'Do not let him get to you'],
  canApply: ({ scene }) => !!scene.boss,
  apply({ scene, reveal }) {
    let count = 0;
    const speak = () => {
      if (scene.frozen) return scene.after(1000, speak);
      scene.boss.say(TAUNTS[count % TAUNTS.length]);
      if (count++ === 0) reveal('boss-taunts');
      scene.after(10000, speak);
    };
    scene.after(7000, speak);
  },
};
