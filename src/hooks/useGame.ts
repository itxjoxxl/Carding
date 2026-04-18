import { useEffect, useRef, useCallback, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useProfileStore } from '@/store/profileStore';
import { useRoomStore } from '@/store/roomStore';
import { broadcastGameAction } from '@/lib/realtime';
import type { GameAction, BaseGameState, GameId } from '@/types/game';
import type { Player } from '@/types/player';

interface GameEngine {
  createInitialState: (
    players: Player[],
    options?: Record<string, unknown>,
    seed?: number,
  ) => BaseGameState;
  applyAction: (state: BaseGameState, action: GameAction) => BaseGameState;
  getLegalActions: (state: BaseGameState, playerId: string) => GameAction[];
  isTerminal: (state: BaseGameState) => boolean;
  getWinners: (state: BaseGameState) => string[];
  getBotAction: (
    state: BaseGameState,
    playerId: string,
    difficulty: string,
  ) => GameAction;
}

const engineMap: Record<GameId, () => Promise<GameEngine>> = {
  blackjack: () =>
    import('@/engine/games/blackjack') as unknown as Promise<GameEngine>,
  war: () =>
    import('@/engine/games/war') as unknown as Promise<GameEngine>,
  solitaire: () =>
    import('@/engine/games/solitaire') as unknown as Promise<GameEngine>,
  'go-fish': () =>
    import('@/engine/games/go-fish') as unknown as Promise<GameEngine>,
  'crazy-eights': () =>
    import('@/engine/games/crazy-eights') as unknown as Promise<GameEngine>,
  'old-maid': () =>
    import('@/engine/games/old-maid') as unknown as Promise<GameEngine>,
  snap: () =>
    import('@/engine/games/snap') as unknown as Promise<GameEngine>,
  'five-card-draw': () =>
    import('@/engine/games/five-card-draw') as unknown as Promise<GameEngine>,
  'texas-holdem': () =>
    import('@/engine/games/texas-holdem') as unknown as Promise<GameEngine>,
  uno: () =>
    import('@/engine/games/uno') as unknown as Promise<GameEngine>,
  rummy: () =>
    import('@/engine/games/rummy') as unknown as Promise<GameEngine>,
  'gin-rummy': () =>
    import('@/engine/games/gin-rummy') as unknown as Promise<GameEngine>,
  hearts: () =>
    import('@/engine/games/hearts') as unknown as Promise<GameEngine>,
  spades: () =>
    import('@/engine/games/spades') as unknown as Promise<GameEngine>,
};

const BOT_DELAY: Record<string, number> = {
  easy: 1200,
  medium: 800,
  hard: 400,
};

function finishState(
  engine: GameEngine,
  nextState: BaseGameState,
  gameId: GameId | null,
  myPlayerId: string | null,
  setState: (state: BaseGameState) => void,
) {
  if (!engine.isTerminal(nextState)) return;

  const winners = engine.getWinners(nextState);
  const finishedState: BaseGameState = {
    ...nextState,
    status: 'finished' as const,
    winners,
  };
  setState(finishedState);

  if (gameId && myPlayerId) {
    const isWinner = winners.includes(myPlayerId);
    const result: 'win' | 'loss' | 'draw' = winners.length === 0
      ? 'draw'
      : isWinner
        ? 'win'
        : 'loss';
    useProfileStore.getState().recordResult(gameId, result);
  }
}

export function useGame(_gameId?: string) {
  const {
    gameId,
    state,
    isOnline,
    roomCode,
    botDifficulty,
    incomingEvents,
    shiftIncomingEvent,
    clearIncomingEvents,
    _setState,
    startGame: storeStartGame,
  } = useGameStore();

  const { profile } = useProfileStore();
  const { incrementSequence } = useRoomStore();

  const engineRef = useRef<GameEngine | null>(null);
  const [engineLoaded, setEngineLoaded] = useState(false);
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processedRemoteEvents = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!gameId) return;
    const loader = engineMap[gameId];
    if (!loader) {
      console.error(`[useGame] No engine registered for gameId: ${gameId}`);
      return;
    }

    processedRemoteEvents.current.clear();
    setEngineLoaded(false);

    loader()
      .then((mod) => {
        engineRef.current = mod;
        setEngineLoaded(true);

        const current = useGameStore.getState().state;
        if (current && current.status === 'idle' && mod.createInitialState) {
          try {
            const realState = mod.createInitialState(current.players, {}, current.seed);
            _setState(realState);
          } catch (err) {
            console.error(`[useGame] createInitialState failed for ${gameId}:`, err);
            _setState({
              ...current,
              status: 'finished',
              winners: [],
              phase: 'error',
            } as BaseGameState);
          }
        }
      })
      .catch((err) => {
        console.error(`[useGame] failed to load engine for ${gameId}:`, err);
      });
  }, [gameId, _setState, clearIncomingEvents]);

  const currentPlayer = state && state.players[state.currentPlayerIndex]
    ? state.players[state.currentPlayerIndex]
    : null;

  const myPlayerId = profile?.id ?? null;
  const isMyTurn = !!currentPlayer && currentPlayer.id === myPlayerId && !currentPlayer.isBot;

  const legalActions: GameAction[] = engineRef.current && state && myPlayerId && engineLoaded
    ? engineRef.current.getLegalActions(state, myPlayerId)
    : [];

  useEffect(() => {
    if (!engineLoaded || !engineRef.current || !state || incomingEvents.length === 0) return;

    const nextEvent = incomingEvents[0];
    if (processedRemoteEvents.current.has(nextEvent.id)) {
      shiftIncomingEvent();
      return;
    }

    processedRemoteEvents.current.add(nextEvent.id);
    shiftIncomingEvent();

    const nextState = engineRef.current.applyAction(state, nextEvent.action);
    _setState(nextState);
    finishState(engineRef.current, nextState, gameId, myPlayerId, _setState);
  }, [
    incomingEvents,
    engineLoaded,
    state,
    shiftIncomingEvent,
    _setState,
    gameId,
    myPlayerId,
  ]);

  const doAction = useCallback(
    (action: GameAction) => {
      if (!engineRef.current || !state) return;

      const enrichedAction: GameAction = {
        ...action,
        playerId: action.playerId ?? myPlayerId ?? undefined,
      };

      const nextState = engineRef.current.applyAction(state, enrichedAction);
      _setState(nextState);

      if (isOnline && roomCode && myPlayerId) {
        const seq = incrementSequence();
        broadcastGameAction(roomCode, myPlayerId, seq, enrichedAction).catch((err) =>
          console.error('[useGame] broadcastGameAction failed', err),
        );
      }

      finishState(engineRef.current, nextState, gameId, myPlayerId, _setState);
    },
    [state, isOnline, roomCode, myPlayerId, _setState, incrementSequence, gameId],
  );

  useEffect(() => {
    if (!engineLoaded || !state) return;
    if (state.status !== 'active' && state.status !== 'playing') return;
    if (!currentPlayer?.isBot) return;

    const delay = BOT_DELAY[botDifficulty] ?? 800;
    const snapshotState = state;
    const snapshotPlayer = currentPlayer;

    botTimerRef.current = setTimeout(() => {
      if (!engineRef.current) return;

      try {
        const action = engineRef.current.getBotAction(
          snapshotState,
          snapshotPlayer.id,
          botDifficulty,
        );
        if (action && action.type) doAction(action);
      } catch (err) {
        console.error('[useGame] getBotAction error', err);
      }
    }, delay);

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [engineLoaded, state, currentPlayer, botDifficulty, doAction]);

  const restart = useCallback(() => {
    if (!state || !engineRef.current) return;

    try {
      processedRemoteEvents.current.clear();
      const restarted = engineRef.current.createInitialState(state.players, {}, state.seed);
      _setState(restarted);
      clearIncomingEvents();
    } catch (err) {
      console.error('[useGame] restart failed', err);
      storeStartGame(state.gameId, state.players, {}, state.seed);
    }
  }, [state, _setState, storeStartGame, clearIncomingEvents]);

  return {
    state,
    legalActions,
    doAction,
    isMyTurn,
    currentPlayer,
    engineLoaded,
    restart,
    startGame: storeStartGame,
  };
}
