import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  DoorOpen,
  Eye,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import type {
  CameraPerspective,
  GameSettings,
  MissionId,
  MissionProgress,
  PowerId,
  RoomInfo,
  RoomTaskView,
  SaveData,
  TimeOfDay,
  WeatherMode,
} from '../game/types';
import { MISSIONS, POWER_CATALOG, SKINS } from '../game/types';
import type { NetworkStatus } from '../game/network';

export function PauseModal({
  settings,
  onUpdateSettings,
  onResume,
  onRestart,
  onTitle,
  onOpenCustomize,
}: {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onOpenCustomize: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="hud-panel rounded-2xl p-5 sm:p-6 w-full max-w-md text-slate-100">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold tracking-wide">Paused</h2>
          <button
            type="button"
            onClick={onResume}
            aria-label="Resume game"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center hover:bg-slate-700 cursor-pointer text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm font-medium mb-5">
          <label className="flex items-center justify-between">
            <span className="text-slate-300">Time of Day</span>
            <select
              value={settings.timeOfDay}
              onChange={(e) => onUpdateSettings({ ...settings, timeOfDay: e.target.value as TimeOfDay })}
              className="rounded-lg border border-slate-600 px-3 py-1 bg-slate-800 text-slate-100 text-xs font-semibold"
            >
              <option value="day">Day</option>
              <option value="sunset">Sunset</option>
              <option value="night">Night</option>
            </select>
          </label>

          <label className="flex items-center justify-between">
            <span className="text-slate-300">Weather</span>
            <select
              value={settings.weather}
              onChange={(e) => onUpdateSettings({ ...settings, weather: e.target.value as WeatherMode })}
              className="rounded-lg border border-slate-600 px-3 py-1 bg-slate-800 text-slate-100 text-xs font-semibold"
            >
              <option value="clear">Clear Sky</option>
              <option value="rain">Rain Shower</option>
              <option value="windy">Windy</option>
              <option value="fog">School Mist</option>
            </select>
          </label>

          <label className="flex items-center justify-between">
            <span className="text-slate-300">Camera View</span>
            <select
              value={settings.cameraPerspective || 'third'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  cameraPerspective: e.target.value as CameraPerspective,
                })
              }
              className="rounded-lg border border-slate-600 px-3 py-1 bg-slate-800 text-slate-100 text-xs font-semibold"
            >
              <option value="first">First Person (1P)</option>
              <option value="second">Second Person (2P Front)</option>
              <option value="third">Third Person (3P)</option>
            </select>
          </label>

          <label className="flex items-center justify-between">
            <span className="text-slate-300">Touch Controls</span>
            <select
              value={settings.showTouchControls}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  showTouchControls: e.target.value as 'auto' | 'on' | 'off',
                })
              }
              className="rounded-lg border border-slate-600 px-3 py-1 bg-slate-800 text-slate-100 text-xs font-semibold"
            >
              <option value="auto">Auto</option>
              <option value="on">Always On</option>
              <option value="off">Off</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-300">Music</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })}
              className="w-36 accent-amber-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-300">Camera Sens</span>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onUpdateSettings({ ...settings, sensitivity: Number(e.target.value) })}
              className="w-36 accent-sky-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="btn-primary col-span-2 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-bold cursor-pointer flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="btn-primary py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-sm font-semibold cursor-pointer flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Restart
          </button>
          <button
            type="button"
            onClick={onOpenCustomize}
            className="btn-primary py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-bold cursor-pointer"
          >
            Loadout
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="btn-primary col-span-2 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold cursor-pointer"
          >
            Back to Title
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  victory,
  reason,
  score,
  bestScore,
  runCoins,
  runTimeSec,
  onRestart,
  onTitle,
}: {
  victory: boolean;
  reason: string;
  score: number;
  bestScore: number;
  runCoins: number;
  runTimeSec: number;
  onRestart: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="hud-panel rounded-2xl p-6 w-full max-w-md text-slate-100 text-center">
        <div
          className={`font-display text-3xl font-bold mb-1 ${
            victory ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {victory ? 'Campus Cleared!' : 'Caught!'}
        </div>
        <p className="text-sm text-slate-300 mb-5">{reason}</p>

        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-400">SCORE</div>
            <div className="font-hud-num text-xl font-bold text-white">{score}</div>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-400">COINS</div>
            <div className="font-hud-num text-xl font-bold text-amber-400">+{runCoins}</div>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-2.5">
            <div className="text-[10px] font-bold tracking-wider text-slate-400">TIME</div>
            <div className="font-hud-num text-xl font-bold text-sky-300">{Math.round(runTimeSec)}s</div>
          </div>
        </div>

        <div className="text-xs font-semibold text-slate-400 mb-4 font-hud-num">
          Best Score: {bestScore}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="btn-primary py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-bold cursor-pointer"
          >
            {victory ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="btn-primary py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-sm font-semibold cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

export function MultiplayerModal({
  status,
  playerName,
  room,
  errorText,
  onNameChange,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onLeaveRoom,
  onLaunchGame,
  onToggleSpectate,
  onClose,
}: {
  status: NetworkStatus;
  playerName: string;
  room: RoomInfo | null;
  errorText: string;
  onNameChange: (name: string) => void;
  onCreateRoom: (isPrivate: boolean, mode: 'coop' | 'race' | 'survival') => void;
  onJoinRoom: (code: string) => void;
  onQuickMatch: () => void;
  onLeaveRoom: () => void;
  onLaunchGame: () => void;
  onToggleSpectate: () => void;
  onClose: () => void;
}) {
  const [joinCode, setJoinCode] = useState('');
  const [mode, setMode] = useState<'coop' | 'race' | 'survival'>('coop');
  const [copied, setCopied] = useState(false);

  const inviteUrl = room ? `${window.location.origin}/?room=${room.code}` : '';

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl || room?.code || '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="hud-panel rounded-2xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto text-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-xl font-bold">Multiplayer Lobby</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer lobby"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs text-slate-400 mb-4 flex items-center gap-2">
          <span>Server: {status}</span>
          <span aria-hidden="true">·</span>
          <span>Live WebSocket rooms (2–16 players)</span>
        </div>

        {errorText && (
          <div className="mb-3 rounded-lg bg-red-950/80 border border-red-500/60 px-3 py-2 text-xs font-medium text-red-200">
            {errorText}
          </div>
        )}

        <label className="block mb-4">
          <span className="text-xs font-semibold text-slate-300 block mb-1">Your Student Name</span>
          <input
            type="text"
            value={playerName}
            maxLength={18}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Enter nickname"
            className="w-full rounded-lg border border-slate-600 px-3 py-2 bg-slate-900 text-slate-100 text-sm font-medium focus:outline-none focus:border-amber-400"
          />
        </label>

        {!room ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Mode:</span>
              {(['coop', 'race', 'survival'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                    mode === m
                      ? 'bg-amber-400 border-amber-300 text-slate-950'
                      : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {m === 'coop' ? 'Co-op' : m === 'race' ? 'Race' : 'Survival'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onQuickMatch}
              className="btn-primary w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-sm font-bold cursor-pointer"
            >
              Quick Match (Public Server)
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onCreateRoom(false, mode)}
                className="btn-primary py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Create Public Room
              </button>
              <button
                type="button"
                onClick={() => onCreateRoom(true, mode)}
                className="btn-primary py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
              >
                Create Private Room
              </button>
            </div>

            <div className="pt-3 border-t border-slate-700/80">
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Join Friend by Room Code</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="E.g. ABC123"
                  className="flex-1 rounded-lg border border-slate-600 px-3 py-2 bg-slate-900 text-slate-100 font-hud-num font-bold text-sm uppercase focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (joinCode.trim()) onJoinRoom(joinCode.trim());
                  }}
                  className="btn-primary px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold tracking-wider text-slate-400">
                  {room.isPrivate ? 'PRIVATE ROOM CODE' : 'PUBLIC ROOM CODE'}
                </div>
                <div className="font-hud-num text-2xl font-bold tracking-widest text-amber-400">
                  {room.code}
                </div>
              </div>
              <button
                type="button"
                onClick={copyInvite}
                className="btn-primary px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Invite'}
              </button>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Connected Players ({room.playerCount}/{room.maxPlayers})
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium"
                  >
                    <span>
                      {p.name} {p.isHost ? '(Host)' : ''}
                    </span>
                    <span className="text-slate-400 font-hud-num">
                      {p.spectating ? 'Spectator' : `${p.score} pts`}
                    </span>
                  </div>
                ))}
              </div>
              {room.playerCount === 1 && (
                <p className="text-[11px] text-slate-400 mt-2">
                  Share code <span className="font-hud-num font-bold text-slate-200">{room.code}</span> or open a second tab to join this live room. No fake bots are added.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLaunchGame}
                className="btn-primary col-span-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-base font-bold cursor-pointer"
              >
                Enter Campus Together
              </button>
              <button
                type="button"
                onClick={onToggleSpectate}
                className="btn-primary py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1"
              >
                <Eye className="w-4 h-4" />
                Spectate
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="btn-primary py-2 rounded-xl bg-red-950/80 hover:bg-red-900/80 border border-red-500/50 text-red-200 text-xs font-semibold cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function CustomizeModal({
  save,
  onSelectSkin,
  onBuySkin,
  onBuyPower,
  onClose,
}: {
  save: SaveData;
  onSelectSkin: (skinId: string) => void;
  onBuySkin: (skinId: string, cost: number) => void;
  onBuyPower: (powerId: PowerId, cost: number) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'skins' | 'powers'>('skins');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="hud-panel rounded-2xl p-5 sm:p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto text-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-bold">Student Loadout</h2>
            <div className="text-xs font-bold text-amber-400 font-hud-num">
              {save.coins} Coins Available
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize menu"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTab('skins')}
            className={`px-4 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
              tab === 'skins'
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Uniforms & Skins
          </button>
          <button
            type="button"
            onClick={() => setTab('powers')}
            className={`px-4 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
              tab === 'powers'
                ? 'bg-sky-500 border-sky-300 text-slate-950'
                : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Abilities
          </button>
        </div>

        {tab === 'skins' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SKINS.map((skin) => {
              const owned = save.unlockedSkins.includes(skin.id);
              const equipped = save.selectedSkin === skin.id;
              return (
                <div
                  key={skin.id}
                  className="rounded-xl border border-slate-700 bg-slate-900/80 p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg border border-slate-500 shrink-0"
                      style={{ background: skin.shirt, boxShadow: `inset 0 -10px 0 ${skin.cape}` }}
                    />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold leading-tight">{skin.name}</div>
                      <div className="text-[11px] text-slate-400">{skin.description}</div>
                    </div>
                  </div>
                  {equipped ? (
                    <div className="py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-center text-xs font-bold">
                      Equipped
                    </div>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => onSelectSkin(skin.id)}
                      className="btn-primary py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Equip
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={save.coins < skin.cost}
                      onClick={() => onBuySkin(skin.id, skin.cost)}
                      className="btn-primary py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer font-hud-num"
                    >
                      Unlock · {skin.cost} Coins
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            {POWER_CATALOG.map((pw) => {
              const owned = save.unlockedPowers.includes(pw.id);
              return (
                <div
                  key={pw.id}
                  className="rounded-xl border border-slate-700 bg-slate-900/80 p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-sm font-bold">
                      {pw.name}{' '}
                      <span className="font-hud-num text-xs text-slate-400">[{pw.keyBind}]</span>
                    </div>
                    <div className="text-xs text-slate-400">{pw.description}</div>
                  </div>
                  {owned ? (
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-bold shrink-0">
                      Unlocked
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={save.coins < pw.cost}
                      onClick={() => onBuyPower(pw.id, pw.cost)}
                      className="btn-primary px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1 font-hud-num"
                    >
                      <Lock className="w-3 h-3" />
                      {pw.cost}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function SchoolTasksModal({
  roomTasks,
  missions,
  activeMissionId,
  scoutMode,
  roomsCleared,
  totalRooms,
  exitReady,
  onSelectMission,
  onClose,
}: {
  roomTasks: RoomTaskView[];
  missions: MissionProgress[];
  activeMissionId: MissionId;
  scoutMode: boolean;
  roomsCleared: number;
  totalRooms: number;
  exitReady: boolean;
  onSelectMission: (id: MissionId) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'rooms' | 'missions'>('rooms');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4">
      <div className="hud-panel rounded-2xl p-4 sm:p-5 w-full max-w-2xl max-h-[88vh] overflow-y-auto text-slate-100">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-lg sm:text-xl font-bold">
                C.K. Goyal School · Task Board
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {exitReady
                ? 'All 5 teachers defeated! Head to the Rooftop Pad or NW Secret Gate to escape.'
                : `Cleared ${roomsCleared}/${totalRooms} teachers · Teachers pursue immediately without timers. Enter any classroom’s unique door for optional bonus pranks!`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close school task board"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 mb-3.5">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === 'rooms'
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <DoorOpen className="w-3.5 h-3.5" />
            Teacher Rooms ({roomsCleared}/{totalRooms})
          </button>
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === 'missions'
                ? 'bg-sky-500 border-sky-300 text-slate-950'
                : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Missions ({missions.filter((m) => m.completed).length}/{MISSIONS.length})
          </button>
        </div>

        {tab === 'rooms' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {roomTasks.map((rt, idx) => {
              const statusColor =
                rt.status === 'cleared'
                  ? 'border-emerald-500/50 bg-emerald-950/35'
                  : rt.status === 'active'
                  ? 'border-red-500/70 bg-red-950/40'
                  : 'border-slate-700 bg-slate-900/80';
              const badgeColor =
                rt.status === 'cleared'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : rt.status === 'active'
                  ? 'bg-red-500/25 text-red-200 border-red-400/50'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/40';
              const badgeLabel =
                rt.status === 'cleared' ? 'Cleared' : rt.status === 'active' ? 'Active' : 'Ready';

              return (
                <div
                  key={rt.teacherId}
                  className={`rounded-xl border p-3 flex flex-col gap-1.5 ${statusColor} ${
                    idx === 4 ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {rt.roomName}
                      </div>
                      <div className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ background: rt.color }}
                        />
                        {rt.teacherName}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${badgeColor}`}
                    >
                      {badgeLabel}
                    </span>
                  </div>

                  <div className="text-xs font-semibold text-amber-200">{rt.taskTitle}</div>
                  <div className="text-[11px] text-slate-300 leading-snug">{rt.taskDesc}</div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-700/60 text-[10px] font-hud-num font-bold text-slate-300">
                    <span>
                      HP {rt.maxHp} · DMG {rt.damage}
                    </span>
                    <span className="flex items-center gap-1 text-red-300">
                      {rt.status === 'active' && <Flame className="w-3 h-3" />}
                      {rt.status === 'active' ? `${rt.hp}/${rt.maxHp} Left` : idx === 4 ? 'Boss Room' : `Tier ${idx + 1}`}
                    </span>
                  </div>

                  {rt.status === 'active' && (
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-red-500 transition-all duration-100"
                        style={{ width: `${Math.max(0, Math.min(100, (rt.hp / rt.maxHp) * 100))}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {MISSIONS.map((def, idx) => {
              const prog = missions.find((m) => m.id === def.id);
              const done = Boolean(prog?.completed);
              const active = def.id === activeMissionId;
              return (
                <button
                  key={def.id}
                  type="button"
                  onClick={() => {
                    onSelectMission(def.id);
                    onClose();
                  }}
                  className={`w-full text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                    done
                      ? 'bg-emerald-950/40 border-emerald-500/50'
                      : active
                      ? 'bg-amber-950/35 border-amber-400/70'
                      : 'bg-slate-900/80 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-sm font-bold text-white">
                      {idx + 1}. {def.title}
                    </div>
                    <span
                      className={`font-hud-num text-xs font-bold ${
                        done ? 'text-emerald-300' : 'text-amber-400'
                      }`}
                    >
                      {done ? 'Done!' : `+${def.reward} coins`}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{def.shortDesc}</div>
                  <div className="text-[10px] font-bold text-sky-300 mt-1 font-hud-num">
                    {def.zoneHint} · Progress: {prog?.progress || 0}/{def.target}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
