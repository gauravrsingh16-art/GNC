import type { Troll } from '../types';

// Behaviour lives in components/DodgingButton.tsx; that component fires this entry through fireUiTroll.
export const movingPlayButton: Troll = {
  id: 'moving-play-button',
  name: 'Moving Play Button',
  description: 'The Play button dodges your cursor twice before it gives in.',
  trigger: 'onUI',
  chance: 1,
  cooldownMs: 0,
  lines: ['The button is shy', 'So close. Try again'],
  apply() {},
};
