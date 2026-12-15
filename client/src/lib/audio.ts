import { settings } from './settings';

// The shared audio engine: one AudioContext, a music bus, an effects bus and two tiny synth voices.
//
//   effects ------------> master -> limiter -> speakers
//   duck -> musicBus -----^
export let ac: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
export let duck: GainNode; // music plays in here. The pause menu and jingles turn it down
export let effects: GainNode;
let noiseBuffer: AudioBuffer;
let unlockedAt = 0;

const onUnlock: (() => void)[] = [];
export const whenUnlocked = (fn: () => void) => void (ac ? fn() : onUnlock.push(fn));

const listeners = new Set<() => void>();
export const subscribeAudio = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

// Slider percent to bus volume. The factors balance music against effects at the default 40 and 70.
const musicLevel = () => settings.musicVolume / 45;
const effectsLevel = () => settings.effectsVolume / 65;

function applyVolumes() {
  listeners.forEach((fn) => fn());
  if (!ac) return;
  const t = ac.currentTime;
  master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.02);
  musicBus.gain.setTargetAtTime(musicLevel(), t, 0.02);
  effects.gain.setTargetAtTime(effectsLevel(), t, 0.02);
}

export const setMuted = (on: boolean) => {
  settings.muted = on;
  applyVolumes();
};
export const setVolume = (kind: 'music' | 'effects', percent: number) => {
  if (kind === 'music') settings.musicVolume = percent;
  else settings.effectsVolume = percent;
  applyVolumes();
};

function build() {
  ac = new AudioContext();
  unlockedAt = performance.now();
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  master = ac.createGain();
  musicBus = ac.createGain();
  duck = ac.createGain();
  effects = ac.createGain();
  master.gain.value = settings.muted ? 0 : 1;
  musicBus.gain.value = musicLevel();
  effects.gain.value = effectsLevel();
  duck.connect(musicBus).connect(master);
  effects.connect(master);
  master.connect(limiter).connect(ac.destination);

  noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  if (import.meta.env.DEV) (window as any).__audio = { ac, musicBus, effects, limiter }; // handle for browser testing
}

// Browsers only allow audio after a click or key press, so every gesture makes sure it is running.
// Muting turns the volume to zero instead of skipping this step, so unmuting always works.
function unlock() {
  if ((navigator as any).userActivation?.hasBeenActive === false) return;
  const first = !ac;
  if (first) build();
  if (ac.state !== 'running') ac.resume();
  if (first) onUnlock.splice(0).forEach((fn) => fn());
}

export function installAudioUnlock() {
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true });
}

// False while the context is blocked, so sounds cannot pile up and all play at once later.
export const canPlay = () => !!ac && !settings.muted && (ac.state === 'running' || performance.now() - unlockedAt < 500);

interface Voice {
  d: number; // seconds
  v: number; // peak volume
  at?: number; // delay in seconds
  out?: AudioNode;
  attack?: number;
}

// Quick fade in (no click) and a smooth fade out.
function envelope({ d, v, at = 0, out = effects, attack = 0.006 }: Voice) {
  const t = ac.currentTime + at;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(v, t + Math.min(attack, d / 2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  gain.connect(out);
  return { t, gain };
}

// One note. The low-pass filter (lp) takes the harsh edge off square and saw waves.
export function tone(f: number, o: Voice & { type?: OscillatorType; to?: number; lp?: number }) {
  const { t, gain } = envelope(o);
  const osc = ac.createOscillator();
  const filter = ac.createBiquadFilter();
  osc.type = o.type ?? 'triangle';
  osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
  filter.type = 'lowpass';
  filter.frequency.value = o.lp ?? 2400;
  osc.connect(filter).connect(gain);
  osc.start(t);
  osc.stop(t + o.d + 0.02);
}

// Filtered noise: drums, whooshes, fire and booms.
export function noise(f: number, o: Voice & { to?: number; q?: number; filter?: BiquadFilterType }) {
  const { t, gain } = envelope(o);
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  src.buffer = noiseBuffer;
  src.loop = true;
  filter.type = o.filter ?? 'bandpass';
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(f, t);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
  src.connect(filter).connect(gain);
  src.start(t, Math.random() * 0.5);
  src.stop(t + o.d + 0.02);
}

// A group of sounds that can be cut off halfway.
export function group() {
  const gain = ac.createGain();
  gain.connect(effects);
  return {
    out: gain,
    cut() {
      gain.gain.setTargetAtTime(0, ac.currentTime, 0.012);
      setTimeout(() => gain.disconnect(), 200);
    },
  };
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// 'A4' -> 440, 'F#3' -> 185
export function hz(note: string) {
  const sharp = note[1] === '#' ? 1 : 0;
  return 440 * 2 ** ((SEMITONES[note[0]] + sharp - 9) / 12 + Number(note.slice(1 + sharp)) - 4);
}
