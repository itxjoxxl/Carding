import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import GameLayout from '@/components/layout/GameLayout';
import GameBoard from '@/components/game/GameBoard';
import GameTipsOverlay from '@/components/game/GameTipsOverlay';
import { useGameStore } from '@/store/gameStore';
import { useRoom } from '@/hooks/useRoom';
import { getGame } from '@/games/registry';

export default function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const storeGameId = useGameStore((state) => state.gameId);
  const roomCode = useGameStore((state) => state.roomCode);
  const endGame = useGameStore((state) => state.endGame);
  const checkedRef = useRef(false);
  const [showIntro, setShowIntro] = useState(true);

  const { room } = useRoom(roomCode ?? undefined);

  useEffect(() => {
    if (!checkedRef.current) {
      checkedRef.current = true;
      if (!storeGameId) {
        navigate('/', { replace: true });
      }
    }
  }, [navigate, storeGameId]);

  useEffect(() => {
    setShowIntro(true);
    const timer = window.setTimeout(() => setShowIntro(false), 1100);
    return () => window.clearTimeout(timer);
  }, [gameId]);

  useEffect(() => {
    if (!roomCode || !room) return;
    if (room.phase !== 'waiting') return;

    const targetCode = room.code;
    endGame();
    navigate(`/room/${targetCode}`, { replace: true });
  }, [room, roomCode, endGame, navigate]);

  if (!gameId) return null;

  const game = getGame(gameId);

  return (
    <GameLayout>
      <AnimatePresence>
        {showIntro && game && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 pointer-events-none"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.03 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/35 to-transparent"
            />
            <div className="absolute inset-0 flex items-center justify-center px-6">
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 1.04 }}
                transition={{ type: 'spring', stiffness: 160, damping: 18 }}
                className="bg-felt-dark/85 border border-white/10 rounded-3xl px-8 py-7 text-center shadow-2xl backdrop-blur-md"
              >
                <div className="text-5xl mb-3">{game.emoji}</div>
                <div className="text-yellow-400 font-card text-3xl tracking-wide mb-1">{game.name}</div>
                <div className="text-white/60 font-ui text-sm">Shuffle up. Deal in.</div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {game && <GameTipsOverlay game={game} visible={!showIntro} />}
      <GameBoard gameId={gameId} />
    </GameLayout>
  );
}
