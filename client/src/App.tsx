import { lazy, Suspense, useEffect, useRef } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen, Gamepad2, Settings as Cog, Trophy, User } from 'lucide-react';
import { SoundButton } from './components/SoundButton';
import { TrollToast } from './components/TrollToast';
import { music } from './lib/music';
import { sfx } from './lib/sound';
import Home from './pages/Home';
import Leaderboard from './pages/Leaderboard';
import Settings from './pages/Settings';
import RouteMetadata from './components/branding/RouteMetadata';
import NotFound from './pages/NotFound';

// Phaser and recharts are heavy, so these pages load on demand.
const Play = lazy(() => import('./pages/Play'));
const Profile = lazy(() => import('./pages/Profile'));
const Trollpedia = lazy(() => import('./pages/Trollpedia'));

const links = [
  { to: '/', label: 'Home', icon: Gamepad2 },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/trollpedia', label: 'Trollpedia', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Cog },
];

export default function App() {
  const { pathname } = useLocation();
  const lastPath = useRef(pathname);
  // Menu music everywhere except in a run, where the game picks the track.
  useEffect(() => {
    if (pathname !== '/play') music.play('menu');
    if (pathname !== lastPath.current) sfx.page();
    lastPath.current = pathname;
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <RouteMetadata />
      <header className="border-b border-line">
        <nav className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4" aria-label="Main">
          <span className="mr-auto hidden font-mono text-sm font-semibold sm:block">Maze Chase</span>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              aria-label={label}
              className={({ isActive }) =>
                `flex h-10 items-center gap-2 rounded-md px-3 text-sm transition-colors ${
                  isActive ? 'bg-panel text-amber' : 'text-mute hover:text-slate-100'
                }`
              }
            >
              <Icon size={16} />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}
          <SoundButton />
        </nav>
      </header>
      <main className="flex flex-1 flex-col">
        <Suspense fallback={<p className="page text-mute">Loading page</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/play" element={<Play />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/trollpedia" element={<Trollpedia />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <TrollToast />
    </div>
  );
}
