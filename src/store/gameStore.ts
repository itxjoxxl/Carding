import { create } from 'zustand';
import type { Player, BotDifficulty } from '@/types/player';
import type { GameAction, BaseGameState, GameId } from '@/types/game';
import type { GameEvent } from '@/types/room';

interface IncomingGameEvent {
  id: string;
  action: GameAction;
  playerId: string;
  sequence: number;
}

interface GameStore {
  gameId: GameId | null;
  state: BaseGameState | null;
  isOnline: boolean;
  roomCode: string | null;
  botDifficulty: BotDifficulty;
  incomingEvents: IncomingGameEvent[];
  startGame(
    gameId: GameId,
    players: Player[],
    options?: Record<string, unknown>,
    seed?: number
  ): void;
  enqueueIncomingEvent(event: GameEvent): void;
  shiftIncomingEvent(): void;
  clearIncomingEvents(): void;
  setOnlineMode(roomCode: string): void;
  endGame(): void;
  setBotDifficulty(d: BotDifficulty): void;
  _setState(state: BaseGameState): void;
}

export const useGameStore = create<GameStore>()((set, get) => ({
  gameId: null,
  state: null,
  isOnline: false,
  roomCode: null,
  botDifficulty: 'medium',
  incomingEvents: [],

  startGame(
    gameId: GameId,
    players: Player[],
    _options?: Record<string, unknown>,
    seed?: number,
  ) {
    const now = new Date().toISOString();
    const baseState: BaseGameState = {
      gameId,
      players,
      currentPlayerIndex: 0,
      phase: 'waiting',
      status: 'idle',
      winners: [],
      scores: Object.fromEntries(players.map((player) => [player.id, 0])),
      turnCount: 0,
      seed,
      createdAt: now,
      updatedAt: now,
    };

    set({
      gameId,
      state: baseState,
      isOnline: get().isOnline,
      incomingEvents: [],
    });
  },

  enqueueIncomingEvent(event: GameEvent) {
    set((state) => ({
      incomingEvents: [
        ...state.incomingEvents,
        {
          id: `${event.playerId}:${event.sequence}`,
          action: event.action,
          playerId: event.playerId,
          sequence: event.sequence,
        },
      ],
    }));
  },

  shiftIncomingEvent() {
    set((state) => ({ incomingEvents: state.incomingEvents.slice(1) }));
  },

  clearIncomingEvents() {
    set({ incomingEvents: [] });
  },

  setOnlineMode(roomCode: string) {
    set({ isOnline: true, roomCode });
  },

  endGame() {
    set({
      gameId: null,
      state: null,
      isOnline: false,
      roomCode: null,
      incomingEvents: [],
    });
  },

  setBotDifficulty(d: BotDifficulty) {
    set({ botDifficulty: d });
  },

  _setState(state: BaseGameState) {
    set({ state });
  },
}));
