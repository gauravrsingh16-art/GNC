import { settings } from './settings';

let ac: AudioContext | null = null;

function ctx() {
  if (!settings.sound) return null;
  // Browsers only allow audio after a user gesture; creating it earlier logs a warning.
  if (!ac) {
    if (!(navigator as any).userActivation?.hasBeenActive) return null;
    ac = new AudioContext();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; to?: number; delay?: number; vol?: number } = {}) {
  const c = ctx();
  if (!c) return;
  const { type = 'square', to, delay = 0, vol = 0.05 } = opts;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  coin: () => tone(880, 0.07, { to: 1180, vol: 0.03 }),
  gem: () => {
    tone(660, 0.1);
    tone(990, 0.16, { delay: 0.08 });
  },
  hurt: () => tone(320, 0.4, { type: 'sawtooth', to: 70, vol: 0.07 }),
  bump: () => tone(140, 0.12, { type: 'triangle', to: 70, vol: 0.14 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { delay: i * 0.11 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, { delay: i * 0.18, type: 'triangle', vol: 0.1 })),
  // The "wah wah" of disappointment.
  troll: () => {
    tone(330, 0.24, { type: 'sawtooth', to: 290, vol: 0.05 });
    tone(290, 0.45, { type: 'sawtooth', to: 190, delay: 0.26, vol: 0.05 });
  },
};
