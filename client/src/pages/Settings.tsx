import { useEffect, useRef, useState } from 'react';
import { useAudioSettings } from '../components/SoundButton';
import { fireUiTroll } from '../game/trolls/registry';
import { setMuted, setVolume } from '../lib/audio';
import { sfx } from '../lib/sound';

function Toggle({ id, label, hint, on, onChange }: { id: string; label: string; hint: string; on: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-6 p-4">
      <div>
        <div id={id} className="font-medium">{label}</div>
        <p className="mt-1 text-sm text-mute" aria-live="polite">{hint}</p>
      </div>
      <button
        role="switch"
        data-sound="toggle"
        aria-checked={on}
        aria-labelledby={id}
        onClick={onChange}
        className={`relative h-7 w-12 shrink-0 rounded-md border transition-colors ${on ? 'border-amber bg-amber' : 'border-slate-600 bg-ink'}`}
      >
        <span className={`absolute left-1 top-1 h-[18px] w-[18px] rounded-sm transition-transform ${on ? 'translate-x-5 bg-ink' : 'bg-slate-400'}`} />
      </button>
    </div>
  );
}

interface SliderProps {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  onDone?: () => void;
}

function Slider({ id, label, value, onChange, onDone }: SliderProps) {
  return (
    <div className="flex items-center justify-between gap-6 p-4">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerUp={onDone}
          onKeyUp={onDone}
          className="w-32 cursor-pointer accent-amber sm:w-48"
        />
        <span className="w-12 text-right font-mono text-sm tabular-nums text-mute">{value}%</span>
      </div>
    </div>
  );
}

export default function Settings() {
  const audio = useAudioSettings();
  const [disabled, setDisabled] = useState(false);
  const [caught, setCaught] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="page max-w-2xl">
      <h1 className="text-3xl font-bold">Settings</h1>
      <div className="card mt-6 divide-y divide-line">
        <Toggle
          id="sound"
          label="Sound"
          hint={audio.muted ? 'Everything is muted' : 'Music and effects are on'}
          on={!audio.muted}
          onChange={() => {
            setMuted(!audio.muted);
            sfx.toggle(); // heard when turning sound on
          }}
        />
        <Slider id="music" label="Music volume" value={audio.music} onChange={(v) => setVolume('music', v)} />
        <Slider id="effects" label="Effects volume" value={audio.effects} onChange={(v) => setVolume('effects', v)} onDone={sfx.gem} />
        <Toggle
          id="troll"
          label="Disable Troll Mode"
          hint={disabled ? 'Troll Mode disabled. Enjoy a normal game.' : caught ? 'Nice try. Troll Mode is back on.' : 'Play without any tricks'}
          on={disabled}
          onChange={() => {
            if (disabled) return;
            setDisabled(true);
            timer.current = setTimeout(() => {
              setDisabled(false);
              setCaught(true);
              fireUiTroll('troll-toggle');
            }, 1000);
          }}
        />
      </div>
    </div>
  );
}
