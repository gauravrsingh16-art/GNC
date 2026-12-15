import type { Troll } from '../types';

export const decoyCore: Troll = {
  id: 'decoy-core',
  name: 'Decoy Core',
  description: 'One power core per boss fight is fake. It reverses your controls for 3 seconds.',
  trigger: 'onPickup',
  chance: 1,
  cooldownMs: 0,
  durationMs: 3000,
  priority: true,
  lines: ['That core was decorative', 'Wrong core. Right is left now'],
  setup({ scene }) {
    if (!scene.boss) return;
    // The real core is always on the field too, so the fight can never stall.
    scene.after(5000, () => {
      const spot = scene.randomTile((p) => !scene.itemAt(p.x, p.y) && scene.distToPlayer(p) >= 5);
      if (spot) scene.addItem('core', spot, { counts: false, trollId: 'decoy-core' });
    });
  },
  canApply: (_ctx, item) => item?.trollId === 'decoy-core',
  apply({ scene }) {
    scene.boss?.reset(); // no attack may land while the controls are reversed
    scene.controlsReversed = true;
  },
  revert({ scene }) {
    scene.controlsReversed = false;
  },
};
