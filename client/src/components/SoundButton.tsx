import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { setMuted, subscribeAudio } from '../lib/audio';
import { settings } from '../lib/settings';
import { sfx } from '../lib/sound';

const read = () => ({ muted: settings.muted, music: settings.musicVolume, effects: settings.effectsVolume });

// Keeps the speaker button and the Settings page in step.
export function useAudioSettings() {
  const [value, setValue] = useState(read);
  useEffect(() => subscribeAudio(() => setValue(read())), []);
  return value;
}

export function SoundButton() {
  const { muted } = useAudioSettings();
  const Icon = muted ? VolumeX : Volume2;
  return (
    <button
      type="button"
      data-sound="toggle"
      aria-label={muted ? 'Turn sound on' : 'Mute sound'}
      title={muted ? 'Sound is off' : 'Sound is on'}
      onClick={(e) => {
        setMuted(!muted);
        sfx.toggle(); // heard when turning sound on
        if (e.detail > 0) e.currentTarget.blur(); // keep the keyboard on the game
      }}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors ${muted ? 'text-coral' : 'text-mute hover:text-slate-100'}`}
    >
      <Icon size={18} />
    </button>
  );
}
