import { Bot } from 'lucide-react';

export function AutoplayLabel() {
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-md border border-amber bg-panel px-3 py-2 text-xs" data-testid="autoplay">
      <Bot size={16} className="text-amber" />
      <span className="font-semibold">AI DEMO: watching the bot play</span>
      <span className="text-mute">Esc to take control</span>
    </div>
  );
}
