import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import type { RawData } from 'ws';
import { randomUUID } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_ROOM_PLAYERS = 16;

type TimeOfDay = 'day' | 'sunset' | 'night';
type WeatherMode = 'clear' | 'rain' | 'windy' | 'fog';
type RoomMode = 'coop' | 'race' | 'survival';

interface PlayerRecord {
  id: string;
  ws: WebSocket;
  name: string;
  skinId: string;
  ready: boolean;
  spectating: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  flying: boolean;
  invisible: boolean;
  hiding: boolean;
  trickTimer: number;
  running: boolean;
  health: number;
  score: number;
}

interface RoomRecord {
  code: string;
  isPrivate: boolean;
  hostId: string;
  mode: RoomMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  players: Map<string, PlayerRecord>;
  completedMissions: Set<string>;
  createdAt: number;
}

const rooms = new Map<string, RoomRecord>();
const clientToRoom = new Map<string, string>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Student';
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().slice(0, 18);
  return cleaned || 'Student';
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `S${Math.floor(10000 + Math.random() * 89999)}`;
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: RoomRecord) {
  return {
    code: room.code,
    isPrivate: room.isPrivate,
    hostId: room.hostId,
    playerCount: room.players.size,
    maxPlayers: MAX_ROOM_PLAYERS,
    mode: room.mode,
    timeOfDay: room.timeOfDay,
    weather: room.weather,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      skinId: p.skinId,
      isHost: p.id === room.hostId,
      spectating: p.spectating,
      ready: p.ready,
      score: p.score,
    })),
  };
}

function serializePlayerState(p: PlayerRecord, hostId: string) {
  return {
    id: p.id,
    name: p.name,
    skinId: p.skinId,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    flying: p.flying,
    invisible: p.invisible,
    hiding: p.hiding,
    trickTimer: p.trickTimer,
    running: p.running,
    health: p.health,
    spectating: p.spectating,
    isHost: p.id === hostId,
  };
}

function broadcastRoom(room: RoomRecord, payload: unknown, excludeId?: string): void {
  const msg = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(msg);
    }
  }
}

function leaveCurrentRoom(playerId: string): void {
  const code = clientToRoom.get(playerId);
  if (!code) return;
  clientToRoom.delete(playerId);

  const room = rooms.get(code);
  if (!room) return;
  const leaving = room.players.get(playerId);
  room.players.delete(playerId);

  if (room.players.size === 0) {
    rooms.delete(code);
    return;
  }

  if (room.hostId === playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) room.hostId = nextHost.id;
  }

  broadcastRoom(room, {
    type: 'player:leave',
    playerId,
    name: leaving?.name || 'Student',
    room: serializeRoom(room),
  });
}

function joinRoom(
  room: RoomRecord,
  playerId: string,
  ws: WebSocket,
  name: string,
  skinId: string,
  spectating: boolean,
): void {
  leaveCurrentRoom(playerId);

  const player: PlayerRecord = {
    id: playerId,
    ws,
    name: sanitizeName(name),
    skinId: typeof skinId === 'string' && skinId.length <= 32 ? skinId : 'sky_blazer',
    ready: true,
    spectating: Boolean(spectating),
    x: (Math.random() - 0.5) * 4,
    y: 0,
    z: 31 + (Math.random() - 0.5) * 2,
    yaw: Math.PI,
    flying: false,
    invisible: false,
    hiding: false,
    trickTimer: 0,
    running: false,
    health: 100,
    score: 0,
  };

  room.players.set(playerId, player);
  clientToRoom.set(playerId, room.code);

  const snapshots = Array.from(room.players.values())
    .filter((p) => p.id !== playerId)
    .map((p) => serializePlayerState(p, room.hostId));

  safeSend(ws, {
    type: 'room:joined',
    selfId: playerId,
    room: serializeRoom(room),
    players: snapshots,
    completedMissions: Array.from(room.completedMissions),
  });

  broadcastRoom(
    room,
    {
      type: 'player:join',
      player: serializePlayerState(player, room.hostId),
      room: serializeRoom(room),
    },
    playerId,
  );
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      players: clientToRoom.size,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => !r.isPrivate && r.players.size < MAX_ROOM_PLAYERS)
      .map((r) => ({
        code: r.code,
        playerCount: r.players.size,
        maxPlayers: MAX_ROOM_PLAYERS,
        mode: r.mode,
        timeOfDay: r.timeOfDay,
        weather: r.weather,
      }));
    res.json({ rooms: publicRooms });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const playerId = randomUUID();
    safeSend(ws, { type: 'connected', selfId: playerId });

    ws.on('message', (raw: RawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', t: Date.now() });
        return;
      }

      if (type === 'room:create') {
        const code = generateRoomCode();
        const mode: RoomMode =
          msg.mode === 'race' || msg.mode === 'survival' ? msg.mode : 'coop';
        const timeOfDay: TimeOfDay =
          msg.timeOfDay === 'sunset' || msg.timeOfDay === 'night' ? msg.timeOfDay : 'day';
        const weather: WeatherMode =
          msg.weather === 'rain' || msg.weather === 'windy' || msg.weather === 'fog'
            ? msg.weather
            : 'clear';

        const room: RoomRecord = {
          code,
          isPrivate: Boolean(msg.isPrivate),
          hostId: playerId,
          mode,
          timeOfDay,
          weather,
          players: new Map(),
          completedMissions: new Set(),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        joinRoom(
          room,
          playerId,
          ws,
          String(msg.name || 'Student'),
          String(msg.skinId || 'sky_blazer'),
          Boolean(msg.spectating),
        );
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase().slice(0, 8);
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'room:error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.players.size >= MAX_ROOM_PLAYERS) {
          safeSend(ws, { type: 'room:error', message: 'Room is full (16/16 players).' });
          return;
        }
        joinRoom(
          room,
          playerId,
          ws,
          String(msg.name || 'Student'),
          String(msg.skinId || 'sky_blazer'),
          Boolean(msg.spectating),
        );
        return;
      }

      if (type === 'room:matchmake') {
        let openRoom = Array.from(rooms.values()).find(
          (r) => !r.isPrivate && r.players.size < MAX_ROOM_PLAYERS,
        );
        if (!openRoom) {
          const code = generateRoomCode();
          openRoom = {
            code,
            isPrivate: false,
            hostId: playerId,
            mode: 'coop',
            timeOfDay: 'day',
            weather: 'clear',
            players: new Map(),
            completedMissions: new Set(),
            createdAt: Date.now(),
          };
          rooms.set(code, openRoom);
        }
        joinRoom(
          openRoom,
          playerId,
          ws,
          String(msg.name || 'Student'),
          String(msg.skinId || 'sky_blazer'),
          Boolean(msg.spectating),
        );
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(playerId);
        safeSend(ws, { type: 'room:left' });
        return;
      }

      const code = clientToRoom.get(playerId);
      if (!code) return;
      const room = rooms.get(code);
      if (!room) return;
      const player = room.players.get(playerId);
      if (!player) return;

      if (type === 'player:update') {
        player.x = clampNum(msg.x, -120, 120, player.x);
        player.y = clampNum(msg.y, 0, 50, player.y);
        player.z = clampNum(msg.z, -120, 120, player.z);
        player.yaw = clampNum(msg.yaw, -Math.PI * 4, Math.PI * 4, player.yaw);
        player.flying = Boolean(msg.flying);
        player.invisible = Boolean(msg.invisible);
        player.hiding = Boolean(msg.hiding);
        player.trickTimer = clampNum(msg.trickTimer, 0, 2, 0);
        player.running = Boolean(msg.running);
        player.health = clampNum(msg.health, 0, 100, player.health);
        player.score = clampNum(msg.score, 0, 999999, player.score);
        if (typeof msg.skinId === 'string' && msg.skinId.length <= 32) {
          player.skinId = msg.skinId;
        }
        if (typeof msg.name === 'string') {
          player.name = sanitizeName(msg.name);
        }
        if (typeof msg.spectating === 'boolean') {
          player.spectating = msg.spectating;
        }

        broadcastRoom(
          room,
          {
            type: 'player:update',
            player: serializePlayerState(player, room.hostId),
          },
          playerId,
        );
        return;
      }

      if (type === 'world:mode' && room.hostId === playerId) {
        if (msg.timeOfDay === 'day' || msg.timeOfDay === 'sunset' || msg.timeOfDay === 'night') {
          room.timeOfDay = msg.timeOfDay;
        }
        if (msg.weather === 'clear' || msg.weather === 'rain' || msg.weather === 'windy' || msg.weather === 'fog') {
          room.weather = msg.weather;
        }
        broadcastRoom(room, {
          type: 'world:mode',
          timeOfDay: room.timeOfDay,
          weather: room.weather,
        });
        return;
      }

      if (type === 'mission:complete') {
        const missionId = String(msg.missionId || '').slice(0, 40);
        if (missionId) {
          room.completedMissions.add(missionId);
          broadcastRoom(room, {
            type: 'mission:complete',
            missionId,
            byName: player.name,
            completedMissions: Array.from(room.completedMissions),
          });
        }
        return;
      }

      if (type === 'game:event') {
        const eventText = String(msg.text || '').trim().slice(0, 80);
        if (eventText) {
          broadcastRoom(room, {
            type: 'game:event',
            playerId,
            playerName: player.name,
            text: eventText,
          });
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(playerId);
    });

    ws.on('error', () => {
      leaveCurrentRoom(playerId);
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FLYING STUDENT server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
