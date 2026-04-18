import { useEffect, useCallback } from 'react';
import { useRoomStore } from '@/store/roomStore';
import { useGameStore } from '@/store/gameStore';
import { useProfileStore } from '@/store/profileStore';
import { useUIStore } from '@/store/uiStore';
import {
  subscribeToRoom,
  createRoom as realtimeCreateRoom,
  joinRoom as realtimeJoinRoom,
  leaveRoom as realtimeLeaveRoom,
  setPlayerReady as realtimeSetPlayerReady,
  broadcastGameStarted,
  getRoomState,
  updateRoomState,
} from '@/lib/realtime';
import type { Player } from '@/types/player';
import type { Room, RoomPlayer } from '@/types/room';

function deriveRoomSeed(room: Room): number {
  const source = `${room.id}:${room.code}:${room.gameId}:${room.players
    .slice()
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((player) => `${player.playerId}:${player.seatIndex}`)
    .join('|')}`;

  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function buildOrderedPlayers(room: Room, localProfileId?: string): Player[] {
  return [...room.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((roomPlayer, index) => ({
      id: roomPlayer.playerId,
      name: roomPlayer.name,
      avatar: roomPlayer.avatar,
      isBot: false,
      isLocal: roomPlayer.playerId === localProfileId,
      seatIndex: index,
    }));
}

export function useRoom(code?: string) {
  const roomStore = useRoomStore();
  const gameStore = useGameStore();
  const { profile } = useProfileStore();
  const showToast = useUIStore((state) => state.showToast);

  useEffect(() => {
    if (!code) return;

    let cancelled = false;

    const syncRoom = async () => {
      const freshRoom = await getRoomState(code);
      if (!cancelled && freshRoom) {
        roomStore.setRoom(freshRoom);
      }
    };

    void syncRoom();
    const interval = window.setInterval(syncRoom, 1200);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [code, roomStore]);

  useEffect(() => {
    if (!code) return;

    const unsubscribe = subscribeToRoom(code, {
      onPlayerJoin(player: RoomPlayer) {
        roomStore.addPlayer(player);
        if (player.playerId !== profile?.id) {
          showToast(`${player.name} joined the room.`, 'info');
        }
      },

      onPlayerLeave(playerId: string, playerName?: string) {
        roomStore.removePlayer(playerId);
        if (playerId !== profile?.id) {
          showToast(`${playerName ?? 'A player'} left the room.`, 'info');
        }
      },

      onGameAction(event) {
        gameStore.enqueueIncomingEvent(event);
      },

      onGameStarted({ seed, playerOrder }) {
        const room = useRoomStore.getState().room;
        if (!room) return;

        const orderedRoomPlayers = playerOrder
          .map((playerId) => room.players.find((player) => player.playerId === playerId))
          .filter((player): player is RoomPlayer => !!player);

        const orderedPlayers: Player[] = orderedRoomPlayers.map((roomPlayer, index) => ({
          id: roomPlayer.playerId,
          name: roomPlayer.name,
          avatar: roomPlayer.avatar,
          isBot: false,
          isLocal: roomPlayer.playerId === profile?.id,
          seatIndex: index,
        }));

        gameStore.startGame(room.gameId as import('@/types/game').GameId, orderedPlayers, {}, seed);
        gameStore.setOnlineMode(room.code);
      },

      onGameEnded({ reason }) {
        const state = gameStore.state;
        if (!state) return;

        if (reason === 'player-left') {
          showToast('A player left, so the room has been reset.', 'info');
        }

        gameStore._setState({ ...state, status: 'ended', winners: [] });
      },
    });

    return unsubscribe;
  }, [code, profile?.id, gameStore, roomStore, showToast]);

  useEffect(() => {
    const room = roomStore.room;
    if (!room || room.phase !== 'playing') return;
    if (gameStore.gameId) return;

    const orderedPlayers = buildOrderedPlayers(room, profile?.id);
    const seed = deriveRoomSeed(room);
    gameStore.startGame(room.gameId as import('@/types/game').GameId, orderedPlayers, {}, seed);
    gameStore.setOnlineMode(room.code);
  }, [roomStore.room, profile?.id, gameStore]);

  const createRoom = useCallback(
    async (gameId: string, maxPlayers: number) => {
      if (!profile) return null;

      const hostPlayer: Player = {
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        isBot: false,
        isLocal: true,
        seatIndex: 0,
      };

      const room = await realtimeCreateRoom(gameId, hostPlayer, maxPlayers);
      if (room) {
        roomStore.setRoom(room);
        useRoomStore.setState({ isHost: true });
      }
      return room;
    },
    [profile, roomStore],
  );

  const joinRoom = useCallback(
    async (roomCode: string) => {
      if (!profile) return null;

      const player: Player = {
        id: profile.id,
        name: profile.name,
        avatar: profile.avatar,
        isBot: false,
        isLocal: true,
        seatIndex: 0,
      };

      const room = await realtimeJoinRoom(roomCode, player);
      if (room) {
        roomStore.setRoom(room);
        useRoomStore.setState({ isHost: room.hostPlayerId === profile.id });
      }
      return room;
    },
    [profile, roomStore],
  );

  const leaveRoom = useCallback(async () => {
    const room = roomStore.room;
    if (!room || !profile) return null;

    const nextRoom = await realtimeLeaveRoom(room.code, profile.id);
    roomStore.clearRoom();
    gameStore.endGame();
    return nextRoom;
  }, [roomStore, gameStore, profile]);

  const setReady = useCallback(async () => {
    if (!code || !profile) return;
    roomStore.setPlayerReady(profile.id);
    await realtimeSetPlayerReady(code, profile.id);
  }, [code, profile, roomStore]);

  const startGame = useCallback(async () => {
    const room = roomStore.room;
    if (!room || !profile || room.hostPlayerId !== profile.id) return;

    const seed = deriveRoomSeed(room);
    const playerOrder = [...room.players]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((player) => player.playerId);

    await updateRoomState(room.id, { phase: 'playing' });
    await broadcastGameStarted(room.code, seed, playerOrder);

    const orderedPlayers = buildOrderedPlayers(room, profile.id);
    gameStore.startGame(room.gameId as import('@/types/game').GameId, orderedPlayers, {}, seed);
    gameStore.setOnlineMode(room.code);
  }, [roomStore, gameStore, profile]);

  return {
    room: roomStore.room,
    isHost: roomStore.isHost,
    createRoom,
    joinRoom,
    leaveRoom,
    setReady,
    startGame,
  };
}
