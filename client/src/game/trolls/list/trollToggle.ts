import type { Troll } from '../types';

// Behaviour lives in pages/Settings.tsx; that component fires this entry through fireUiTroll.
export const trollToggle: Troll = {
  id: 'troll-toggle',
  name: 'Troll Mode Toggle',
  description: 'The switch that disables Troll Mode switches itself back on.',
  trigger: 'onUI',
  chance: 1,
  cooldownMs: 0,
  lines: ['Nice try'],
  apply() {},
};
