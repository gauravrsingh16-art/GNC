import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { trollName } from '../game/trolls/registry';
import { api, fmtDate, fmtTime, useLoad } from '../lib/api';
import { settings } from '../lib/settings';

const axis = { stroke: '#262c3a', tick: { fill: '#98a2b5', fontSize: 12 }, tickLine: false };
const tip = {
  contentStyle: { background: '#12151d', border: '1px solid #262c3a', borderRadius: 6, fontSize: 13 },
  labelStyle: { color: '#98a2b5' },
  itemStyle: { color: '#f1f5f9' },
  isAnimationActive: false,
};

export default function Profile() {
  const { data, error } = useLoad(async () => {
    if (!settings.username) return null;
    const player = await api.player(settings.username);
    const [stats, history] = await Promise.all([api.playerStats(player.id), api.history(player.id)]);
    return { stats, history };
  }, []);

  if (!settings.username) {
    return (
      <div className="page">
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="mt-4 text-mute">Pick a username on the Home page and your runs will show up here.</p>
        <Link to="/" className="btn mt-4">Go to Home</Link>
      </div>
    );
  }
  if (error) return <p className="page text-coral">{error}</p>;
  if (!data) return <p className="page text-mute">Loading profile</p>;

  const { stats, history } = data;
  const cards: [string, string | number][] = [
    ['Games', stats.games],
    ['Best score', stats.bestScore],
    ['Wins', stats.wins],
    ['Highest level', stats.highestLevel],
    ['Times trolled', stats.totalTrolled],
    ['Boss defeats', stats.bossDefeats],
    ['Best boss time', stats.bestBossTimeSec === null ? 'None' : fmtTime(stats.bestBossTimeSec)],
  ];
  const scores = [...history].reverse().map((h, i) => ({ run: i + 1, score: h.score, date: fmtDate(h.createdAt) }));
  const trolls = stats.trollCounts.slice(0, 8).map((t) => ({ name: trollName(t.trollId), count: t.count }));

  return (
    <div className="page">
      <h1 className="text-3xl font-bold">{stats.player.username}</h1>
      <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {cards.map(([k, v]) => (
          <div key={k} className="card p-4">
            <dt className="text-sm text-mute">{k}</dt>
            <dd className={`mt-1 font-mono text-2xl font-bold tabular-nums ${k === 'Times trolled' ? 'text-troll' : ''}`}>{v}</dd>
          </div>
        ))}
      </dl>
      {history.length === 0 ? (
        <div className="card mt-4">
          <EmptyState title="No games yet">Your score chart and most common trolls appear after your first run.</EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section className="card p-4">
              <h2 className="mb-4 font-semibold">Score over time</h2>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={scores} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke="#1d2230" vertical={false} />
                  <XAxis dataKey="run" {...axis} />
                  <YAxis {...axis} axisLine={false} />
                  <Tooltip {...tip} labelFormatter={(run) => `Run ${run}, ${scores[Number(run) - 1]?.date}`} />
                  <Line dataKey="score" name="Score" stroke="#fbbf24" strokeWidth={2} dot={{ r: 3, fill: '#fbbf24' }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </section>
            <section className="card p-4">
              <h2 className="mb-4 font-semibold">Most trolled by</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={trolls} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#1d2230" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} {...axis} />
                  <YAxis type="category" dataKey="name" width={152} interval={0} {...axis} axisLine={false} />
                  <Tooltip {...tip} cursor={{ fill: '#1d2230' }} />
                  <Bar dataKey="count" name="Times" fill="#b6f82f" barSize={14} radius={[0, 3, 3, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </section>
          </div>
          <section className="card mt-4 overflow-x-auto">
            <h2 className="p-4 font-semibold">Recent games</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-mute">
                <tr className="border-y border-line">
                  {['Date', 'Result', 'Score', 'Level', 'Time', 'Trolled'].map((h, i) => (
                    <th key={h} className={`px-4 py-2 font-medium ${i > 1 ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {history.slice(0, 10).map((h) => (
                  <tr key={h.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-4 py-2">{fmtDate(h.createdAt)}</td>
                    <td className={`px-4 py-2 ${h.won ? 'text-amber' : 'text-coral'}`}>{h.won ? 'Won' : 'Lost'}</td>
                    <td className="px-4 py-2 text-right">{h.score}</td>
                    <td className="px-4 py-2 text-right">{h.levelReached}</td>
                    <td className="px-4 py-2 text-right">{fmtTime(h.durationSec)}</td>
                    <td className="px-4 py-2 text-right text-troll">{h.timesTrolled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
