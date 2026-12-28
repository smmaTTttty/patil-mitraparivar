import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  EyeOff,
  Flame,
  Hand,
  RotateCcw,
  RotateCw,
  Shield,
  Wind,
  Zap,
} from 'lucide-react';
import type { TouchInputState } from '../game/engine';

interface TouchControlsProps {
  visible: boolean;
  flying: boolean;
  hiding: boolean;
  unlockedTeleport: boolean;
  onUpdate: (patch: Partial<TouchInputState>) => void;
  onAction: (action: 'jump' | 'fly' | 'hide' | 'speed' | 'invisible' | 'teleport' | 'interact' | 'fire') => void;
}

export function TouchControls({
  visible,
  flying,
  hiding,
  unlockedTeleport,
  onUpdate,
  onAction,
}: TouchControlsProps) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const turnTimerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [runToggle, setRunToggle] = useState(false);

  const stopTurn = () => {
    if (turnTimerRef.current !== null) {
      window.clearInterval(turnTimerRef.current);
      turnTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!visible) {
      stopTurn();
      setKnob({ x: 0, y: 0 });
      onUpdate({ moveX: 0, moveY: 0, jumpHeld: false, descendHeld: false });
    }
    return () => {
      stopTurn();
    };
  }, [visible]);

  if (!visible) return null;

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onUpdate({ moveX: dx / maxR, moveY: dy / maxR });
  };

  const startTurn = (dir: -1 | 1) => {
    stopTurn();
    onUpdate({ lookDeltaX: dir * 10 });
    turnTimerRef.current = window.setInterval(() => {
      onUpdate({ lookDeltaX: dir * 9 });
    }, 30);
  };

  const toggleRun = () => {
    const next = !runToggle;
    setRunToggle(next);
    onUpdate({ runHeld: next });
  };

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Right-side invisible camera look touch pad */}
      <div
        className="fixed right-0 top-14 bottom-40 left-1/2 pointer-events-auto"
        onPointerDown={(e) => {
          lookPointerId.current = e.pointerId;
          lastLook.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLook.current.x;
          const dy = e.clientY - lastLook.current.y;
          lastLook.current = { x: e.clientX, y: e.clientY };
          onUpdate({ lookDeltaX: dx, lookDeltaY: dy });
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
        }}
        onPointerCancel={() => {
          lookPointerId.current = null;
        }}
      />

      {/* Left Landscape Cluster: Joystick + RUN Toggle */}
      <div className="fixed left-3 sm:left-5 bottom-3 sm:bottom-5 flex items-end gap-2.5 pointer-events-none">
        <div
          ref={joyRef}
          className="relative w-[116px] h-[116px] sm:w-[128px] sm:h-[128px] rounded-full border-2 border-white/40 bg-slate-900/55 pointer-events-auto flex items-center justify-center touch-btn"
          onPointerDown={(e) => {
            joyPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerId.current !== e.pointerId) return;
            handleJoyMove(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerId.current === e.pointerId) {
              joyPointerId.current = null;
              setKnob({ x: 0, y: 0 });
              onUpdate({ moveX: 0, moveY: 0 });
            }
          }}
          onPointerCancel={() => {
            joyPointerId.current = null;
            setKnob({ x: 0, y: 0 });
            onUpdate({ moveX: 0, moveY: 0 });
          }}
          aria-label="Movement joystick"
        >
          <span className="absolute top-1.5 text-[9px] font-bold text-white/50">▲</span>
          <span className="absolute bottom-1.5 text-[9px] font-bold text-white/50">▼</span>
          <span className="absolute left-2 text-[9px] font-bold text-white/50">◀</span>
          <span className="absolute right-2 text-[9px] font-bold text-white/50">▶</span>
          <div
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-400 border-2 border-slate-900 shadow-lg"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>

        <button
          type="button"
          onPointerDown={toggleRun}
          aria-label="Toggle sprint run"
          className={`pointer-events-auto touch-btn mb-1 w-11 h-11 rounded-full border flex flex-col items-center justify-center shadow-lg ${
            runToggle
              ? 'bg-orange-500 border-amber-200 text-white'
              : 'bg-slate-900/75 border-white/30 text-orange-300'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span className="text-[7px] font-black">{runToggle ? 'ON' : 'RUN'}</span>
        </button>
      </div>

      {/* Right Landscape Cluster: Clean Camera Turn + Blaster Fire + Movement */}
      <div className="fixed right-3 sm:right-5 bottom-3 sm:bottom-5 flex flex-col items-end gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onPointerDown={() => startTurn(-1)}
            onPointerUp={stopTurn}
            onPointerLeave={stopTurn}
            onPointerCancel={stopTurn}
            aria-label="Turn camera left"
            className="touch-btn w-9 h-9 rounded-full bg-slate-900/75 border border-white/30 text-white flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => startTurn(1)}
            onPointerUp={stopTurn}
            onPointerLeave={stopTurn}
            onPointerCancel={stopTurn}
            aria-label="Turn camera right"
            className="touch-btn w-9 h-9 rounded-full bg-slate-900/75 border border-white/30 text-white flex items-center justify-center"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => onAction('invisible')}
            aria-label="Stealth cloak"
            className="touch-btn w-10 h-10 rounded-full bg-teal-600/90 border border-teal-200/50 text-white flex flex-col items-center justify-center"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="text-[6.5px] font-black">INVIS</span>
          </button>
          {unlockedTeleport && (
            <button
              type="button"
              onPointerDown={() => onAction('teleport')}
              aria-label="Short blink"
              className="touch-btn w-10 h-10 rounded-full bg-amber-500/90 border border-amber-100/60 text-slate-950 flex flex-col items-center justify-center"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="text-[6.5px] font-black">BLINK</span>
            </button>
          )}
          <button
            type="button"
            onPointerDown={() => onAction('hide')}
            aria-label="Hide button"
            className={`touch-btn w-10 h-10 rounded-full border flex flex-col items-center justify-center ${
              hiding ? 'bg-sky-500 border-white text-slate-950' : 'bg-slate-900/80 border-white/35 text-slate-100'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="text-[6.5px] font-black">HIDE</span>
          </button>
        </div>

        {/* Primary Thumb Action Row */}
        <div className="flex items-end gap-2 pointer-events-auto">
          <button
            type="button"
            onPointerDown={() => onAction('interact')}
            aria-label="Use room task"
            className="touch-btn w-12 h-12 rounded-full bg-emerald-500 border border-emerald-200/70 text-slate-950 flex flex-col items-center justify-center shadow-lg"
          >
            <Hand className="w-4 h-4" />
            <span className="text-[7.5px] font-black">USE</span>
          </button>

          {flying && (
            <button
              type="button"
              onPointerDown={() => onUpdate({ descendHeld: true })}
              onPointerUp={() => onUpdate({ descendHeld: false })}
              onPointerCancel={() => onUpdate({ descendHeld: false })}
              aria-label="Descend while flying"
              className="touch-btn w-12 h-12 rounded-full bg-slate-700 border border-white/50 text-white flex flex-col items-center justify-center shadow-lg"
            >
              <ArrowDown className="w-4 h-4" />
              <span className="text-[7.5px] font-black">DOWN</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={() => onAction('fire')}
            aria-label="Fire Stun Blaster"
            className="touch-btn w-16 h-16 rounded-full bg-red-600 border-2 border-red-200 text-white flex flex-col items-center justify-center shadow-xl"
          >
            <Crosshair className="w-6 h-6" />
            <span className="text-[9px] font-black">FIRE</span>
          </button>

          <button
            type="button"
            onPointerDown={() => onAction('fly')}
            aria-label="Fly toggle"
            className={`touch-btn w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shadow-lg ${
              flying ? 'bg-sky-500 border-white text-white' : 'bg-sky-600/90 border-sky-200 text-white'
            }`}
          >
            <Wind className="w-5 h-5" />
            <span className="text-[8.5px] font-black">{flying ? 'LAND' : 'FLY'}</span>
          </button>

          <button
            type="button"
            onPointerDown={() => {
              onAction('jump');
              onUpdate({ jumpHeld: true });
            }}
            onPointerUp={() => onUpdate({ jumpHeld: false })}
            onPointerCancel={() => onUpdate({ jumpHeld: false })}
            aria-label="Jump button"
            className="touch-btn w-14 h-14 rounded-full bg-amber-400 border-2 border-amber-100 text-slate-950 flex flex-col items-center justify-center shadow-lg"
          >
            <ArrowUp className="w-5 h-5" />
            <span className="text-[8.5px] font-black">{flying ? 'UP' : 'JUMP'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
