import { useEffect, useRef } from 'react';
import {
  ClipboardList,
  Coins,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Moon,
  Pause,
  RotateCcw,
  Sun,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  CloudRain,
  CloudFog,
  CloudSun,
} from 'lucide-react';
import type { CameraPerspective, HudSnapshot, RoomInfo, TimeOfDay, WeatherMode } from '../game/types';
import { WORLD_HALF } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  totalCoins: number;
  muted: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  room: RoomInfo | null;
  unlockedTeleport: boolean;
  hideHotbar?: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onSetPerspective: (mode: CameraPerspective) => void;
  onOpenTasks: () => void;
  onOpenMultiplayer: () => void;
  onAction: (action: 'fly' | 'speed' | 'invisible' | 'teleport' | 'hide' | 'interact' | 'fire') => void;
  onCycleSpectator: () => void;
  onStopSpectating: () => void;
}

export function GameHud({
  hud,
  totalCoins,
  muted,
  timeOfDay,
  weather,
  room,
  unlockedTeleport,
  hideHotbar,
  onPause,
  onRestart,
  onToggleMute,
  onCycleTime,
  onCycleWeather,
  onSetPerspective,
  onOpenTasks,
  onOpenMultiplayer,
  onAction,
  onCycleSpectator,
  onStopSpectating,
}: GameHudProps) {
  const miniRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = miniRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const toPx = (val: number) => ((val + WORLD_HALF) / (WORLD_HALF * 2)) * size;

    ctx.fillStyle = timeOfDay === 'night' ? '#0f172a' : '#2a4731';
    ctx.fillRect(0, 0, size, size);

    // Central Quad
    ctx.fillStyle = '#a89c87';
    ctx.fillRect(toPx(-36), toPx(-2), toPx(36) - toPx(-36), toPx(52) - toPx(-2));

    // Football Field (South)
    ctx.fillStyle = '#2e7d47';
    ctx.fillRect(toPx(-33), toPx(60), toPx(33) - toPx(-33), toPx(104) - toPx(60));
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(toPx(-33), toPx(60), toPx(33) - toPx(-33), toPx(104) - toPx(60));

    // Basketball court, Canteen, Parking Lot
    ctx.fillStyle = '#9a4f36';
    ctx.fillRect(toPx(-98), toPx(-7), toPx(-74) - toPx(-98), toPx(11) - toPx(-7));
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(toPx(-96), toPx(33), toPx(-76) - toPx(-96), toPx(50) - toPx(33));
    ctx.fillStyle = '#334155';
    ctx.fillRect(toPx(47), toPx(52), toPx(101) - toPx(47), toPx(92) - toPx(52));

    // 5 Detached Classroom Buildings
    const bldgs: Array<[number, number, number, number]> = [
      [-30, -64, 30, -36], // Principal's Main Block
      [-66, -6, -40, 18],  // PT Office
      [40, -2, 66, 22],    // Class 10-B
      [-66, -56, -40, -32],// Library
      [40, -56, 66, -32],  // Science Lab
    ];
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (const [x1, z1, x2, z2] of bldgs) {
      ctx.fillRect(toPx(x1), toPx(z1), toPx(x2) - toPx(x1), toPx(z2) - toPx(z1));
      ctx.strokeRect(toPx(x1), toPx(z1), toPx(x2) - toPx(x1), toPx(z2) - toPx(z1));
    }

    // Room status dots
    for (const r of hud.minimapRooms) {
      const rx = toPx(r.x);
      const rz = toPx(r.z);
      ctx.beginPath();
      ctx.arc(rx, rz, 3.0, 0, Math.PI * 2);
      ctx.fillStyle = r.status === 'cleared' ? '#10b981' : '#f59e0b';
      ctx.fill();
    }

    // All active chasing teacher dots moving live
    for (const t of hud.minimapTeachers) {
      ctx.beginPath();
      ctx.arc(toPx(t.x), toPx(t.z), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Players
    for (const p of hud.minimapPlayers) {
      ctx.beginPath();
      ctx.arc(toPx(p.x), toPx(p.z), p.self ? 4.4 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = p.self ? '#38bdf8' : '#22c55e';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }, [hud.minimapPlayers, hud.minimapRooms, hud.minimapTeachers, timeOfDay]);

  const TimeIcon = timeOfDay === 'day' ? Sun : timeOfDay === 'sunset' ? Sunset : Moon;
  const WeatherIcon = weather === 'rain' ? CloudRain : weather === 'windy' ? Wind : weather === 'fog' ? CloudFog : CloudSun;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Subtle center reticle during gameplay */}
      <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
        <div className="relative w-5 h-5 opacity-60">
          <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[1.5px] h-1.5 bg-sky-300" />
          <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[1.5px] h-1.5 bg-sky-300" />
          <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[1.5px] w-1.5 bg-sky-300" />
          <div className="absolute top-1/2 right-0 -translate-y-1/2 h-[1.5px] w-1.5 bg-sky-300" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white" />
        </div>
      </div>

      {/* Low-HP warning vignette */}
      {hud.health <= 32 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 85px rgba(220, 38, 38, 0.55)' }}
        />
      )}

      {/* TOP BAR */}
      <div className="relative z-20 flex items-start justify-between gap-2">
        {/* Top-Left: Compact Vitals & Phase */}
        <div className="flex flex-col gap-1.5 w-[178px] sm:w-[224px] shrink-0">
          <div className="hud-surface rounded-xl px-2.5 py-2 text-slate-100">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-300 mb-1.5">
              <span className="truncate">{hud.zoneName}</span>
              <span className="font-hud-num text-sky-300 ml-1">{hud.altitude}m</span>
            </div>

            <BarRow label="HP" value={hud.health} max={hud.maxHealth} color="#ef4444" textColor="#fca5a5" />
            <BarRow label="FLY" value={hud.stamina} max={hud.maxStamina} color="#38bdf8" textColor="#7dd3fc" />
            <BarRow
              label={hud.reloading ? 'RLD' : 'BLT'}
              value={hud.reloading ? 0 : hud.ammo}
              max={hud.maxAmmo}
              color="#f59e0b"
              textColor="#fde68a"
              rawText={hud.reloading ? '...' : `${hud.ammo}`}
            />
          </div>

          <button
            type="button"
            onClick={onOpenTasks}
            className="pointer-events-auto hud-surface rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-800/95 cursor-pointer flex items-center gap-2"
          >
            <ClipboardList className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-extrabold text-amber-400 truncate">
                {hud.exitReady
                  ? 'ALL CLEAR · ESCAPE!'
                  : `DEFEATED · ${hud.roomsCleared}/${hud.totalRooms} Teachers`}
              </div>
              <div className="text-[11px] font-semibold text-slate-100 truncate">
                Open School Task Board
              </div>
            </div>
          </button>
        </div>

        {/* Top-Center: Active Teacher Health Bar (only when fighting!) + Toast */}
        <div className="hidden sm:flex flex-col items-center gap-1 flex-1 px-1.5 max-w-[235px] lg:max-w-[330px]">
          {hud.activeTeacher && (
            <div className="w-full hud-surface rounded-xl px-2.5 py-1.5 lg:px-3 lg:py-2 border-red-400/50">
              <div className="flex items-center justify-between gap-1 text-[10px] lg:text-[11px] font-extrabold text-white mb-0.5 lg:mb-1">
                <span className="truncate">{hud.activeTeacher.name}</span>
                <span className="font-hud-num text-red-300 shrink-0">
                  {hud.activeTeacher.hp}/{hud.activeTeacher.maxHp} · DMG {hud.activeTeacher.damage}
                </span>
              </div>
              <div className="w-full h-2 lg:h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${(hud.activeTeacher.hp / hud.activeTeacher.maxHp) * 100}%`,
                    background: hud.activeTeacher.color,
                  }}
                />
              </div>
              <div className="text-[9px] lg:text-[10px] text-slate-300 mt-0.5 lg:mt-1 truncate italic">
                “{hud.activeTeacher.dialogue}”
              </div>
            </div>
          )}

          {hud.toast && (
            <div className="rounded-lg px-3 py-1 hud-surface text-[11px] font-semibold text-slate-100 text-center leading-snug border-sky-400/40">
              {hud.toast}
            </div>
          )}

          {hud.spectatingTarget && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg px-3 py-1 hud-surface text-xs font-bold text-emerald-300">
              <Eye className="w-3.5 h-3.5" />
              Spectating {hud.spectatingTarget}
              <button type="button" onClick={onCycleSpectator} className="underline cursor-pointer text-white">
                Next
              </button>
              <button type="button" onClick={onStopSpectating} className="underline cursor-pointer text-amber-300">
                Exit
              </button>
            </div>
          )}
        </div>

        {/* Top-Right: Coins, Utilities & Minimap */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {/* Compact 1st / 2nd / 3rd Person Perspective Switcher */}
            <div
              className="hud-surface rounded-lg p-0.5 flex items-center gap-0.5"
              role="group"
              aria-label="Camera perspective switcher"
            >
              {(
                [
                  { id: 'first', label: '1P', title: 'First Person (V)' },
                  { id: 'second', label: '2P', title: 'Second Person Front View (V)' },
                  { id: 'third', label: '3P', title: 'Third Person (V)' },
                ] as const
              ).map((opt) => {
                const active = hud.cameraPerspective === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={-1}
                    title={opt.title}
                    aria-label={opt.title}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetPerspective(opt.id);
                    }}
                    className={`px-2 py-1 rounded-md text-[10px] font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="hud-surface rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              <span className="font-hud-num text-xs font-bold">{totalCoins}</span>
            </div>

            {room && (
              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="hud-surface rounded-lg px-2 py-1.5 flex items-center gap-1 text-emerald-300 text-xs font-bold cursor-pointer"
                aria-label="Open multiplayer room"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="font-hud-num">{room.playerCount}/16</span>
              </button>
            )}

            <IconBtn onClick={onCycleTime} label={`Time: ${timeOfDay}`} className="hidden sm:flex">
              <TimeIcon className="w-4 h-4" />
            </IconBtn>
            <IconBtn onClick={onCycleWeather} label={`Weather: ${weather}`} className="hidden sm:flex">
              <WeatherIcon className="w-4 h-4" />
            </IconBtn>
            <IconBtn onClick={onToggleMute} label={muted ? 'Unmute audio' : 'Mute audio'}>
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </IconBtn>
            <IconBtn onClick={onRestart} label="Restart run" className="hidden sm:flex">
              <RotateCcw className="w-4 h-4" />
            </IconBtn>
            <IconBtn onClick={onPause} label="Pause game">
              <Pause className="w-4 h-4" />
            </IconBtn>
          </div>

          <div className="hidden sm:block hud-surface rounded-xl p-1">
            <canvas ref={miniRef} width={94} height={94} className="rounded-lg block lg:w-[116px] lg:h-[116px]" />
            <div className="text-[9px] font-bold text-slate-300 flex justify-between px-1 pt-0.5 font-hud-num">
              <span>Score {hud.score}</span>
              <span>{hud.roomsCleared}/5</span>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM CONTEXTUAL PROMPTS & DESKTOP HOTBAR */}
      <div className="flex flex-col items-center gap-2">
        {(hud.nearRoomTask || hud.nearHidingSpot || (hud.exitReady && (hud.nearRooftopPad || hud.nearExit))) && (
          <div className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
            {hud.nearRoomTask && (
              <button
                type="button"
                onClick={() => onAction('interact')}
                className={`btn-primary px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer shadow-lg ${
                  hud.nearRoomTask.blockedByActive
                    ? 'bg-slate-700 text-slate-200 border border-slate-400'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                {hud.nearRoomTask.blockedByActive
                  ? 'Finish active teacher first!'
                  : `[E] Do Task: ${hud.nearRoomTask.taskTitle}`}
              </button>
            )}
            {hud.nearHidingSpot && !hud.hiding && (
              <button
                type="button"
                onClick={() => onAction('hide')}
                className="btn-primary px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                [H] Hide in {hud.nearHidingSpot}
              </button>
            )}
            {hud.exitReady && hud.nearRooftopPad && (
              <button
                type="button"
                onClick={() => onAction('interact')}
                className="btn-primary px-4 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                [E] Escape via Rooftop Pad!
              </button>
            )}
            {hud.exitReady && hud.nearExit && (
              <button
                type="button"
                onClick={() => onAction('interact')}
                className="btn-primary px-4 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                [E] Escape via Secret Gate!
              </button>
            )}
          </div>
        )}

        {/* Desktop Hotbar (hidden whenever touch controls are active) */}
        {!hideHotbar && (
          <div className="hidden md:flex items-center gap-2 pointer-events-auto">
            <PowerSlot label="Fire" keyBind="G" active={false} cooldown={0} icon={<Crosshair className="w-4 h-4 text-sky-300" />} onClick={() => onAction('fire')} />
            <PowerSlot label="Fly" keyBind="F" active={hud.flying} cooldown={0} icon={<Wind className="w-4 h-4" />} onClick={() => onAction('fly')} />
            <PowerSlot label="Sprint" keyBind="Shift" active={hud.speedBoostTimer > 0} cooldown={hud.speedCooldown} icon={<Flame className="w-4 h-4" />} onClick={() => onAction('speed')} />
            <PowerSlot label="Stealth" keyBind="Q" active={hud.invisible} cooldown={hud.invisibleCooldown} icon={<EyeOff className="w-4 h-4" />} onClick={() => onAction('invisible')} />
            <PowerSlot label={unlockedTeleport ? 'Blink' : 'Lock'} keyBind="T" active={false} cooldown={hud.teleportCooldown} disabled={!unlockedTeleport} icon={<Zap className="w-4 h-4" />} onClick={() => onAction('teleport')} />
          </div>
        )}
      </div>
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  color,
  textColor,
  rawText,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  textColor: string;
  rawText?: string;
}) {
  return (
    <div className="flex items-center gap-1.5 mb-1 last:mb-0">
      <span className="text-[9px] font-black w-6" style={{ color: textColor }}>
        {label}
      </span>
      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full transition-all duration-100 rounded-full"
          style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`, background: color }}
        />
      </div>
      <span className="text-[9px] font-hud-num font-bold w-6 text-right text-slate-200">
        {rawText ?? value}
      </span>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  label,
  className = 'flex',
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      aria-label={label}
      className={`hud-surface ${className} w-8 h-8 rounded-lg items-center justify-center text-slate-100 hover:bg-slate-800 cursor-pointer`}
    >
      {children}
    </button>
  );
}

function PowerSlot({
  label,
  keyBind,
  active,
  cooldown,
  disabled,
  icon,
  onClick,
}: {
  label: string;
  keyBind: string;
  active: boolean;
  cooldown: number;
  disabled?: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className={`pointer-events-auto relative flex flex-col items-center justify-center w-[58px] h-[48px] rounded-xl border text-slate-100 cursor-pointer disabled:opacity-45 ${
        active ? 'bg-sky-600 border-sky-300' : 'hud-surface hover:bg-slate-800'
      }`}
    >
      {icon}
      <span className="text-[9px] font-bold mt-0.5 leading-none">
        {cooldown > 0 ? `${cooldown.toFixed(1)}s` : label}
      </span>
      <span className="absolute -top-1.5 -right-1 px-1 rounded bg-slate-950 border border-slate-600 text-amber-300 text-[8px] font-hud-num font-bold">
        {keyBind}
      </span>
    </button>
  );
}
