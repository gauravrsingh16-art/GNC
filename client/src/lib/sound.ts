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

// One soft note: quick fade in (no click), low-pass filter (no harsh edge), smooth fade out.
function tone(freq: number, dur: number, opts: { type?: OscillatorType; to?: number; delay?: number; vol?: number } = {}) {
  const c = ctx();
  if (!c) return;
  const { type = 'sine', to, delay = 0, vol = 0.05 } = opts;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  filter.type = 'lowpass';
  filter.frequency.value = 1600;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(filter).connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  coin: () => tone(784, 0.08, { to: 988, vol: 0.035 }),
  gem: () => {
    tone(659, 0.1, { vol: 0.05 });
    tone(988, 0.16, { delay: 0.07, vol: 0.05 });
  },
  hurt: () => tone(260, 0.28, { type: 'triangle', to: 90, vol: 0.09 }),
  bump: () => tone(150, 0.1, { to: 80, vol: 0.1 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { delay: i * 0.09, vol: 0.06 })),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.22, { delay: i * 0.14, type: 'triangle', vol: 0.06 })),
  fire: () => tone(300, 0.18, { type: 'triangle', to: 160, vol: 0.05 }),
  warn: () => [440, 440].forEach((f, i) => tone(f, 0.1, { delay: i * 0.16, vol: 0.06 })),
  slam: () => tone(120, 0.3, { to: 45, vol: 0.14 }),
  roar: () => tone(130, 0.45, { type: 'triangle', to: 60, vol: 0.12 }),
  // A quiet two-note "wah wah". Kept low because it plays more often than anything except coins.
  troll: () => {
    tone(311, 0.16, { type: 'triangle', to: 277, vol: 0.045 });
    tone(262, 0.28, { type: 'triangle', to: 196, delay: 0.17, vol: 0.045 });
  },
};
