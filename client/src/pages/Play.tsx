import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { MAX_LEVEL, type LevelDTO } from '../../../shared/types';
import { LEVELS } from '../../../shared/levels';
import { AutoplayLabel } from '../components/AutoplayLabel';
import { BossBar } from '../components/BossBar';
import { BossPracticeLabel } from '../components/BossPracticeLabel';
import { DPad } from '../components/DPad';
import { FakeLoading } from '../components/FakeLoading';
import { HudBar } from '../components/HudBar';
import { PauseMenu } from '../components/PauseMenu';
import { Results } from '../components/Results';
import { isAutoplay } from '../game/autoplay';
import { BOSS_LEVEL } from '../game/boss';
import { createGame } from '../game/createGame';
import { bus, type Hud, type Overlay, type RunEnd } from '../game/events';
import { takeTrollLog } from '../game/trolls/trollLog';
import { api } from '../lib/api';
import { settings } from '../lib/settings';

type Phase = 'loading' | 'playing' | 'levelComplete';
const EMPTY_HUD: Hud = { score: 0, lives: 3, level: 1, collected: 0, total: 0, timeSec: 0, bossHp: null };

// The server's levels are the real ones. The bundled copy keeps the game playable if the API is down.
const loadLevels = (): Promise<LevelDTO[]> =>
  api.levels().then(
    (l) => (l.length ? l : LEVELS.map((x) => ({ ...x, id: x.number }))),
    () => LEVELS.map((x) => ({ ...x, id: x.number })),
  );

export default function Play() {
  const [run, setRun] = useState(0);
  const [end, setEnd] = useState<(RunEnd & { trolls: string[] }) | null>(null);
  const [params, setParams] = useSearchParams();
  const demo = isAutoplay(params.toString());
  const bossPractice = !demo && params.get('boss') === '1'; // straight to the boss, not saved
  const tookOver = useRef(false);
  if (!settings.username && !demo && !bossPractice) return <Navigate to="/" replace />;
  if (end) {
    return (
      <Results
        {...end}
        demo={demo}
        onAgain={() => {
          // Someone who took control wants to play, not watch again.
          if (tookOver.current) setParams({}, { replace: true });
          tookOver.current = false;
          setEnd(null);
          setRun(run + 1);
        }}
      />
    );
  }
  return <GameView key={run} autoplay={demo} bossPractice={bossPractice} onTakeOver={() => (tookOver.current = true)} onEnd={(end) => setEnd({ ...end, trolls: takeTrollLog() })} />;
}

interface GameViewProps {
  autoplay: boolean;
  bossPractice: boolean;
  onTakeOver: () => void;
  onEnd: (r: RunEnd) => void;
}

function GameView({ autoplay, bossPractice, onTakeOver, onEnd }: GameViewProps) {
  const [watching, setWatching] = useState(autoplay);
  const host = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [loaded, setLoaded] = useState(false);
  const [level, setLevel] = useState(bossPractice ? MAX_LEVEL + 1 : 1);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let game: ReturnType<typeof createGame> | null = null;
    let live = true;
    const offs = [
      bus.on('scene:ready', () => setReady(true)),
      bus.on('hud', setHud),
      bus.on('overlay', setOverlay),
      bus.on('paused', setPaused),
      bus.on('autoplay:stopped', () => {
        setWatching(false);
        onTakeOver();
      }),
      bus.on('level:complete', () => setPhase('levelComplete')),
      bus.on('game:end', (r) => setTimeout(() => live && onEnd(r), r.result.won ? 300 : 700)),
    ];
    loadLevels().then((levels) => {
      if (live) game = createGame(host.current, [...levels, BOSS_LEVEL], autoplay, autoplay || bossPractice);
    });
    // A demo on a second screen should keep playing when it loses focus.
    const onBlur = () => bus.emit('cmd:pause');
    if (!autoplay) window.addEventListener('blur', onBlur);
    return () => {
      live = false;
      window.removeEventListener('blur', onBlur);
      offs.forEach((off) => off());
      game?.destroy(true);
    };
  }, []);

  // Start only when both the loading screen and the scene are done.
  useEffect(() => {
    if (phase !== 'loading' || !loaded || !ready) return;
    setPhase('playing');
    bus.emit('cmd:startLevel', level);
  }, [phase, loaded, ready, level]);

  const next = () => {
    setLevel(level + 1);
    setLoaded(false);
    setPhase('loading');
  };
  useEffect(() => {
    if (!watching || phase !== 'levelComplete') return;
    const timer = setTimeout(next, 1800);
    return () => clearTimeout(timer);
  }, [watching, phase]);

  const quit = () => {
    takeTrollLog(); // an abandoned run is not saved
    navigate('/');
  };

  return (
    <div className="mx-auto flex w-full flex-col px-2" style={{ maxWidth: `max(336px, calc((100dvh - ${hud.bossHp === null ? 144 : 248}px) * 1.4))` }}>
      {watching && <AutoplayLabel />}
      {bossPractice && <BossPracticeLabel />}
      <HudBar hud={hud} canPause={phase === 'playing'} onPause={() => bus.emit('cmd:pause')} />
      {hud.bossHp !== null && <BossBar hp={hud.bossHp} />}
      <div className="relative w-full overflow-hidden rounded-md border border-line" style={{ aspectRatio: '672 / 480' }}>
        <div ref={host} className="absolute inset-0" />
        {overlay && phase === 'playing' && <OverlayCard overlay={overlay} />}
        {paused && <PauseMenu onResume={() => bus.emit('cmd:resume')} onQuit={quit} />}
        {phase === 'levelComplete' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-ink/85">
            <h2 className="text-3xl font-bold text-amber">Level Complete</h2>
            <p className="font-mono text-mute">Score {hud.score}</p>
            <button className="btn-primary mt-4" onClick={next} autoFocus>
              {level < MAX_LEVEL ? `Start level ${level + 1}` : 'Face the Troll King'} <ArrowRight size={16} />
            </button>
          </div>
        )}
        {phase === 'loading' && !loaded && <FakeLoading key={level} level={level} onDone={() => setLoaded(true)} />}
      </div>
      {hud.bossHp !== null && <p className="py-2 text-center text-sm text-mute">Boss defeated = victory</p>}
      <DPad />
    </div>
  );
}

const overlayColor = { intro: 'text-slate-100', win: 'text-amber', lose: 'text-coral' };

function OverlayCard({ overlay }: { overlay: Overlay }) {
  return (
    <div
      data-testid="overlay"
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 px-4 text-center ${
        overlay.kind === 'intro' ? 'bg-ink/60' : 'bg-ink/90'
      }`}
    >
      <h2 className={`text-4xl font-bold ${overlayColor[overlay.kind]}`}>{overlay.title}</h2>
      <p className="text-slate-300">{overlay.sub}</p>
    </div>
  );
}
