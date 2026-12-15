import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Play, Trophy } from 'lucide-react';

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center p-6 text-center">
      <Trophy size={28} className="text-amber" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-mute">{children}</p>
      <Link to="/" className="btn mt-6">
        <Play size={16} /> Play a game
      </Link>
    </div>
  );
}
