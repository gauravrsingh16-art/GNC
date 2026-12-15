export const TILE = 32;
export const COLS = 21;
export const ROWS = 15;
export const WALL_HEIGHT = 8; // px of front face drawn at the bottom of a raised wall
export const RENDER_SCALE = 2; // draw at 2x so the canvas stays sharp when scaled up

export const COLORS = {
  bg: 0x0b0d12,
  wall: 0x24314a,
  fakeWall: 0x293752,
  wallLine: 0x4a6390,
  wallFront: 0x141c2c, // the wall color in shade
  bossWall: 0x7a1d2b,
  bossFakeWall: 0x842536,
  bossWallFront: 0x4a0f18,
  bossWallLine: 0xb5404f,
  floorCrack: 0x7a1420,
  danger: 0xff3b30,
  flame: 0xff8a1f,
  amber: 0xfbbf24,
  gem: 0xffd97a,
  enemy: [0xff6154, 0xe5484d, 0xff8a65],
  speed: 0x7dd3fc,
  ink: 0x0b0d12,
  white: 0xf5f7fb,
};
