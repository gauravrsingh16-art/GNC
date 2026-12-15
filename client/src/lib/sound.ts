import { ac, canPlay, group, noise, tone } from './audio';
import { music } from './music';

// Wraps a sound so it stays silent when audio is off and never repeats within `gap` seconds.
function sound<A extends unknown[]>(gap: number, play: (...args: A) => void) {
  let last = -1;
  return (...args: A) => {
    if (!canPlay()) return;
    if (last >= 0 && ac.currentTime - last < gap) return;
    last = ac.currentTime;
    play(...args);
  };
}

const notes = (freqs: number[], step: number, d: number, v: number, type: OscillatorType = 'triangle', at = 0) =>
  freqs.forEach((f, i) => tone(f, { d, v, type, at: at + i * step }));

const COIN_SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
let coinRun = 0;
let lastCoin = -1;
let warning: { cut(): void } | null = null;

// A muted trombone: each note sags.
const wah = (at = 0) => {
  tone(311, { to: 285, d: 0.2, v: 0.14, type: 'sawtooth', lp: 800, at, attack: 0.04 });
  tone(262, { to: 196, d: 0.38, v: 0.14, type: 'sawtooth', lp: 700, at: at + 0.2, attack: 0.04 });
};
const boing = (f: number, v: number, at = 0) => {
  tone(f, { to: f * 2.1, d: 0.09, v, type: 'sine', at });
  tone(f * 2.1, { to: f * 0.8, d: 0.2, v, type: 'sine', at: at + 0.08 });
};
const sour = (at: number) => {
  tone(659, { to: 311, d: 0.42, v: 0.1, type: 'square', lp: 1100, at });
  tone(698, { to: 294, d: 0.42, v: 0.08, type: 'square', lp: 1100, at });
};
const flip = () => noise(300, { to: 2200, d: 0.42, v: 0.36, q: 1.5, attack: 0.16 });

// One sound per troll. A troll without an entry gets the "wah wah", so a new one is never silent.
const TROLL_SOUNDS: Record<string, () => void> = {
  // Starts like a real gem, then turns sour.
  'fake-gem': () => {
    notes([659, 831, 988], 0.055, 0.14, 0.12);
    sour(0.2);
  },
  'decoy-core': () => {
    tone(196, { to: 784, d: 0.22, v: 0.12, type: 'sawtooth', lp: 1800 });
    sour(0.22);
  },
  'fake-speed': () => {
    tone(330, { to: 1320, d: 0.22, v: 0.1 });
    tone(1320, { to: 165, d: 0.4, v: 0.1, at: 0.22 });
  },
  'runaway-coin': () => notes([1047, 1319, 1047, 1319, 1568, 1976], 0.06, 0.06, 0.08),
  // These two sound completely real until the record scratch in their own files.
  'fake-win': () => music.jingle('victory'),
  'fake-game-over': () => music.jingle('gameOver'),
  'fake-defeat': () => wah(0.35),
  'fake-wall': () => wah(0.25),
  'invisible-wall': () => wah(0.2),
  // Two snores.
  'sleeping-enemy': () => [0, 0.5].forEach((at) => noise(180, { to: 420, d: 0.42, v: 0.8, q: 3, at, attack: 0.2 })),
  'screen-flip': flip,
  'lying-hud': () => [880, 415, 988, 370, 740].forEach((f, i) => tone(f, { d: 0.05, v: 0.06, type: 'square', lp: 1800, at: i * 0.06 })),
  'moving-play-button': () => boing(240, 0.16),
  'pause-swap': () => {
    boing(220, 0.13);
    boing(300, 0.13, 0.14);
  },
  'troll-toggle': () => [392, 330, 440, 392, 330].forEach((f, i) => tone(f, { d: 0.13, v: 0.1, at: i * 0.13 })),
};

export const sfx = {
  // ---------- Player ----------
  step: sound(0.1, () => noise(900, { d: 0.03, v: 0.035, q: 1.5 })),
  // The pitch climbs while coins are collected in a row.
  coin: sound(0.04, () => {
    coinRun = ac.currentTime - lastCoin < 0.5 ? coinRun + 1 : 0;
    lastCoin = ac.currentTime;
    const top = COIN_SCALE.length - 1;
    const f = COIN_SCALE[coinRun <= top ? coinRun : top - (coinRun % 3)];
    tone(f, { d: 0.07, v: 0.1 });
    tone(f * 1.5, { d: 0.1, v: 0.07, at: 0.045 });
  }),
  gem: sound(0.1, () => notes([659, 831, 988, 1319], 0.055, 0.16, 0.12)),
  core: sound(0.1, () => {
    tone(196, { to: 784, d: 0.28, v: 0.12, type: 'sawtooth', lp: 1800 });
    notes([784, 988, 1175], 0.06, 0.2, 0.1, 'triangle', 0.2);
  }),
  bump: sound(0.3, () => tone(130, { to: 70, d: 0.09, v: 0.14, type: 'sine' })),
  hurt: sound(0.2, () => {
    tone(440, { to: 110, d: 0.4, v: 0.16, type: 'square', lp: 1400 });
    noise(500, { d: 0.2, v: 0.14 });
  }),
  blink: sound(0.1, () => tone(1175, { d: 0.035, v: 0.03, type: 'sine' })),
  respawn: sound(0.3, () => notes([392, 523, 659], 0.07, 0.14, 0.09, 'triangle', 0.3)),

  // ---------- Enemies ----------
  alert: sound(0.5, () => notes([587, 880], 0.08, 0.1, 0.06, 'square')),
  // closeness runs from 0 (far) to 1 (right behind you)
  heartbeat: sound(0.2, (closeness: number) => {
    const v = 0.12 + 0.14 * closeness;
    tone(72, { to: 48, d: 0.11, v, type: 'sine' });
    tone(62, { to: 42, d: 0.13, v: v * 0.75, type: 'sine', at: 0.13 });
  }),
  enemyHome: sound(0.3, () => tone(700, { to: 180, d: 0.3, v: 0.06, type: 'sine', at: 0.1 })),

  // ---------- Boss ----------
  siren: sound(1, () => {
    for (let i = 0; i < 2; i++) {
      tone(392, { to: 622, d: 0.3, v: 0.11, type: 'sawtooth', lp: 1300, at: i * 0.5, attack: 0.05 });
      tone(622, { to: 392, d: 0.28, v: 0.11, type: 'sawtooth', lp: 1300, at: i * 0.5 + 0.22, attack: 0.05 });
    }
  }),
  roar: sound(0.3, (at: number) => {
    tone(150, { to: 48, d: 0.75, v: 0.2, type: 'sawtooth', lp: 520, at, attack: 0.08 });
    tone(97, { to: 40, d: 0.8, v: 0.2, type: 'square', lp: 380, at, attack: 0.08 });
    noise(420, { to: 140, d: 0.7, v: 0.26, at, attack: 0.08 });
  }),
  bossHit: sound(0.1, () => {
    tone(330, { to: 90, d: 0.22, v: 0.2, type: 'square', lp: 1200 });
    noise(1200, { to: 300, d: 0.16, v: 0.2 });
  }),
  bossStunned: sound(0.5, () =>
    [880, 740, 880, 740, 622].forEach((f, i) => tone(f, { to: f * 0.92, d: 0.12, v: 0.07, type: 'sine', at: i * 0.11 })),
  ),
  fireball: sound(0.1, () => {
    noise(400, { to: 1500, d: 0.28, v: 0.22, attack: 0.04 });
    tone(220, { to: 110, d: 0.24, v: 0.12 });
  }),
  fireballHit: sound(0.08, () => {
    noise(900, { to: 200, d: 0.2, v: 0.2 });
    tone(110, { to: 55, d: 0.16, v: 0.16, type: 'sine' });
  }),
  // Beeps that speed up through the 1.2s warning.
  slamWarning: sound(0.5, () => {
    const g = group();
    warning = g;
    [0, 0.28, 0.52, 0.72, 0.88, 1, 1.1].forEach((at, i) =>
      tone(523 + i * 22, { d: 0.07, v: 0.1, type: 'square', lp: 1700, at, out: g.out }),
    );
  }),
  cancelSlamWarning() {
    warning?.cut();
    warning = null;
  },
  slam: sound(0.2, () => {
    tone(130, { to: 32, d: 0.6, v: 0.42, type: 'sine' });
    noise(700, { to: 90, d: 0.5, v: 0.3, filter: 'lowpass' });
  }),
  // Mumbled blips, more of them for a longer line.
  taunt: sound(0.3, (text: string) => {
    const count = Math.min(7, Math.ceil(text.length / 2.5));
    for (let i = 0; i < count; i++) tone(165 + Math.random() * 90, { d: 0.06, v: 0.12, type: 'square', lp: 900, at: i * 0.075 });
  }),
  explosion: sound(0.5, () => {
    for (let i = 0; i < 4; i++) {
      noise(900, { to: 80, d: 0.45, v: 0.24, filter: 'lowpass', at: i * 0.15 });
      tone(120 - i * 12, { to: 34, d: 0.4, v: 0.24, type: 'sine', at: i * 0.15 });
    }
  }),

  // ---------- Trolls ----------
  troll: sound(0.1, (id: string) => (TROLL_SOUNDS[id] ?? wah)()),
  // Cuts the jingle dead.
  recordScratch: sound(0.3, () => {
    music.cutJingle();
    noise(700, { to: 3200, d: 0.12, v: 0.26, q: 3 });
    noise(3000, { to: 450, d: 0.2, v: 0.28, q: 3, at: 0.11 });
  }),
  shimmer: sound(0.2, () => notes([1047, 1319, 1568, 2093], 0.035, 0.22, 0.045, 'sine')),
  thud: sound(0.2, () => {
    tone(170, { to: 50, d: 0.18, v: 0.32, type: 'sine' });
    noise(300, { d: 0.07, v: 0.2 });
  }),
  flip: sound(0.2, flip),

  // ---------- Interface ----------
  hover: sound(0.05, () => tone(740, { d: 0.03, v: 0.035, type: 'sine' })),
  click: sound(0.05, () => {
    tone(523, { d: 0.05, v: 0.09 });
    tone(784, { d: 0.06, v: 0.07, at: 0.03 });
  }),
  toggle: sound(0.05, () => {
    tone(392, { d: 0.05, v: 0.1, type: 'square', lp: 1500 });
    tone(587, { d: 0.07, v: 0.09, type: 'square', lp: 1500, at: 0.06 });
  }),
  flipCard: sound(0.05, () => {
    noise(1200, { to: 3200, d: 0.13, v: 0.12, attack: 0.05 });
    tone(440, { to: 660, d: 0.08, v: 0.06, at: 0.08 });
  }),
  tab: sound(0.05, () => notes([659, 880], 0.04, 0.06, 0.08)),
  boing: sound(0.2, () => boing(180, 0.2)),
  page: sound(0.15, () => noise(500, { to: 1600, d: 0.24, v: 0.14, attack: 0.1 })),
};

const UI_SOUNDS = { click: sfx.click, toggle: sfx.toggle, flip: sfx.flipCard, tab: sfx.tab, none: () => undefined };

// Hover and click sounds for every button and link. A data-sound attribute picks another entry of UI_SOUNDS.
export function installUiSounds() {
  const control = (e: Event) => (e.target as Element).closest?.<HTMLElement>('button:not(:disabled), a[href]') ?? null;
  let over: HTMLElement | null = null;
  document.addEventListener('pointerover', (e) => {
    const el = control(e);
    if (el && el !== over && e.pointerType === 'mouse') sfx.hover();
    over = el;
  });
  document.addEventListener('click', (e) => {
    const el = control(e);
    if (el) UI_SOUNDS[el.dataset.sound ?? 'click']?.();
  }, { capture: true });
}
