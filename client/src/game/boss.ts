import type { LevelDTO } from '../../../shared/types';

// The final stage. It lives only in the client: saved runs still report level 3, and a win means the boss was beaten.
export const BOSS_CORES = 4;
export const BOSS_MIN_LIVES = 2;

export const BOSS_LEVEL: LevelDTO = {
  id: -1,
  number: 4,
  name: 'THE TROLL KING',
  enemyCount: 1,
  enemySpeed: 4.62, // the player moves at 6.6
  layout: [
    '#####################',
    '#                   #',
    '#  ##  #  #  #  ##  #',
    '#                   #',
    '#    #    #    #    #',
    '#                   #',
    '# ##   ##   ##   ## #',
    '#         E         #',
    '# ##   ##   ##   ## #',
    '#                   #',
    '#    #    #    #    #',
    '#                   #',
    '#  ##  #  #  #  ##  #',
    '#         P         #',
    '#####################',
  ].join('\n'),
};
