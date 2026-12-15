import Phaser from 'phaser';
import type { LevelDTO } from '../../../shared/types';
import { GameScene } from './GameScene';
import { COLS, RENDER_SCALE, ROWS, TILE } from './theme';

export function createGame(parent: HTMLElement, levels: LevelDTO[], autoplay = false, practice = autoplay): Phaser.Game {
  const scene = new GameScene(levels);
  scene.autoplay = autoplay;
  scene.practice = practice; // demo and boss practice runs are never saved
  if (import.meta.env.DEV) (window as any).__scene = scene; // handle for browser testing
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: COLS * TILE * RENDER_SCALE,
    height: ROWS * TILE * RENDER_SCALE,
    backgroundColor: '#0b0d12',
    banner: false,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene,
  });
}
