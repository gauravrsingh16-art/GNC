import type { Troll } from '../types';

// Behaviour lives in components/PauseMenu.tsx; that component fires this entry through fireUiTroll.
export const pauseSwap: Troll = {
  id: 'pause-swap',
  name: 'Pause Menu Swap',
  description: 'Resume and Quit trade places the first time you hover.',
  trigger: 'onUI',
  chance: 1,
  cooldownMs: 0,
  lines: ['Resume is over there now', 'Read before you click'],
  apply() {},
};
