import { useEffect, useRef, useState } from 'react';
import { fireUiTroll } from '../game/trolls/registry';
import { settings } from '../lib/settings';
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

export default function Settings() {
  const [sound, setSound] = useState(settings.sound);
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
          hint="Effects for coins, hits and tricks"
          on={sound}
          onChange={() => {
            settings.sound = !sound;
            setSound(!sound);
            if (!sound) sfx.coin();
          }}
        />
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
