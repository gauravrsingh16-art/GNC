import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { sfx } from '../lib/sound';

export default function NotFound() {
  const navigate = useNavigate();
  const dodged = useRef(false);
  const [moved, setMoved] = useState(false);
  useEffect(() => sfx.boing(), []);
  return (
    <section className="page flex flex-1 flex-col items-center justify-center py-16 text-center">
      <p className="font-mono text-xs tracking-[0.2em] text-amber">ERROR 404</p>
      <img src="/branding/lost-maze.svg" alt="A small maze with an amber dot at a dead end" width="208" height="144" className="my-8" />
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Level not found</h1>
      <p className="mt-4 max-w-sm text-sm leading-6 text-mute">You found a route even we did not put in the maze. A remarkable use of your time.</p>
      <div className="mt-8 flex h-24 w-full max-w-xs items-start justify-center">
        <button type="button" className="btn-primary" style={{ transform: moved ? 'translate(40px, 48px)' : undefined }} onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse' || dodged.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches || event.currentTarget === document.activeElement) return;
          dodged.current = true;
          setMoved(true);
          sfx.boing();
        }} onClick={() => navigate('/')}><ArrowLeft size={16} aria-hidden="true" /> Back to safety</button>
      </div>
      <p className="mt-2 min-h-5 text-xs text-mute" aria-live="polite">{moved ? 'All right. It will behave now.' : 'The exit is mostly trustworthy.'}</p>
    </section>
  );
}
