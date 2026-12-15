import { ac, canPlay, duck, group, hz, noise, tone, whenUnlocked } from './audio';

// Chiptune loops, written one bar per string.
// lead and bass: 8 eighth notes per bar, '.' holds the note before it, 'x' is a rest.
// drums: 16 sixteenth notes per bar. k kick, s snare, h hat, '.' nothing.
interface Track {
  bpm: number;
  key?: number; // semitones up
  lead: string[];
  bass: string[];
  drums: string[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadVol: number;
  bassVol: number;
  drumVol: number;
  arp?: number; // volume of a fast arpeggio on top
}

const MENU: Track = {
  bpm: 92,
  lead: [
    'E5 . G5 . E5 . D5 .', 'C5 . . E5 D5 . . .', 'C5 . D5 . F5 . E5 .', 'D5 . . B4 G4 . . .',
    'E5 . G5 . A5 . G5 .', 'E5 . . C5 D5 . . .', 'F5 . E5 . D5 . B4 .', 'C5 . . . x . . .',
  ],
  bass: [
    'C3 . G3 . E3 . G3 .', 'A2 . E3 . C3 . E3 .', 'F2 . C3 . A2 . C3 .', 'G2 . D3 . B2 . D3 .',
    'C3 . G3 . E3 . G3 .', 'A2 . E3 . C3 . E3 .', 'F2 . C3 . G2 . D3 .', 'C3 . G3 . C3 . . .',
  ],
  drums: ['k...h...k...h...'],
  leadWave: 'triangle',
  bassWave: 'triangle',
  leadVol: 0.13,
  bassVol: 0.13,
  drumVol: 0.25,
};

const LEVEL: Track = {
  bpm: 126,
  lead: [
    'C5 E5 G5 E5 A5 . G5 .', 'E5 . C5 D5 E5 . x .', 'F5 A5 C6 A5 G5 . E5 .', 'D5 . E5 D5 B4 . G4 .',
    'C5 E5 G5 E5 A5 . G5 .', 'C6 . B5 A5 G5 . E5 .', 'F5 . A5 G5 F5 E5 D5 .', 'C5 . G4 . C5 . x .',
  ],
  bass: [
    'C3 C3 G3 C3 C3 C3 G3 C3', 'A2 A2 E3 A2 A2 A2 E3 A2', 'F2 F2 C3 F2 F2 F2 C3 F2', 'G2 G2 D3 G2 G2 G2 D3 G2',
    'C3 C3 G3 C3 C3 C3 G3 C3', 'A2 A2 E3 A2 A2 A2 E3 A2', 'F2 F2 C3 F2 G2 G2 D3 G2', 'C3 C3 G3 C3 C3 G2 A2 B2',
  ],
  drums: ['k.h.s.h.k.h.s.h.', 'k.h.s.h.k.k.s.hh'],
  leadWave: 'square',
  bassWave: 'triangle',
  leadVol: 0.055,
  bassVol: 0.15,
  drumVol: 0.4,
};

const BOSS: Track = {
  bpm: 146,
  lead: [
    'A4 . A4 C5 B4 . G#4 .', 'A4 . C5 E5 D#5 . E5 .', 'F5 . E5 D5 C5 . B4 .', 'G#4 . B4 . E5 . . .',
    'A5 . G#5 A5 E5 . C5 .', 'D5 . F5 E5 D5 . C5 .', 'B4 C5 D5 F5 E5 . D#5 .', 'E5 . G#4 . A4 . x .',
  ],
  bass: [
    'A2 A2 A2 A2 A2 A2 C3 B2', 'A2 A2 A2 A2 A2 A2 G2 G#2', 'F2 F2 F2 F2 F2 F2 A2 G2', 'E2 E2 E2 E2 E2 E2 G#2 B2',
    'A2 A2 A2 A2 A2 A2 C3 B2', 'D3 D3 D3 D3 D3 D3 C3 B2', 'F2 F2 F2 F2 E2 E2 E2 E2', 'E2 E2 G#2 B2 A2 A2 A2 A2',
  ],
  drums: ['k.h.s.hkk.h.s.h.', 'k.h.s.hkk.k.s.ss'],
  leadWave: 'square',
  bassWave: 'sawtooth',
  leadVol: 0.05,
  bassVol: 0.17,
  drumVol: 0.7,
};

const TRACKS: Record<'menu' | 'level1' | 'level2' | 'level3' | 'boss' | 'bossFinal', Track> = {
  menu: MENU,
  level1: LEVEL,
  level2: { ...LEVEL, bpm: 136, key: 2 },
  level3: { ...LEVEL, bpm: 146, key: 4, arp: 0.022 },
  boss: BOSS,
  bossFinal: { ...BOSS, bpm: 170, arp: 0.025 },
};
export type TrackName = keyof typeof TRACKS;

const AHEAD = 0.18; // seconds of music scheduled in advance
const FADE = 0.7;

interface Playing {
  name: TrackName;
  track: Track;
  out: GainNode;
  step: number; // sixteenths since the start
  next: number; // when that step sounds
  stopAt: number;
}

let wanted: TrackName | null = null;
let playing: Playing[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let paused = false;
let liftUntil = 0; // performance.now() time
let liftHeld = false;
let jingle: { cut(): void } | null = null;
let jingleTimer: ReturnType<typeof setTimeout>;

const applyDuck = () => ac && duck.gain.setTargetAtTime((paused ? 0.3 : 1) * (jingle ? 0.05 : 1), ac.currentTime, 0.06);

function playStep(p: Playing) {
  const { track, step, out } = p;
  const bar = Math.floor(step / 16) % track.lead.length;
  const at = Math.max(0, p.next - ac.currentTime);
  const eighth = 30 / track.bpm;
  const lifted = liftHeld || performance.now() < liftUntil;
  const pitch = 2 ** (((track.key ?? 0) + (lifted ? 2 : 0)) / 12);

  if (step % 2 === 0) {
    const i = (step % 16) / 2;
    const line = (bars: string[], type: OscillatorType, v: number, lp: number) => {
      const notes = bars[bar].split(' ');
      if (notes[i] === '.' || notes[i] === 'x') return;
      let length = 1;
      while (notes[i + length] === '.') length++;
      tone(hz(notes[i]) * pitch, { d: length * eighth * 0.95, v, at, type, lp, out });
    };
    line(track.lead, track.leadWave, track.leadVol, 2200);
    line(track.bass, track.bassWave, track.bassVol, 700);
  }
  if (track.arp) {
    const root = hz(track.bass[bar].split(' ')[0]) * 4 * pitch;
    tone(root * [1, 1.5, 2, 1.5][step % 4], { d: 0.07, v: track.arp, at, type: 'square', lp: 2600, out });
  }
  const hit = track.drums[bar % track.drums.length][step % 16];
  const v = track.drumVol;
  if (hit === 'k') tone(140, { to: 42, d: 0.16, v: 0.42 * v, at, type: 'sine', out });
  if (hit === 's') noise(1700, { d: 0.11, v: 0.24 * v, at, q: 0.7, out });
  if (hit === 'h') noise(7000, { d: 0.035, v: 0.1 * v, at, filter: 'highpass', out });
}

function tick() {
  const now = ac.currentTime;
  for (const p of playing) {
    if (p.next < now - 0.05) p.next = now + 0.02; // the tab was asleep, carry on from here
    while (p.next < now + AHEAD && p.next < p.stopAt) {
      playStep(p);
      p.step++;
      p.next += 15 / p.track.bpm;
    }
  }
  playing = playing.filter((p) => {
    const alive = now < p.stopAt;
    if (!alive) p.out.disconnect();
    return alive;
  });
}

// Fades the current track out while the wanted one fades in.
function crossfade() {
  const now = ac.currentTime;
  for (const p of playing) {
    if (p.stopAt !== Infinity) continue;
    p.stopAt = now + FADE;
    p.out.gain.cancelScheduledValues(now);
    p.out.gain.setValueAtTime(p.out.gain.value, now);
    p.out.gain.linearRampToValueAtTime(0, now + FADE);
  }
  const out = ac.createGain();
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(1, now + FADE);
  out.connect(duck);
  playing.push({ name: wanted, track: TRACKS[wanted], out, step: 0, next: now + 0.05, stopAt: Infinity });
  timer ??= setInterval(tick, 40);
}

whenUnlocked(() => {
  applyDuck();
  if (wanted) crossfade();
});

// '.' holds the note before it. step is in seconds.
const JINGLES = {
  victory: { lead: 'G4 C5 E5 G5 . E5 G5 C6 . . A5 B5 C6 . . .', bass: 'C3 . . C3 . . G3 F3 . . G3 . C3 . . .', step: 0.125, type: 'square', v: 0.1 },
  gameOver: { lead: 'E5 . D#5 . D5 . C#5 . C5 . . . A4 . . .', bass: 'A3 . . . G#3 . . . G3 . . . A2 . . .', step: 0.12, type: 'triangle', v: 0.17 },
  levelComplete: { lead: 'C5 E5 G5 C6 . G5 C6 . .', bass: 'C3 . . E3 . G3 C3 . .', step: 0.1, type: 'square', v: 0.09 },
} as const;

const endJingle = () => {
  clearTimeout(jingleTimer);
  jingle = null;
  applyDuck();
};

export const music = {
  // Safe to call before the first click: the track starts as soon as the browser allows it.
  play(name: TrackName) {
    paused = false;
    liftHeld = false;
    liftUntil = 0;
    const same = wanted === name;
    wanted = name;
    if (!ac) return;
    applyDuck();
    if (!same) crossfade();
  },
  setPaused(on: boolean) {
    paused = on;
    applyDuck();
  },
  // Raises the pitch a little, for a set time or for as long as it is held.
  lift(ms: number) {
    liftUntil = performance.now() + ms;
  },
  holdLift(on: boolean) {
    liftHeld = on;
  },

  // Short tunes that push the music into the background while they play.
  jingle(name: keyof typeof JINGLES) {
    if (!canPlay()) return;
    jingle?.cut();
    const j = JINGLES[name];
    const g = group();
    const play = (line: string, type: OscillatorType, v: number) =>
      line.split(' ').forEach((n, i, notes) => {
        if (n === '.') return;
        let length = 1;
        while (notes[i + length] === '.') length++;
        tone(hz(n), { d: length * j.step * 1.15, v, at: i * j.step, type, out: g.out });
      });
    play(j.lead, j.type, j.v);
    play(j.bass, 'triangle', 0.16);
    jingle = g;
    applyDuck();
    clearTimeout(jingleTimer);
    jingleTimer = setTimeout(endJingle, j.lead.split(' ').length * j.step * 1000 + 150);
  },
  cutJingle() {
    if (!jingle) return;
    jingle.cut();
    endJingle();
  },
  get current() {
    return playing.find((p) => p.stopAt === Infinity)?.name ?? null;
  },
};
if (import.meta.env.DEV) (window as any).__music = music; // handle for browser testing
