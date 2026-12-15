import { useState } from 'react';
import { Check, Crown } from 'lucide-react';
import type { Period } from '../../../shared/types';
import { EmptyState } from '../components/EmptyState';
import { api, useLoad } from '../lib/api';
import { settings } from '../lib/settings';

const tabs: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'all', label: 'All time' },
];

export default function Leaderboard() {
  const [period, setPeriod] = useState<Period>('all');
  const { data, error } = useLoad(() => api.leaderboard(period), [period]);
  return (
    <div className="page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <div className="flex gap-1 rounded-md border border-line p-1" role="group" aria-label="Period">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-pressed={period === t.id}
              data-sound="tab"
              onClick={() => setPeriod(t.id)}
              className={`h-8 rounded px-3 text-sm ${period === t.id ? 'bg-amber font-semibold text-ink' : 'text-mute hover:text-slate-100'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="card mt-6 min-h-64 overflow-x-auto">
        {error && <p className="p-6 text-coral">{error}</p>}
        {!data && !error && <p className="p-6 text-mute">Loading scores</p>}
        {data?.length === 0 && (
          <EmptyState title={period === 'all' ? 'No games yet. Be the first on the board.' : `No games ${period === 'today' ? 'today' : 'this week'} yet.`}>
            Finish a run and your score is saved here automatically.
          </EmptyState>
        )}
        {data?.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="text-mute">
              <tr className="border-b border-line">
                {['Rank', 'Player', 'Score', 'Level', 'Won', 'Times trolled'].map((h, i) => (
                  <th key={h} className={`whitespace-nowrap px-4 py-3 font-medium ${i > 1 ? 'text-right' : ''}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {data.map((r) => {
                const me = r.username === settings.username;
                return (
                  <tr key={r.sessionId} className={`border-b border-line last:border-0 ${me ? 'bg-amber/10 text-amber' : ''}`}>
                    <td className="px-4 py-3">{r.rank}</td>
                    <td className="px-4 py-3">
                      {r.username}
                      {r.beatBoss && <Crown size={16} className="ml-2 inline align-[-2px] text-amber" aria-label="Beat the Troll King" />}
                      {me && <span className="ml-2 font-sans text-xs">(you)</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{r.score}</td>
                    <td className="px-4 py-3 text-right">{r.levelReached}</td>
                    <td className="px-4 py-3 text-right">{r.won ? <Check size={16} className="ml-auto" aria-label="Won" /> : 'No'}</td>
                    <td className="px-4 py-3 text-right text-troll">{r.timesTrolled}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
