import { Play, Users, Shirt } from 'lucide-react';

interface TitleScreenProps {
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenCustomize: () => void;
  totalCoins: number;
  bestScore: number;
}

export function TitleScreen({
  onStart,
  onOpenMultiplayer,
  onOpenCustomize,
  totalCoins,
  bestScore,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 lg:p-10 pointer-events-none">
      {/* Upper sleek title lockup */}
      <div className="flex flex-col items-start max-w-xl mt-2 lg:mt-8 pointer-events-auto">
        <div className="text-[11px] lg:text-xs font-extrabold tracking-[0.22em] uppercase text-[#fde047] hud-text-stroke mb-1">
          C.K. Goyal School · 3D Escape Action
        </div>
        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[0.98] tracking-tight hud-text-stroke">
          FLYING STUDENT
        </h1>
        <div className="font-display text-xl sm:text-2xl lg:text-3xl font-semibold text-[#38bdf8] hud-text-stroke mt-0.5">
          TEACHER HUNT
        </div>

        {/* Clean Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 lg:gap-3 mt-5 lg:mt-7">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="btn-primary flex items-center gap-2 px-7 py-3 rounded-xl bg-[#f59e0b] text-[#0f172a] font-display text-lg font-bold cursor-pointer shadow-[0_6px_20px_rgba(245,158,11,0.38)]"
          >
            <Play className="w-5 h-5 fill-[#0f172a]" />
            PLAY
          </button>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="btn-primary flex items-center gap-2 px-5 py-3 rounded-xl hud-surface text-white font-display text-sm lg:text-base font-semibold cursor-pointer hover:bg-[#1e293b]"
          >
            <Users className="w-4 h-4 text-[#22c55e]" />
            Multiplayer
          </button>
          <button
            type="button"
            onClick={onOpenCustomize}
            className="btn-primary flex items-center gap-2 px-5 py-3 rounded-xl hud-surface text-white font-display text-sm lg:text-base font-semibold cursor-pointer hover:bg-[#1e293b]"
          >
            <Shirt className="w-4 h-4 text-[#38bdf8]" />
            Customize
          </button>
        </div>

        <div className="mt-3 text-xs lg:text-sm font-bold text-slate-100 hud-text-stroke flex items-center gap-2.5 font-hud-num">
          <span>{totalCoins} Coins</span>
          <span aria-hidden="true">·</span>
          <span>Best {bestScore}</span>
        </div>
      </div>

      {/* Bottom control hint */}
      <div className="flex items-center justify-center sm:justify-start">
        <p className="text-[11px] lg:text-xs font-semibold text-slate-100/95 hud-text-stroke">
          WASD Move · V Camera (1P/2P/3P) · Space Jump · F Fly · Click / G Fire Blaster · E Room Bonus · H Hide · Esc Pause
        </p>
      </div>
    </div>
  );
}
