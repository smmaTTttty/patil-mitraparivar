import { useEffect, useRef, useState } from 'react';
import { ChevronRight, FastForward, ShieldAlert, Zap } from 'lucide-react';
import { SchoolGameEngine } from './game/engine';
import type { TouchInputState } from './game/engine';
import { MultiplayerClient } from './game/network';
import type { NetworkStatus } from './game/network';
import { loadSave, persistSave } from './game/storage';
import type {
  GameSettings,
  HudSnapshot,
  MissionId,
  PowerId,
  RoomInfo,
  SaveData,
  TimeOfDay,
  WeatherMode,
} from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import {
  CustomizeModal,
  GameOverModal,
  MultiplayerModal,
  PauseModal,
  SchoolTasksModal,
} from './components/Modals';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SchoolGameEngine | null>(null);
  const netRef = useRef<MultiplayerClient | null>(null);
  const saveRef = useRef<SaveData>(loadSave());

  const [save, setSave] = useState<SaveData>(saveRef.current);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<'none' | 'multiplayer' | 'customize' | 'tasks'>('none');
  const [netStatus, setNetStatus] = useState<NetworkStatus>('offline');
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [netError, setNetError] = useState('');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissRotate, setDismissRotate] = useState(false);

  const commitSave = (updater: (prev: SaveData) => SaveData) => {
    const next = updater(saveRef.current);
    saveRef.current = next;
    persistSave(next);
    setSave(next);
  };

  useEffect(() => {
    const checkTouch = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const touchCapable =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0 || w <= 960 || h <= 500);
      setIsTouchDevice(touchCapable);
      setIsPortraitMobile(h > w && w < 680);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    window.addEventListener('orientationchange', checkTouch);
    return () => {
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('orientationchange', checkTouch);
    };
  }, []);

  // Mount WebGL 3D School Engine & real-time WebSocket client ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const net = new MultiplayerClient({
      onStatusChange: (status) => setNetStatus(status),
      onRoomJoined: (joinedRoom, _selfId, players) => {
        setRoom(joinedRoom);
        setNetError('');
        engineRef.current?.syncRemotePlayers(players);
      },
      onRoomLeft: () => {
        setRoom(null);
        engineRef.current?.syncRemotePlayers([]);
      },
      onRoomError: (message) => setNetError(message),
      onPlayerJoin: (_player, nextRoom) => {
        setRoom(nextRoom);
        engineRef.current?.syncRemotePlayers(Array.from(net.remotePlayers.values()));
      },
      onPlayerLeave: (_id, _name, nextRoom) => {
        setRoom(nextRoom);
        engineRef.current?.syncRemotePlayers(Array.from(net.remotePlayers.values()));
      },
      onPlayerUpdate: () => {
        engineRef.current?.syncRemotePlayers(Array.from(net.remotePlayers.values()));
      },
      onWorldMode: (tod, weather) => {
        commitSave((prev) => ({
          ...prev,
          settings: { ...prev.settings, timeOfDay: tod, weather },
        }));
        engineRef.current?.updateSettings({
          ...saveRef.current.settings,
          timeOfDay: tod,
          weather,
        });
      },
      onMissionBroadcast: (_missionId, _byName) => {},
      onGameEvent: (_name, _text) => {},
    });
    netRef.current = net;

    const engine = new SchoolGameEngine(
      mount,
      saveRef.current.settings,
      saveRef.current.selectedSkin,
      { teleport: saveRef.current.unlockedPowers.includes('teleport') },
      {
        onHudUpdate: (snap) => {
          setHud(snap);
          if (net.room && snap.phase === 'playing') {
            const p = engine.getPlayerSnapshot();
            net.sendPlayerUpdate({
              name: saveRef.current.playerName,
              skinId: saveRef.current.selectedSkin,
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              flying: p.flying,
              invisible: p.invisible,
              hiding: p.hiding,
              trickTimer: 0,
              running: p.running,
              health: p.health,
              score: p.score,
              spectating: Boolean(snap.spectatingTarget),
            });
          }
        },
        onMissionComplete: (missionId, reward) => {
          commitSave((prev) => ({
            ...prev,
            coins: prev.coins + reward,
            completedMissions: prev.completedMissions.includes(missionId)
              ? prev.completedMissions
              : [...prev.completedMissions, missionId],
          }));
          net.sendMissionComplete(missionId);
        },
        onCoinsCollected: (amount) => {
          commitSave((prev) => ({ ...prev, coins: prev.coins + amount }));
        },
        onGameEnd: (victory, score, _runCoins, runTimeSec) => {
          commitSave((prev) => ({
            ...prev,
            bestScore: Math.max(prev.bestScore, score),
            totalEscapes: victory ? prev.totalEscapes + 1 : prev.totalEscapes,
            bestTimeSec:
              victory && (prev.bestTimeSec === null || runTimeSec < prev.bestTimeSec)
                ? runTimeSec
                : prev.bestTimeSec,
          }));
        },
        onBroadcastEvent: (text) => net.sendEvent(text),
      },
    );
    engineRef.current = engine;

    // Handle ?autostart=1, ?skipintro=1, and ?room=CODE invite query parameters
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun(params.get('skipintro') === '1');
    }
    const inviteRoom = params.get('room');
    if (inviteRoom) {
      net.connect();
      setModal('multiplayer');
      window.setTimeout(() => {
        net.joinRoom({
          code: inviteRoom,
          name: saveRef.current.playerName,
          skinId: saveRef.current.selectedSkin,
        });
      }, 300);
    }

    // Enter / Space shortcut on Title starts gameplay; Space / Enter / Esc skips Intro
    const onGlobalKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (document.body.dataset.state === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        engine.startNewRun();
      } else if (document.body.dataset.state === 'intro') {
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          engine.advanceIntroStep();
        } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          engine.skipIntro();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);

    return () => {
      window.removeEventListener('keydown', onGlobalKey);
      engine.dispose();
      net.dispose();
      engineRef.current = null;
      netRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setModal('none');
    try {
      const ori = (screen as unknown as { orientation?: { lock?: (mode: string) => Promise<void> } }).orientation;
      ori?.lock?.('landscape')?.catch?.(() => {});
    } catch {
      // Orientation lock optional in browsers that disallow without fullscreen
    }
    engineRef.current?.startNewRun();
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  const handleUpdateSettings = (next: GameSettings) => {
    commitSave((prev) => ({ ...prev, settings: next }));
    engineRef.current?.updateSettings(next);
    if (netRef.current?.room) {
      netRef.current.sendWorldMode(next.timeOfDay, next.weather);
    }
  };

  const handleCycleTime = () => {
    const order: TimeOfDay[] = ['day', 'sunset', 'night'];
    const idx = order.indexOf(save.settings.timeOfDay);
    handleUpdateSettings({ ...save.settings, timeOfDay: order[(idx + 1) % order.length] });
  };

  const handleCycleWeather = () => {
    const order: WeatherMode[] = ['clear', 'rain', 'windy', 'fog'];
    const idx = order.indexOf(save.settings.weather);
    handleUpdateSettings({ ...save.settings, weather: order[(idx + 1) % order.length] });
  };

  const handleSelectSkin = (skinId: string) => {
    commitSave((prev) => ({ ...prev, selectedSkin: skinId }));
    engineRef.current?.setSkin(skinId);
  };

  const handleBuySkin = (skinId: string, cost: number) => {
    if (saveRef.current.coins < cost) return;
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      selectedSkin: skinId,
      unlockedSkins: prev.unlockedSkins.includes(skinId) ? prev.unlockedSkins : [...prev.unlockedSkins, skinId],
    }));
    engineRef.current?.setSkin(skinId);
  };

  const handleBuyPower = (powerId: PowerId, cost: number) => {
    if (saveRef.current.coins < cost) return;
    commitSave((prev) => {
      const unlockedPowers = prev.unlockedPowers.includes(powerId)
        ? prev.unlockedPowers
        : [...prev.unlockedPowers, powerId];
      return { ...prev, coins: prev.coins - cost, unlockedPowers };
    });
    engineRef.current?.setUnlockedPowers({
      teleport: saveRef.current.unlockedPowers.includes('teleport'),
    });
  };

  const handleTouchUpdate = (patch: Partial<TouchInputState>) => {
    engineRef.current?.updateTouchInput(patch);
  };

  const showTouch =
    hud?.phase === 'playing' &&
    modal === 'none' &&
    (save.settings.showTouchControls === 'on' ||
      (save.settings.showTouchControls === 'auto' && isTouchDevice));

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Isolated full-viewport WebGL container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas"
        className="w-full h-full"
      />

      {/* Portrait Rotate-to-Landscape Prompt (dismissible) */}
      {isPortraitMobile && !dismissRotate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-5 text-center">
          <div className="hud-panel rounded-2xl p-6 max-w-xs text-slate-100">
            <h2 className="font-display text-xl font-bold mb-1">Rotate Your Phone</h2>
            <p className="text-xs text-slate-300 mb-4">
              Play in landscape mode for easier controls and a wider 3D view.
            </p>
            <button
              type="button"
              onClick={() => setDismissRotate(true)}
              className="btn-primary w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-bold cursor-pointer"
            >
              Play Anyway
            </button>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {(!hud || hud.phase === 'title') && modal === 'none' && (
        <TitleScreen
          onStart={handleStart}
          onOpenMultiplayer={() => {
            netRef.current?.connect();
            setModal('multiplayer');
          }}
          onOpenCustomize={() => setModal('customize')}
          totalCoins={save.coins}
          bestScore={save.bestScore}
        />
      )}

      {/* Skippable Live 3D Intro Cutscene + All 5 Teachers Power Showcase */}
      {hud && hud.phase === 'intro' && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-6">
          {/* Top bar: progress label + Next + Skip Intro */}
          <div className="flex items-start justify-between gap-2">
            <div className="hud-surface rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase text-amber-400">
              {hud.intro.teacher
                ? `Teacher Intro ${hud.intro.teacher.index}/${hud.intro.teacher.total}`
                : 'C.K. Goyal School · Intro'}
            </div>
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => engineRef.current?.advanceIntroStep()}
                className="hud-surface hover:bg-slate-800 text-slate-100 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 cursor-pointer shadow-lg"
              >
                {hud.intro.stepIndex >= hud.intro.totalSteps - 1 ? 'Start' : 'Next'}
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.skipIntro()}
                className="btn-primary px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                Skip Intro
                <FastForward className="w-4 h-4 fill-slate-950" />
              </button>
            </div>
          </div>

          {/* Bottom Showcase Card */}
          <div className="w-full max-w-2xl mx-auto hud-surface rounded-2xl px-4 py-3 sm:px-5 sm:py-4 text-slate-100 border border-slate-700/80 shadow-2xl">
            {hud.intro.teacher ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-9 rounded-full shrink-0"
                      style={{ background: hud.intro.teacher.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight">
                          {hud.intro.teacher.name}
                        </h2>
                        {hud.intro.teacher.isBoss && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 border border-red-400/50 text-[10px] font-extrabold uppercase text-red-300">
                            <ShieldAlert className="w-3 h-3" />
                            Final Boss
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-300 truncate">
                        {hud.intro.teacher.role} · {hud.intro.teacher.roomName} ({hud.intro.teacher.entranceLabel})
                      </div>
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-2 text-[11px] font-hud-num font-bold">
                    <div className="px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-red-300">
                      HP {hud.intro.teacher.hp}
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-amber-300">
                      DMG {hud.intro.teacher.damage}
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-sky-300">
                      SPD {hud.intro.teacher.speed.toFixed(1)}
                    </div>
                    {hud.intro.teacher.detectHiddenRange > 0 && (
                      <div className="hidden sm:block px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-fuchsia-300">
                        SENSE {hud.intro.teacher.detectHiddenRange}m
                      </div>
                    )}
                  </div>
                </div>

                {/* Power Box */}
                <div className="mt-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 py-2 flex items-start gap-2">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-amber-300">
                      Power: {hud.intro.teacher.powerTitle}
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-200 leading-snug">
                      {hud.intro.teacher.powerDesc}
                    </div>
                  </div>
                </div>

                <div className="mt-1.5 text-[11px] text-slate-400 italic truncate">
                  “{hud.intro.teacher.quote}”
                </div>
              </div>
            ) : (
              <div>
                <div className="font-display text-base sm:text-xl font-bold text-amber-300">
                  {hud.intro?.title ?? 'Bunking School at C.K. Goyal!'}
                </div>
                <div className="text-xs sm:text-sm text-slate-200 mt-0.5 leading-snug">
                  {hud.intro?.caption ?? 'Meet all 5 teachers and their powers before the chase begins.'}
                </div>
              </div>
            )}

            {/* Step Dots + Progress Bar */}
            <div className="mt-2.5 flex items-center gap-2">
              <div className="flex items-center gap-1.5 shrink-0">
                {Array.from({ length: hud.intro.totalSteps || 6 }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full ${
                      idx === hud.intro.stepIndex
                        ? 'w-5 bg-amber-400'
                        : idx < hud.intro.stepIndex
                          ? 'w-2 bg-amber-400/50'
                          : 'w-2 bg-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.intro?.progress ?? 0) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          totalCoins={save.coins}
          muted={save.settings.muted}
          timeOfDay={save.settings.timeOfDay}
          weather={save.settings.weather}
          room={room}
          unlockedTeleport={save.unlockedPowers.includes('teleport')}
          hideHotbar={Boolean(showTouch)}
          onPause={() => engineRef.current?.setPhase('paused')}
          onRestart={handleStart}
          onToggleMute={() =>
            handleUpdateSettings({ ...save.settings, muted: !save.settings.muted })
          }
          onCycleTime={handleCycleTime}
          onCycleWeather={handleCycleWeather}
          onSetPerspective={(mode) => {
            commitSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, cameraPerspective: mode },
            }));
            engineRef.current?.setPerspective(mode);
          }}
          onOpenTasks={() => setModal('tasks')}
          onOpenMultiplayer={() => {
            netRef.current?.connect();
            setModal('multiplayer');
          }}
          onAction={(action) => engineRef.current?.triggerTouchAction(action)}
          onCycleSpectator={() => {
            if (netRef.current) {
              engineRef.current?.cycleSpectator(Array.from(netRef.current.remotePlayers.values()));
            }
          }}
          onStopSpectating={() => engineRef.current?.clearSpectator()}
        />
      )}

      {/* Mobile Touch Controls */}
      <TouchControls
        visible={Boolean(showTouch)}
        flying={Boolean(hud?.flying)}
        hiding={Boolean(hud?.hiding)}
        unlockedTeleport={save.unlockedPowers.includes('teleport')}
        onUpdate={handleTouchUpdate}
        onAction={(a) => engineRef.current?.triggerTouchAction(a)}
      />

      {/* Pause & Settings Modal */}
      {hud && hud.phase === 'paused' && modal === 'none' && (
        <PauseModal
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={handleStart}
          onTitle={() => engineRef.current?.setPhase('title')}
          onOpenCustomize={() => setModal('customize')}
        />
      )}

      {/* Victory / Defeat Modal */}
      {hud && hud.phase === 'gameover' && (
        <GameOverModal
          victory={hud.victory}
          reason={hud.endReason}
          score={hud.score}
          bestScore={save.bestScore}
          runCoins={hud.runCoins}
          runTimeSec={hud.runTimeSec}
          onRestart={handleStart}
          onTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {/* Real-Time Multiplayer Lobby */}
      {modal === 'multiplayer' && (
        <MultiplayerModal
          status={netStatus}
          playerName={save.playerName}
          room={room}
          errorText={netError}
          onNameChange={(name) => commitSave((prev) => ({ ...prev, playerName: name }))}
          onCreateRoom={(isPrivate, mode) =>
            netRef.current?.createRoom({
              name: saveRef.current.playerName,
              skinId: saveRef.current.selectedSkin,
              isPrivate,
              mode,
              timeOfDay: saveRef.current.settings.timeOfDay,
              weather: saveRef.current.settings.weather,
            })
          }
          onJoinRoom={(code) =>
            netRef.current?.joinRoom({
              code,
              name: saveRef.current.playerName,
              skinId: saveRef.current.selectedSkin,
            })
          }
          onQuickMatch={() =>
            netRef.current?.quickMatch({
              name: saveRef.current.playerName,
              skinId: saveRef.current.selectedSkin,
            })
          }
          onLeaveRoom={() => netRef.current?.leaveRoom()}
          onLaunchGame={handleStart}
          onToggleSpectate={() => {
            if (netRef.current) {
              const target = engineRef.current?.cycleSpectator(
                Array.from(netRef.current.remotePlayers.values()),
              );
              if (target) handleStart();
              else setNetError('No other players in this room yet to spectate.');
            }
          }}
          onClose={() => setModal('none')}
        />
      )}

      {/* Customize Skins & Unlockable Powers */}
      {modal === 'customize' && (
        <CustomizeModal
          save={save}
          onSelectSkin={handleSelectSkin}
          onBuySkin={handleBuySkin}
          onBuyPower={handleBuyPower}
          onClose={() => setModal('none')}
        />
      )}

      {/* C.K. Goyal School Task Board (Teacher Rooms + Missions) */}
      {modal === 'tasks' && hud && (
        <SchoolTasksModal
          roomTasks={hud.roomTasks}
          missions={hud.missions}
          activeMissionId={hud.activeMissionId}
          scoutMode={hud.scoutMode}
          roomsCleared={hud.roomsCleared}
          totalRooms={hud.totalRooms}
          exitReady={hud.exitReady}
          onSelectMission={(id: MissionId) => engineRef.current?.setActiveMission(id)}
          onClose={() => setModal('none')}
        />
      )}
    </div>
  );
}
