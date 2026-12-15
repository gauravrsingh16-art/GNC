import type { Troll } from '../types';

// Behaviour lives in components/FakeLoading.tsx; that component fires this entry through fireUiTroll.
export const fakeLoading: Troll = {
  id: 'fake-loading',
  name: 'Fake Loading Screen',
  description: 'Loading stalls at 99 percent for no reason at all.',
  trigger: 'onUI',
  chance: 1,
  cooldownMs: 0,
  lines: ['There was nothing to load', 'The last 1 percent is the hardest'],
  apply() {},
};
