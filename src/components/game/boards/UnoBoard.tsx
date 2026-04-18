import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '@/hooks/useGame';
import UnoCardComponent from '@/components/card/UnoCardComponent';
import GameHUD from '@/components/game/GameHUD';
import ResultOverlay from '@/components/game/ResultOverlay';
import Avatar from '@/components/ui/Avatar';
import ActivityFeed from '@/components/game/ActivityFeed';
import { useGameLog } from '@/hooks/useGameLog';
import { cn } from '@/lib/cn';
import type { BoardProps } from '../GameBoard';
import type { UnoColor } from '@/types';

const COLOR_STYLES: Record<string, string> = {
  red: 'bg-red-600 border-red-400',
  yellow: 'bg-yellow-400 border-yellow-200',
  green: 'bg-green-600 border-green-400',
  blue: 'bg-blue-600 border-blue-400',
};

export default function UnoBoard({ gameId }: BoardProps) {
  const navigate = useNavigate();
  const { state, legalActions, doAction, isMyTurn, restart } = useGame(gameId);
  const [choosingColor, setChoosingColor] = useState(false);
  const [pendingCard, setPendingCard] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const logEntries = useGameLog(state, gameId);

  if (!state) return null;

  const uno = state as any;
  const localPlayer = state.players.find((p: any) => p.isLocal);
  const opponents = state.players.filter((p: any) => !p.isLocal);
  const localHand: any[] = localPlayer ? (uno.hands?.[localPlayer.id] ?? []) : [];
  const drawPile: any[] = uno.drawPile ?? [];
  const discardPile: any[] = uno.discardPile ?? [];
  const topCard = discardPile[discardPile.length - 1];
  const currentColor: UnoColor = uno.currentColor ?? 'red';
  const direction = uno.direction === 1 ? '→' : '←';
  const phase = uno.phase;

  const gameOver = state.status === 'finished' || state.status === 'ended';
  const winners = state.winners.map((wid: string) => state.players.find((p: any) => p.id === wid)).filter(Boolean) as any[];
  const isWinner = localPlayer ? state.winners.includes(localPlayer.id) : false;

  const colorBg: Record<UnoColor, string> = {
    red: 'bg-red-700',
    yellow: 'bg-yellow-500',
    green: 'bg-green-700',
    blue: 'bg-blue-700',
    wild: 'bg-purple-700',
  };

  function handlePlayCard(cardId: string) {
    const card = localHand.find((c: any) => c.id === cardId);
    if (!card) return;
    if (card.color === 'wild') {
      setPendingCard(cardId);
      setChoosingColor(true);
    } else {
      doAction({ type: 'play', payload: { cardId } });
      setSelectedCardId(null);
    }
  }

  function handleCardTap(cardId: string) {
    if (!isMyTurn) return;
    const canPlay = legalActions.some((a: any) => a.type === 'play' && (a.payload as any)?.cardId === cardId);
    if (!canPlay) return;

    if (selectedCardId === cardId) {
      // Second tap = play
      handlePlayCard(cardId);
    } else {
      setSelectedCardId(cardId);
    }
  }

  function handleChooseColor(color: UnoColor) {
    if (pendingCard) doAction({ type: 'play', payload: { cardId: pendingCard, chosenColor: color } });
    else doAction({ type: 'choose-color', payload: { color } });
    setChoosingColor(false);
    setPendingCard(null);
    setSelectedCardId(null);
  }

  const hasUno = localHand.length === 2;

  // Fan layout dimensions
  const count = localHand.length;
  const CARD_W = 60;
  const CARD_H = 84;
  const maxVisible = 340;
  const visibleWidth = count > 1 ? Math.min(CARD_W * 0.38, (maxVisible - CARD_W) / (count - 1)) : 0;
  const totalWidth = count <= 1 ? CARD_W : Math.min(CARD_W + (count - 1) * visibleWidth, maxVisible);
  const mid = (count - 1) / 2;
  const maxFan = Math.min(5, 60 / Math.max(count, 1));

  return (
    <div className={cn('relative w-full h-full flex flex-col overflow-hidden transition-colors duration-500 bg-felt', `${colorBg[currentColor]}/20`)}>
      <GameHUD
        gameId={gameId}
        currentPlayerName={state.players[state.currentPlayerIndex]?.name ?? ''}
        isMyTurn={isMyTurn}
        onExit={() => navigate('/')}
      />

      <ActivityFeed entries={logEntries} />

      <div className="flex-1 flex flex-col game-safe-top game-safe-bottom px-4 pb-4 overflow-hidden">
        {/* Opponents */}
        <div className="flex justify-around pt-1 pb-2 gap-2 flex-wrap">
          {opponents.map((opp: any) => {
            const oppHand = uno.hands?.[opp.id] ?? [];
            const isCurrent = state.players[state.currentPlayerIndex]?.id === opp.id;
            return (
              <div key={opp.id} className="flex flex-col items-center gap-1 min-w-0">
                <Avatar emoji={opp.avatar} name={opp.name} size="sm" isCurrentTurn={isCurrent} />
                <div className="text-xs text-white/50 font-ui">{oppHand.length} cards</div>
              </div>
            );
          })}
        </div>

        <div className="text-center text-white/40 text-xs font-ui mb-2">{direction} {direction} {direction}</div>

        {/* Draw pile + discard pile */}
        <div className="flex justify-center items-center gap-6 py-2 min-h-[115px]">
          <div
            className={cn(
              'w-[60px] h-[84px] rounded-[6px] bg-gray-800 border-2 border-white/20 flex items-center justify-center cursor-pointer transition-transform active:scale-95',
              isMyTurn && legalActions.some((a: any) => a.type === 'draw') && 'hover:scale-105 ring-2 ring-white/30',
            )}
            onClick={isMyTurn && legalActions.some((a: any) => a.type === 'draw') ? () => doAction({ type: 'draw', payload: {} }) : undefined}
          >
            <span className="text-white/30 text-xs font-ui">{drawPile.length}</span>
          </div>

          <div className="relative">
            {topCard && <UnoCardComponent card={topCard} size="lg" />}
            <div className={cn('absolute -inset-1 rounded-[8px] border-4 opacity-60', COLOR_STYLES[currentColor])} />
          </div>
        </div>

        {uno.drawPending > 0 && (
          <div className="text-center text-red-400 text-sm font-bold font-ui mb-1">
            ⚠️ Draw +{uno.drawPending} incoming!
          </div>
        )}

        {/* Tap hint */}
        {selectedCardId && (
          <div className="text-center text-yellow-300/70 text-xs font-ui mb-1 animate-pulse">
            Tap again to play
          </div>
        )}

        {/* UNO button */}
        {isMyTurn && hasUno && (
          <div className="flex justify-center mb-2">
            <button
              onClick={() => doAction({ type: 'call-uno', payload: {} })}
              className="bg-red-600 text-white font-bold text-lg px-6 py-2 rounded-xl shadow-lg border-2 border-red-300 active:scale-95"
            >
              UNO!
            </button>
          </div>
        )}

        {/* Fan hand — same style as other games */}
        <div className="mt-auto flex justify-center items-end pb-2" style={{ height: 115 }}>
          <div className="relative" style={{ width: totalWidth, height: 105 }}>
            {localHand.map((card: any, index: number) => {
              const offset = index - mid;
              const rotate = offset * maxFan;
              const arcY = Math.abs(offset) * Math.min(3, count * 0.4);
              const canPlay = isMyTurn && legalActions.some((a: any) => a.type === 'play' && (a.payload as any)?.cardId === card.id);
              const isSelected = selectedCardId === card.id;

              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{
                    y: isSelected ? -arcY - 18 : -arcY,
                    rotate,
                    scale: isSelected ? 1.06 : 1,
                    zIndex: isSelected ? 100 : index,
                    opacity: 1,
                  }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30, delay: index * 0.02 }}
                  style={{
                    position: 'absolute',
                    left: index * visibleWidth,
                    bottom: 0,
                    transformOrigin: 'bottom center',
                  }}
                  onClick={() => handleCardTap(card.id)}
                >
                  <UnoCardComponent
                    card={card}
                    size="md"
                    disabled={!canPlay}
                  />
                  {isSelected && (
                    <div className="absolute -inset-1 rounded-[7px] ring-2 ring-yellow-400 pointer-events-none" />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {(choosingColor || (isMyTurn && phase === 'choosing-color')) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/70 flex items-center justify-center z-30">
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="bg-felt-dark rounded-3xl p-6 flex flex-col items-center gap-4">
              <p className="text-white font-bold font-ui">Choose a color</p>
              <div className="grid grid-cols-2 gap-3">
                {(['red', 'yellow', 'green', 'blue'] as UnoColor[]).map((color) => (
                  <button
                    key={color}
                    onClick={() => handleChooseColor(color)}
                    className={cn('w-20 h-20 rounded-2xl border-4 border-white/30 font-bold text-lg uppercase', COLOR_STYLES[color])}
                  >
                    {color[0].toUpperCase() + color.slice(1)}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
