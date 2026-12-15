const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* storage unavailable: settings last for this visit only */
  }
};

const percent = (k: string, fallback: number) => {
  const saved = read(k);
  const v = Number(saved);
  return saved !== null && v >= 0 && v <= 100 ? v : fallback;
};

export const settings = {
  // Sound is on unless it was muted. The speaker button shows that state on every page.
  get muted() {
    return read('mc_muted') === 'yes';
  },
  set muted(on: boolean) {
    write('mc_muted', on ? 'yes' : 'no');
  },
  get musicVolume() {
    return percent('mc_music', 40);
  },
  set musicVolume(v: number) {
    write('mc_music', String(v));
  },
  get effectsVolume() {
    return percent('mc_effects', 70);
  },
  set effectsVolume(v: number) {
    write('mc_effects', String(v));
  },
  get username() {
    return read('mc_username') ?? '';
  },
  set username(v: string) {
    write('mc_username', v);
  },
};
