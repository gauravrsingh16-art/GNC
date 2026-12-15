import { useEffect, useState } from 'react';
import { bus, type TrollFired } from '../game/events';

// Shows the latest troll. Mounted once, so it works on every page.
export function TrollToast() {
  const [toast, setToast] = useState<(TrollFired & { n: number }) | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let n = 0;
    const off = bus.on('troll:fired', (t) => {
      clearTimeout(timer);
      setToast({ ...t, n: ++n });
      timer = setTimeout(() => setToast(null), 2800);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-2 z-50 mx-auto flex max-w-5xl justify-center px-4 lg:justify-start lg:pl-32">
      {toast && (
        <div key={toast.n} className="toast flex items-center gap-3 rounded-md border border-ink bg-troll px-4 py-2 text-ink">
          <span className="font-mono text-sm font-extrabold">TROLLED</span>
          <span className="text-sm font-medium">{toast.line}</span>
        </div>
      )}
    </div>
  );
}
