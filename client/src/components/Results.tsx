import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, RotateCcw, TriangleAlert, Trophy } from 'lucide-react';
import type { RunEnd } from '../game/events';
import { trollName } from '../game/trolls/registry';
import { api, fmtTime } from '../lib/api';
import { music } from '../lib/music';
import { settings } from '../lib/settings';

export const countTrolls = (ids: string[]) => {
  const counts = new Map<string, number>();
  ids.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]);
};

export function Results({ result, boss, practice, demo, trolls, onAgain }: RunEnd & { demo: boolean; trolls: string[]; onAgain: () => void }) {
  const [save, setSave] = useState<'saving' | 'saved' | string>('saving');

  const submit = async () => {
    setSave('saving');
    try {
      const player = await api.player(settings.username);
      await api.saveSession({ ...result, playerId: player.id, trollEvents: trolls });
      setSave('saved');
    } catch (e: any) {
      setSave(e.message);
    }
  };
  useEffect(() => {
    music.play('menu');
    if (!practice) submit();
  }, []);

  const rows: [string, string | number][] = [
    ['Score', result.score],
    ['Level reached', result.levelReached],
    ['Items collected', result.itemsCollected],
    ['Lives left', result.livesLeft],
    ['Time', fmtTime(result.durationSec)],
  ];
  return (
    <div className="page max-w-3xl" data-testid="results">
      <h1 className={`text-3xl font-bold ${result.won ? 'text-amber' : 'text-coral'}`}>{result.won ? 'YOU BEAT THE TROLL KING' : 'Game Over'}</h1>
      <p className="mt-2 text-mute">
        {result.won ? 'The maze is yours. This time we mean it.' : boss ? 'The Troll King caught you.' : `The chase ended on level ${result.levelReached}.`}
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <dl className="card divide-y divide-line px-4">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between py-2">
              <dt className="text-sm text-mute">{k}</dt>
              <dd className="font-mono font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <section className="card p-4">
          <h2 className="text-sm text-mute">
            Times trolled <span className="ml-2 font-mono text-lg font-bold text-troll">{trolls.length}</span>
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {countTrolls(trolls).map(([id, n]) => (
              <li key={id} className="flex justify-between">
                <span>{trollName(id)}</span>
                <span className="font-mono tabular-nums text-mute">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="mt-4 flex min-h-10 items-center gap-2 text-sm text-mute" role="status">
        {practice && (demo ? 'AI demo run. Not saved.' : 'Boss practice run. Not saved.')}
        {!practice && save === 'saving' && 'Saving your run'}
        {save === 'saved' && (
          <>
            <Check size={16} className="text-amber" /> Run saved for {settings.username}
          </>
        )}
        {save !== 'saving' && save !== 'saved' && (
          <>
            <TriangleAlert size={16} className="text-coral" /> Not saved: {save}
            <button className="btn ml-2 h-8" onClick={submit}>Try again</button>
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={onAgain}>
          <RotateCcw size={16} /> Play again
        </button>
        <Link className="btn" to="/leaderboard">
          <Trophy size={16} /> Leaderboard
        </Link>
      </div>
    </div>
  );
}
