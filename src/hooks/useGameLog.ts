import { useEffect, useRef, useState } from 'react';

export interface LogEntry {
  id: string;
  text: string;
  emoji?: string;
  timestamp: number;
  highlight?: boolean;
}

// Keeps a rolling log of game events for display
export function useGameLog(state: any, gameId: string): LogEntry[] {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const prevStateRef = useRef<any>(null);
  const idCounter = useRef(0);

  function addEntry(text: string, emoji?: string, highlight?: boolean) {
    const entry: LogEntry = {
      id: `log-${++idCounter.current}`,
      text,
      emoji,
      timestamp: Date.now(),
      highlight,
    };
    setEntries((prev) => [...prev.slice(-4), entry]);
  }

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (!prev || !state) return;

    const localPlayer = state.players?.find((p: any) => p.isLocal);

    // Generic turn change detection
    if (prev.currentPlayerIndex !== state.currentPlayerIndex) {
      const prevPlayer = prev.players?.[prev.currentPlayerIndex];
      const currPlayer = state.players?.[state.currentPlayerIndex];
      if (prevPlayer && !prevPlayer.isLocal) {
        // An opponent just took their turn — try to detect what changed
        const name = prevPlayer.name ?? 'Opponent';

        // Hearts/Spades/Rummy: card was played to center
        if (state.trick !== undefined || state.center !== undefined || state.lastTrick !== undefined) {
          const prevTrick = prev.trick ?? prev.center ?? [];
          const currTrick = state.trick ?? state.center ?? [];
          if (currTrick.length > prevTrick.length) {
            addEntry(`${name} played a card`, '🃏');
          }
        }

        // Go Fish: detect ask
        if (gameId === 'go-fish' && state.lastAsk) {
          addEntry(`${name} asked for ${state.lastAsk}s`, '🐟');
        }

        // War: reveal
        if (gameId === 'war') {
          addEntry(`${name} flipped a card`, '⚔️');
        }
      }
    }

    // Hands changed — card drawn or played
    if (state.hands && prev.hands) {
      for (const player of (state.players ?? [])) {
        if (player.isLocal) continue;
        const name = player.name ?? 'Opponent';
        const prevCount = (prev.hands[player.id] ?? []).length;
        const currCount = (state.hands[player.id] ?? []).length;
        if (currCount < prevCount) {
          addEntry(`${name} played ${prevCount - currCount} card${prevCount - currCount > 1 ? 's' : ''}`, '▶️');
        } else if (currCount > prevCount) {
          addEntry(`${name} drew ${currCount - prevCount} card${currCount - prevCount > 1 ? 's' : ''}`, '🎴');
        }
      }
    }

    // UNO-specific
    if (gameId === 'uno' && state.drawPending !== prev.drawPending && state.drawPending > 0) {
      const player = state.players?.[prev.currentPlayerIndex];
      if (player && !player.isLocal) {
        addEntry(`${player.name} played +${state.drawPending}!`, '⚡', true);
      }
    }

    // Blackjack payout
    if (gameId === 'blackjack' && state.phase === 'payout' && prev.phase !== 'payout') {
      const dealerVal = (state.dealerHand ?? []).reduce((s: number, c: any) => {
        if (['J','Q','K'].includes(c.rank)) return s + 10;
        if (c.rank === 'A') return s + 11;
        return s + (parseInt(c.rank) || 0);
      }, 0);
      if (dealerVal > 21) addEntry('Dealer busts!', '💥', true);
      else addEntry(`Dealer stands at ${dealerVal}`, '🃏');
    }

    // Someone went out / won a round
    if (state.status !== prev.status && state.status === 'finished') {
      const winner = state.winners?.[0];
      const winnerPlayer = state.players?.find((p: any) => p.id === winner);
      if (winnerPlayer) {
        if (winnerPlayer.isLocal) addEntry('You won! 🎉', '🏆', true);
        else addEntry(`${winnerPlayer.name} wins!`, '🏆', true);
      }
    }
  }, [state, gameId]);

  return entries;
}
