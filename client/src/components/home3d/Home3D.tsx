import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { coins, gems, levelName, mazeDepth, mazeWidth, rows } from './maze';

const MazeScene = lazy(() => import('./MazeScene'));

function StillPreview() {
  return (
    <svg viewBox={`-1 -1 ${mazeWidth + 2} ${mazeDepth + 2}`} className="h-full w-full p-10" aria-hidden="true">
      <rect x="-1" y="-1" width={mazeWidth + 2} height={mazeDepth + 2} rx="0.4" fill="#0c1529" />
      {rows.flatMap((row, z) => [...row].map((cell, x) => cell === '#' && (
        <rect key={`${x}-${z}`} x={x} y={z} width="0.9" height="0.9" rx="0.12" fill="#2d5bff" />
      )))}
      {coins.map(([x, z]) => <circle key={`${x}-${z}`} cx={x + 0.45} cy={z + 0.45} r="0.13" fill="#ffbf47" />)}
      {gems.map(([x, z]) => <path key={`${x}-${z}`} d={`M${x + 0.45},${z + 0.08}l.3,.37l-.3,.37l-.3,-.37z`} fill="#72efc4" />)}
      <rect x="1.08" y="1.08" width="0.74" height="0.74" rx="0.16" fill="#ffbf47" />
    </svg>
  );
}

class PreviewBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function Home3D() {
  const frame = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '80px' });
    if (frame.current) observer.observe(frame.current);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setTabVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!visible || ready) return;
    // Leave the first paint and username input independent of the WebGL bundle.
    const load = () => {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2');
      setSupported(!!context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
      setReady(true);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(load, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(load, 150);
    return () => clearTimeout(id);
  }, [visible, ready]);

  const moving = !paused && !reducedMotion;
  return (
    <figure ref={frame} className="relative isolate aspect-[26/19] w-full max-w-[520px] overflow-hidden rounded-md border border-[#1e2740] bg-[#080e1c]" aria-label={`Animated 3D preview of level 1: ${levelName}`}>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 pt-4 font-mono text-[10px] tracking-[0.16em]">
        <span className="flex items-center gap-2 text-slate-300"><span className="h-1.5 w-1.5 bg-[#72efc4]" />LIVE PREVIEW</span>
        <span className="text-slate-500">LEVEL 01</span>
      </div>
      <div className="absolute inset-0" aria-hidden="true">
        <PreviewBoundary fallback={<StillPreview />}>
          <Suspense fallback={<StillPreview />}>
            {ready && supported ? <MazeScene active={visible && tabVisible} moving={moving} onContextLost={() => setSupported(false)} /> : <StillPreview />}
          </Suspense>
        </PreviewBoundary>
      </div>
      <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-between bg-gradient-to-t from-[#080e1c] to-transparent px-5 pb-4 pt-8">
        <span className="font-mono text-[10px] tracking-[0.08em] text-slate-400">{levelName.toUpperCase()} <span className="mx-1 text-slate-600">/</span> STAY ONE STEP AHEAD</span>
        {ready && supported && !reducedMotion && (
          <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Play maze preview' : 'Pause maze preview'} aria-pressed={paused} className="pointer-events-auto ml-2 rounded-md border border-[#1e2740] bg-[#0c1529] px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-slate-500">
            {paused ? 'PLAY' : 'PAUSE'}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
