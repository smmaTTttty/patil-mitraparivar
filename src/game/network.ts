import type { RemotePlayer, RoomInfo, TimeOfDay, WeatherMode } from './types';

export type NetworkStatus = 'offline' | 'connecting' | 'connected';

export interface NetworkCallbacks {
  onStatusChange: (status: NetworkStatus) => void;
  onRoomJoined: (room: RoomInfo, selfId: string, players: RemotePlayer[]) => void;
  onRoomLeft: () => void;
  onRoomError: (message: string) => void;
  onPlayerJoin: (player: RemotePlayer, room: RoomInfo) => void;
  onPlayerLeave: (playerId: string, name: string, room: RoomInfo) => void;
  onPlayerUpdate: (player: RemotePlayer) => void;
  onWorldMode: (timeOfDay: TimeOfDay, weather: WeatherMode) => void;
  onMissionBroadcast: (missionId: string, byName: string) => void;
  onGameEvent: (playerName: string, text: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: NetworkStatus = 'offline';
  private callbacks: NetworkCallbacks;
  private selfId: string | null = null;
  private lastSendAt = 0;
  private reconnectTimer: number | null = null;
  private shouldReconnect = false;
  private pendingAction: Record<string, unknown> | null = null;
  public room: RoomInfo | null = null;
  public remotePlayers = new Map<string, RemotePlayer>();

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  public getStatus(): NetworkStatus {
    return this.status;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    this.setStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        this.setStatus('connected');
        if (this.pendingAction) {
          socket.send(JSON.stringify(this.pendingAction));
          this.pendingAction = null;
        }
      };

      socket.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      socket.onclose = () => {
        this.ws = null;
        this.setStatus('offline');
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };

      socket.onerror = () => {
        // Close event handles reconnect
      };
    } catch {
      this.setStatus('offline');
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect) this.connect();
    }, 2500);
  }

  private setStatus(status: NetworkStatus): void {
    this.status = status;
    this.callbacks.onStatusChange(status);
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingAction = payload;
      this.connect();
    }
  }

  public createRoom(opts: {
    name: string;
    skinId: string;
    isPrivate: boolean;
    mode: 'coop' | 'race' | 'survival';
    timeOfDay: TimeOfDay;
    weather: WeatherMode;
    spectating?: boolean;
  }): void {
    this.send({ type: 'room:create', ...opts });
  }

  public joinRoom(opts: { code: string; name: string; skinId: string; spectating?: boolean }): void {
    this.send({ type: 'room:join', ...opts });
  }

  public quickMatch(opts: { name: string; skinId: string; spectating?: boolean }): void {
    this.send({ type: 'room:matchmake', ...opts });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.room = null;
    this.remotePlayers.clear();
    this.callbacks.onRoomLeft();
  }

  public sendPlayerUpdate(payload: {
    name: string;
    skinId: string;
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
    spectating: boolean;
  }): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastSendAt < 66) return; // ~15Hz throttled updates
    this.lastSendAt = now;
    this.ws.send(JSON.stringify({ type: 'player:update', ...payload }));
  }

  public sendWorldMode(timeOfDay: TimeOfDay, weather: WeatherMode): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'world:mode', timeOfDay, weather }));
  }

  public sendMissionComplete(missionId: string): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'mission:complete', missionId }));
  }

  public sendEvent(text: string): void {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'game:event', text }));
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const type = String(msg.type || '');
    switch (type) {
      case 'connected':
        this.selfId = String(msg.selfId || '');
        break;
      case 'room:joined': {
        this.selfId = String(msg.selfId || this.selfId || '');
        const room = msg.room as RoomInfo;
        const players = (msg.players as RemotePlayer[]) || [];
        this.room = room;
        this.remotePlayers.clear();
        for (const p of players) {
          if (p.id !== this.selfId) this.remotePlayers.set(p.id, p);
        }
        this.callbacks.onRoomJoined(room, this.selfId, players);
        break;
      }
      case 'room:left':
        this.room = null;
        this.remotePlayers.clear();
        this.callbacks.onRoomLeft();
        break;
      case 'room:error':
        this.callbacks.onRoomError(String(msg.message || 'Could not join room.'));
        break;
      case 'player:join': {
        const player = msg.player as RemotePlayer;
        const room = msg.room as RoomInfo;
        this.room = room;
        if (player && player.id !== this.selfId && !this.remotePlayers.has(player.id)) {
          this.remotePlayers.set(player.id, player);
        }
        this.callbacks.onPlayerJoin(player, room);
        break;
      }
      case 'player:leave': {
        const id = String(msg.playerId || '');
        const name = String(msg.name || 'Student');
        const room = msg.room as RoomInfo;
        this.room = room;
        this.remotePlayers.delete(id);
        this.callbacks.onPlayerLeave(id, name, room);
        break;
      }
      case 'player:update': {
        const player = msg.player as RemotePlayer;
        if (player && player.id !== this.selfId) {
          this.remotePlayers.set(player.id, player);
          this.callbacks.onPlayerUpdate(player);
        }
        break;
      }
      case 'world:mode':
        this.callbacks.onWorldMode(msg.timeOfDay as TimeOfDay, msg.weather as WeatherMode);
        break;
      case 'mission:complete':
        this.callbacks.onMissionBroadcast(String(msg.missionId || ''), String(msg.byName || 'Teammate'));
        break;
      case 'game:event':
        this.callbacks.onGameEvent(String(msg.playerName || 'Player'), String(msg.text || ''));
        break;
    }
  }

  public dispose(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
