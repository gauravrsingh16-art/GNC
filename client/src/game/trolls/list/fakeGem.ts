import type { Troll } from '../types';

export const fakeGem: Troll = {
  id: 'fake-gem',
  name: 'Fake Power Gem',
  description: 'Looks exactly like a power gem. Reverses your controls for 5 seconds.',
  trigger: 'onPickup',
  chance: 1,
  cooldownMs: 0,
  durationMs: 5000,
  lines: ['Left is the new right', 'Great gem. Shame about your steering'],
  setup({ scene }) {
    const gems = scene.itemList().filter((i) => i.kind === 'gem');
    if (gems.length) gems[Math.floor(Math.random() * gems.length)].trollId = 'fake-gem';
  },
  canApply: (_ctx, item) => item?.trollId === 'fake-gem',
  apply({ scene }) {
    scene.controlsReversed = true;
  },
  revert({ scene }) {
    scene.controlsReversed = false;
  },
};
