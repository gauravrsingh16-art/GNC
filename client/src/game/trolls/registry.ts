import type { Troll } from './types';
import { recordTroll } from './trollLog';
import { fakeGem } from './list/fakeGem';
import { fakeSpeed } from './list/fakeSpeed';
import { runawayCoin } from './list/runawayCoin';
import { fakeWin } from './list/fakeWin';
import { fakeWall } from './list/fakeWall';
import { invisibleWall } from './list/invisibleWall';
import { sleepingEnemy } from './list/sleepingEnemy';
import { screenFlip } from './list/screenFlip';
import { lyingHud } from './list/lyingHud';
import { fakeGameOver } from './list/fakeGameOver';
import { movingPlayButton } from './list/movingPlayButton';
import { pauseSwap } from './list/pauseSwap';
import { fakeLoading } from './list/fakeLoading';
import { trollToggle } from './list/trollToggle';
import { fakeDefeat } from './list/fakeDefeat';
import { decoyCore } from './list/decoyCore';
import { bossTaunts } from './list/bossTaunts';

// To add a troll: create one file in ./list and add it here.
export const TROLLS: Troll[] = [
  fakeGem,
  fakeSpeed,
  runawayCoin,
  fakeWin,
  fakeWall,
  invisibleWall,
  sleepingEnemy,
  screenFlip,
  lyingHud,
  fakeGameOver,
  movingPlayButton,
  pauseSwap,
  fakeLoading,
  trollToggle,
  fakeDefeat,
  decoyCore,
  bossTaunts,
];

export const trollName = (id: string) => TROLLS.find((t) => t.id === id)?.name ?? id;

// React components call this when one of their tricks lands.
export const fireUiTroll = (id: string) => {
  const troll = TROLLS.find((t) => t.id === id);
  if (troll) recordTroll(troll);
};
