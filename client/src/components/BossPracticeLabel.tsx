import { Crown } from 'lucide-react';

export function BossPracticeLabel() {
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-md border border-[#ff5d73] bg-panel px-3 py-2 text-xs" data-testid="boss-practice">
      <Crown size={16} className="text-[#ff5d73]" />
      <span className="font-semibold">BOSS PRACTICE: not saved</span>
    </div>
  );
}
