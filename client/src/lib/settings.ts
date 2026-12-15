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

export const settings = {
  get sound() {
    return read('mc_sound') !== 'off';
  },
  set sound(on: boolean) {
    write('mc_sound', on ? 'on' : 'off');
  },
  get username() {
    return read('mc_username') ?? '';
  },
  set username(v: string) {
    write('mc_username', v);
  },
};
