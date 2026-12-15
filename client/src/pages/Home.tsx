import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, Crown, Play } from 'lucide-react';
import { AutoplayLabel } from '../components/AutoplayLabel';
import { DodgingButton } from '../components/DodgingButton';
import { isAutoplay } from '../game/autoplay';
import { trollName } from '../game/trolls/registry';
import { api, useLoad } from '../lib/api';
import { settings } from '../lib/settings';
import Home3D from '../components/home3d/Home3D';

const controls: [string, string][] = [
  ['Arrows or WASD', 'Move. Press early to queue the next turn'],
  ['Esc or P', 'Pause'],
  ['Coin', '10 points'],
  ['Power gem', '50 points. One per level is lying'],
  ['Blue boost', 'Boosts somebody'],
];

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState(settings.username);
  const [error, setError] = useState('');
  const stats = useLoad(api.globalStats, []);
  const demo = isAutoplay(useLocation().search);

  // AI demo: show Home for a moment, then let the bot start. Esc cancels.
  useEffect(() => {
    if (!demo) return;
    const timer = setTimeout(() => navigate('/play?autoplay=1'), 2500);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && navigate('/', { replace: true });
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [demo]);

  const start = async () => {
    try {
      const player = await api.player(name.trim());
      settings.username = player.username;
      navigate('/play');
    } catch (e: any) {
      setError(e.message);
    }
  };

  const s = stats.data;
  const strip: [string, string | number][] = s
    ? [
        ['Players', s.players],
        ['Games', s.games],
        ['Wins', s.wins],
        ['Boss defeats', s.bossDefeats],
        ['Top score', s.topScore],
        ['Players trolled', `${s.totalTrolls} ${s.totalTrolls === 1 ? 'time' : 'times'}`],
        ['Favorite trick', s.mostCommonTroll ? trollName(s.mostCommonTroll.trollId) : 'None yet'],
      ]
    : [];

  return (
    <div className="page flex flex-1 flex-col gap-12">
      {demo && <AutoplayLabel />}
      <div className="grid gap-12 pt-4 md:grid-cols-[1fr_1.1fr] md:pt-12 lg:grid-cols-[minmax(0,1fr)_520px]">
        <section>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Maze Chase:
            <br />
            <span className="text-troll">Troll Mode</span>
          </h1>
          <p className="mt-4 max-w-md text-slate-300">
            Clear three mazes while the enemies hunt you down, then beat the Troll King. The game will lie to you the whole way. It can
            always be won.
          </p>
          <form
            className="mt-8"
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <label htmlFor="username" className="text-sm text-mute">
              Username
            </label>
            <input
              id="username"
              value={name}
              maxLength={20}
              autoComplete="off"
              placeholder="2 to 20 letters or numbers"
              aria-invalid={!!error}
              aria-describedby="username-error"
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="mt-2 block h-12 w-full max-w-xs rounded-md border border-line bg-panel px-4 font-mono placeholder:text-sm placeholder:text-slate-500"
            />
            <p id="username-error" className="mt-2 min-h-5 text-sm text-coral">
              {error}
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <DodgingButton onClick={start}>
                <Play size={18} /> Play
              </DodgingButton>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  data-keep-clear
                  onClick={() => navigate('/?autoplay=1')}
                  className="inline-flex h-12 items-center gap-2 rounded-md border border-[#2d5bff] px-4 text-base font-medium text-[#7c9aff] transition-colors hover:bg-[#2d5bff]/10"
                >
                  <Bot size={18} /> Watch AI demo
                </button>
                <button
                  type="button"
                  data-keep-clear
                  onClick={() => navigate('/play?boss=1')}
                  className="inline-flex h-12 items-center gap-2 rounded-md border border-[#ff5d73] px-4 text-base font-medium text-[#ff5d73] transition-colors hover:bg-[#ff5d73]/10"
                >
                  <Crown size={18} /> Fight the boss
                </button>
              </div>
            </div>
            <p className="mt-3 text-sm text-mute">Watch the bot clear every level, or jump straight to the Troll King.</p>
          </form>
        </section>
        <div className="flex min-w-0 flex-col gap-8">
          <Home3D />
          <section className="self-start">
          <h2 className="text-lg font-semibold">How to play</h2>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {controls.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[136px_1fr] gap-4 py-3 text-sm">
                <dt className="font-mono text-amber">{k}</dt>
                <dd className="text-slate-300">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-mute">3 lives. Getting caught costs one. Look closely at the walls.</p>
          </section>
        </div>
      </div>
      <section aria-label="Global stats" className="mt-auto">
        {stats.error && <p className="text-sm text-mute">Stats unavailable. {stats.error}</p>}
        {s?.games === 0 && <p className="mb-4 text-sm text-slate-300">No games yet. Be the first on the board.</p>}
        <dl className="grid min-h-[72px] grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-6 sm:grid-cols-4 lg:grid-cols-7">
          {strip.map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-mute">{k}</dt>
              <dd className={`mt-1 font-mono font-semibold tabular-nums ${k === 'Players trolled' ? 'text-troll' : ''}`}>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
