import { supabase } from './supabase';
import type { Room, RoomPlayer, GameEvent } from '@/types/room';
import type { GameAction } from '@/types/game';
import type { Player } from '@/types/player';

const SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

type ListenerSet = Set<RoomCallbacks>;
interface ManagedRoomChannel {
  channel: any;
  listeners: ListenerSet;
  ready: Promise<void>;
}

const managedRoomChannels = new Map<string, ManagedRoomChannel>();

function dispatchToListeners(code: string, fn: (callbacks: RoomCallbacks) => void) {
  const managed = managedRoomChannels.get(code);
  if (!managed) return;

  for (const callbacks of managed.listeners) {
    try {
      fn(callbacks);
    } catch (err) {
      console.error('[realtime] listener callback failed', err);
    }
  }
}

function getOrCreateRoomChannel(code: string): ManagedRoomChannel | null {
  if (!supabase) return null;

  const existing = managedRoomChannels.get(code);
  if (existing) return existing;

  const channel = supabase.channel(`room:${code}`, {
    config: { broadcast: { self: false, ack: true } },
  });

  channel
    .on('broadcast', { event: 'player_join' }, ({ payload }: { payload: RoomPlayer }) => {
      dispatchToListeners(code, (callbacks) => callbacks.onPlayerJoin?.(payload));
    })
    .on('broadcast', { event: 'player_leave' }, ({ payload }: { payload: { playerId: string; name?: string } }) => {
      dispatchToListeners(code, (callbacks) => callbacks.onPlayerLeave?.(payload.playerId, payload.name));
    })
    .on('broadcast', { event: 'game_action' }, ({ payload }: { payload: GameEvent }) => {
      dispatchToListeners(code, (callbacks) => callbacks.onGameAction?.(payload));
    })
    .on('broadcast', { event: 'game_started' }, ({ payload }: { payload: { seed: number; playerOrder: string[] } }) => {
      dispatchToListeners(code, (callbacks) => callbacks.onGameStarted?.(payload));
    })
    .on('broadcast', { event: 'game_ended' }, ({ payload }: { payload: { winners: string[]; reason?: string } }) => {
      dispatchToListeners(code, (callbacks) => callbacks.onGameEnded?.(payload));
    });

  const ready = new Promise<void>((resolve) => {
    channel.subscribe((status: string) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        resolve();
      }
    });
  });

  const managed: ManagedRoomChannel = {
    channel,
    listeners: new Set(),
    ready,
  };

  managedRoomChannels.set(code, managed);
  return managed;
}

async function sendBroadcast(code: string, event: string, payload: unknown): Promise<void> {
  const managed = getOrCreateRoomChannel(code);
  if (!managed) return;

  await managed.ready;
  await managed.channel.send({
    type: 'broadcast',
    event,
    payload,
  });
}

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return code;
}

function normalizePlayers(players: RoomPlayer[]): RoomPlayer[] {
  return players.map((player, index) => ({
    ...player,
    seatIndex: index,
  }));
}

export async function createRoom(
  gameId: string,
  hostPlayer: Player,
  maxPlayers: number
): Promise<Room | null> {
  if (!supabase) return null;

  const code = generateRoomCode();
  const hostRoomPlayer: RoomPlayer = {
    playerId: hostPlayer.id,
    name: hostPlayer.name,
    avatar: hostPlayer.avatar,
    seatIndex: hostPlayer.seatIndex ?? 0,
    isReady: false,
  };

  const room: Room = {
    id: crypto.randomUUID(),
    code,
    gameId,
    hostPlayerId: hostPlayer.id,
    phase: 'waiting',
    maxPlayers,
    players: [hostRoomPlayer],
  };

  const { data, error } = await supabase
    .from('rooms')
    .insert({ ...room, players: room.players })
    .select()
    .single();

  if (error) {
    console.error('[realtime] createRoom error', error);
    return null;
  }

  return data as Room;
}

export async function joinRoom(
  code: string,
  player: Player
): Promise<Room | null> {
  if (!supabase) return null;

  const existing = await getRoomState(code);
  if (!existing) return null;

  if (existing.phase !== 'waiting') {
    console.warn('[realtime] joinRoom: cannot join — game already in progress');
    return null;
  }

  if (existing.players.length >= existing.maxPlayers) {
    console.warn('[realtime] joinRoom: room is full');
    return null;
  }

  if (existing.players.some((p) => p.playerId === player.id)) {
    return existing;
  }

  const newPlayer: RoomPlayer = {
    playerId: player.id,
    name: player.name,
    avatar: player.avatar,
    seatIndex: existing.players.length,
    isReady: false,
  };

  const updatedPlayers = normalizePlayers([...existing.players, newPlayer]);

  const { data, error } = await supabase
    .from('rooms')
    .update({ players: updatedPlayers })
    .eq('code', code)
    .select()
    .single();

  if (error) {
    console.error('[realtime] joinRoom error', error);
    return null;
  }

  await sendBroadcast(code, 'player_join', newPlayer);
  return data as Room;
}

export async function leaveRoom(
  code: string,
  playerId: string
): Promise<Room | null> {
  if (!supabase) return null;

  const existing = await getRoomState(code);
  if (!existing) return null;

  const leavingPlayer = existing.players.find((player) => player.playerId === playerId);
  const remainingPlayers = normalizePlayers(
    existing.players.filter((player) => player.playerId !== playerId),
  );

  if (!leavingPlayer) {
    return existing;
  }

  if (remainingPlayers.length === 0) {
    const { error } = await supabase.from('rooms').delete().eq('id', existing.id);
    if (error) {
      console.error('[realtime] leaveRoom delete error', error);
      return existing;
    }

    await sendBroadcast(code, 'player_leave', { playerId, name: leavingPlayer.name });
    return null;
  }

  const hostPlayerId = existing.hostPlayerId === playerId
    ? remainingPlayers[0]?.playerId ?? existing.hostPlayerId
    : existing.hostPlayerId;

  const phase = existing.phase === 'playing' ? 'waiting' : existing.phase;
  const players = existing.phase === 'playing'
    ? remainingPlayers.map((player) => ({ ...player, isReady: false }))
    : remainingPlayers;

  const nextRoom: Partial<Room> = {
    hostPlayerId,
    phase,
    players,
  };

  const { data, error } = await supabase
    .from('rooms')
    .update(nextRoom)
    .eq('id', existing.id)
    .select()
    .single();

  if (error) {
    console.error('[realtime] leaveRoom update error', error);
    return existing;
  }

  await sendBroadcast(code, 'player_leave', { playerId, name: leavingPlayer.name });

  if (existing.phase === 'playing') {
    await sendBroadcast(code, 'game_ended', {
      winners: [],
      reason: 'player-left',
    });
  }

  return data as Room;
}

export async function getRoomState(code: string): Promise<Room | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code)
    .single();

  if (error) {
    console.error('[realtime] getRoomState error', error);
    return null;
  }

  return data as Room;
}

export async function updateRoomState(
  roomId: string,
  state: Partial<Room>
): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase
    .from('rooms')
    .update(state)
    .eq('id', roomId);

  if (error) {
    console.error('[realtime] updateRoomState error', error);
  }
}

export async function setPlayerReady(
  code: string,
  playerId: string
): Promise<void> {
  if (!supabase) return;

  const room = await getRoomState(code);
  if (!room) return;

  const updatedPlayers = room.players.map((player) =>
    player.playerId === playerId ? { ...player, isReady: true } : player,
  );

  const { error } = await supabase
    .from('rooms')
    .update({ players: updatedPlayers })
    .eq('code', code);

  if (error) {
    console.error('[realtime] setPlayerReady error', error);
  }
}

export interface RoomCallbacks {
  onPlayerJoin?: (player: RoomPlayer) => void;
  onPlayerLeave?: (playerId: string, name?: string) => void;
  onGameAction?: (event: GameEvent) => void;
  onGameStarted?: (payload: { seed: number; playerOrder: string[] }) => void;
  onGameEnded?: (payload: { winners: string[]; reason?: string }) => void;
}

export function subscribeToRoom(
  code: string,
  callbacks: RoomCallbacks,
): () => void {
  const managed = getOrCreateRoomChannel(code);
  if (!managed) return () => {};

  managed.listeners.add(callbacks);

  return () => {
    const current = managedRoomChannels.get(code);
    if (!current) return;

    current.listeners.delete(callbacks);

    if (current.listeners.size === 0) {
      void supabase?.removeChannel(current.channel);
      managedRoomChannels.delete(code);
    }
  };
}

export async function broadcastGameAction(
  code: string,
  playerId: string,
  sequence: number,
  action: GameAction,
): Promise<void> {
  await sendBroadcast(code, 'game_action', { roomId: code, sequence, playerId, action } satisfies GameEvent);
}

export async function broadcastGameStarted(
  code: string,
  seed: number,
  playerOrder: string[],
): Promise<void> {
  await sendBroadcast(code, 'game_started', { seed, playerOrder });
}

export async function broadcastGameEnded(
  code: string,
  winners: string[],
  reason?: string,
): Promise<void> {
  await sendBroadcast(code, 'game_ended', { winners, reason });
}
