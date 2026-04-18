import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/hooks/useGame';
import Card from '@/components/card/Card';
import GameHUD from '@/components/game/GameHUD';
import ResultOverlay from '@/components/game/ResultOverlay';
import Button from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import ActivityFeed from '@/components/game/ActivityFeed';
import { useGameLog } from '@/hooks/useGameLog';
import type { BoardProps } from '../GameBoard';

export default function BlackjackBoard({ gameId }: BoardProps) {
  const navigate = useNavigate();
  const { state, legalActions, doAction, isMyTurn, restart } = useGame(gameId);
  const [betAmount, setBetAmount] = useState(25);
  const logEntries = useGameLog(state, gameId);

  if (!state) return null;

  const bj = state as any;
  const phase = bj.phase;
  const dealerHand = bj.dealerHand ?? [];
  const localPlayer = state.players.find((p: any) => p.isLocal);
  const bjPlayer = localPlayer ? (bj.bjPlayers ?? []).find((p: any) => p.playerId === localPlayer.id) : null;
  const activeHand = bjPlayer?.hands?.[bjPlayer?.activeHandIndex ?? 0];
  const handCards = activeHand?.cards ?? [];
  const chips = bjPlayer?.chips ?? 1000;

  // Proper blackjack hand value with ace handling
  function calcHandValue(cards: any[]): number {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      if (['J', 'Q', 'K'].includes(c.rank)) { total += 10; }
      else if (c.rank === 'A') { total += 11; aces++; }
      else { const v = parseInt(c.rank, 10); total += Number.isNaN(v) ? 0 : v; }
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  const handValue = calcHandValue(handCards);
  const dealerVisibleCards = phase === 'payout' || phase === 'dealer' ? dealerHand : dealerHand.filter((c: any) => c.faceUp);
  const dealerValue = calcHandValue(dealerVisibleCards);

  const winners = state.winners.map((wid: string) => state.players.find((p: any) => p.id === wid)).filter(Boolean) as any[];
  const isWinner = localPlayer ? state.winners.includes(localPlayer.id) : false;
  const gameOver = state.status === 'finished' || state.status === 'ended';
  const CHIP_VALUES = [5, 10, 25, 50, 100];

  function handleAction(type: string, extra?: Record<string, unknown>) {
    doAction({ type, payload: extra ?? {} });
  }

  return (
    <div className="relative w-full h-full bg-felt flex flex-col overflow-hidden">
      <GameHUD
        gameId={gameId}
        currentPlayerName={state.players[state.currentPlayerIndex]?.name ?? ''}
        isMyTurn={isMyTurn}
        onExit={() => navigate('/')}
      />

      <ActivityFeed entries={logEntries} />

      <div className="flex-1 flex flex-col game-safe-top game-safe-bottom px-4 pb-6">
        <div className="flex flex-col items-center pt-2 pb-4 min-h-[210px]">
          <div className="text-white/50 text-xs font-ui uppercase tracking-[0.25em] mb-3">
            Dealer {dealerVisibleCards.length > 0 && <span className="text-white/80 font-bold"> — {dealerValue}</span>}
            {phase === 'payout' && dealerValue > 21 && <span className="text-red-400 font-bold"> (Bust!)</span>}
          </div>
          <div className="flex gap-2 justify-center flex-wrap px-2 min-h-[100px] items-start">
            {dealerHand.map((card: any, i: number) => (
              <Card key={card.id} card={card} faceUp={i !== 0 || phase === 'dealer' || phase === 'payout'} size="md" />
            ))}
          </div>
          {phase === 'dealer' && <div className="mt-2 text-white/60 text-sm font-ui animate-pulse">Dealer playing...</div>}
          {phase === 'payout' && activeHand?.result && (
            <div className={cn('mt-3 text-lg font-bold font-ui px-4 py-1.5 rounded-full', {
              'bg-green-600/80 text-white': activeHand.result === 'win' || activeHand.result === 'blackjack',
              'bg-red-700/80 text-white': activeHand.result === 'lose' || activeHand.result === 'bust',
              'bg-yellow-600/80 text-white': activeHand.result === 'push',
            })}>
              {activeHand.result === 'blackjack' ? '🃏 Blackjack! +$' + Math.floor(activeHand.bet * 1.5)
                : activeHand.result === 'win' ? `✅ You win! +$${activeHand.bet}`
                : activeHand.result === 'push' ? '🤝 Push'
                : activeHand.result === 'bust' ? '💥 Bust'
                : `❌ Dealer wins`}
            </div>
          )}
        </div>

        <div className="flex justify-center mb-4">
          <div className="bg-black/35 rounded-full px-4 py-1.5 text-sm text-yellow-400 font-bold font-ui shadow-lg">
            💰 ${activeHand?.bet ?? betAmount}
          </div>
        </div>

        <div className="mt-auto flex flex-col items-center gap-3">
          <div className="text-white/50 text-xs font-ui uppercase tracking-[0.25em] text-center">
            Your Hand {handCards.length > 0 && <span className="text-yellow-400 font-bold"> — {handValue}{handValue === 21 ? ' 🎯' : ''}</span>}
          </div>
          <div className="flex gap-2 justify-center flex-wrap px-2 min-h-[100px] items-start">
            {handCards.map((card: any) => (
              <Card key={card.id} card={card} faceUp size="md" />
            ))}
          </div>

          {phase === 'betting' && isMyTurn && (
            <div className="flex flex-col items-center gap-3 w-full pt-2">
              <div className="text-white/60 text-sm font-ui">Chips: <span className="text-yellow-400 font-bold">${chips}</span></div>
              <div className="flex gap-2 flex-wrap justify-center">
                {CHIP_VALUES.map((v) => (
                  <button
                    key={v}
                    onClick={() => setBetAmount(v)}
                    className={cn(
                      'w-12 h-12 rounded-full font-bold text-sm border-2 transition-all shadow-md',
                      betAmount === v ? 'bg-yellow-500 text-yellow-900 border-yellow-300 scale-110' : 'bg-blue-900 text-white border-blue-600',
                    )}
                  >
                    ${v}
                  </button>
                ))}
              </div>
              <Button variant="gold" size="lg" onClick={() => handleAction('bet', { amount: betAmount })}>
                Place Bet ${betAmount}
              </Button>
            </div>
          )}

          {phase === 'player' && isMyTurn && (
            <div className="flex gap-2 flex-wrap justify-center px-4 pt-2">
              {legalActions.map((a: any) => {
                const labels: Record<string, string> = {
                  hit: 'Hit',
                  stand: 'Stand',
                  double: 'Double',
                  split: 'Split',
                  insurance: 'Insurance',
                  'no-insurance': 'No Insurance',
                };
                return (
                  <Button
                    key={a.type}
                    variant={a.type === 'stand' ? 'danger' : a.type === 'hit' ? 'gold' : 'secondary'}
                    onClick={() => doAction(a)}
                  >
                    {labels[a.type] ?? a.type}
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ResultOverlay
        visible={gameOver}
        winners={winners}
        isLocalPlayerWinner={isWinner}
        scores={state.scores}
        players={state.players}
        onPlayAgain={restart}
        onExit={() => navigate('/')}
      />
    </div>
  );
}
