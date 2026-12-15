import type { Troll } from '../types';

export const fakeGem: Troll = {
  id: 'fake-gem',
  name: 'Fake Power Gem',
  description: 'Looks exactly like a power gem. Reverses your controls for 5 seconds.',
  trigger: 'onPickup',
  chance: 1,
  cooldownMs: 0,
  durationMs: 5000,
  priority: true, // a fake gem always works, even if it has to cut another troll short
  lines: ['Left is the new right', 'Great gem. Shame about your steering'],
  setup({ scene }) {
    const gems = scene.itemList().filter((i) => i.kind === 'gem');
    // Level 1 uses the closest gem so every player meets this one early. Later levels pick at random.
    if (scene.levelIndex === 0) gems.sort((a, b) => scene.distToPlayer(a) - scene.distToPlayer(b));
    else gems.sort(() => Math.random() - 0.5);
    if (gems.length) gems[0].trollId = 'fake-gem';
  },
  canApply: (_ctx, item) => item?.trollId === 'fake-gem',
  apply({ scene }) {
    scene.controlsReversed = true;
  },
  revert({ scene }) {
    scene.controlsReversed = false;
  },
};
