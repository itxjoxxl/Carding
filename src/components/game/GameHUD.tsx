import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import RulesModal from '@/components/lobby/RulesModal';
import { cn } from '@/lib/cn';

interface GameHUDProps {
  gameId: string;
  currentPlayerName: string;
  isMyTurn: boolean;
  turnNumber?: number;
  onExit?: () => void;
  className?: string;
}

export default function GameHUD({
  gameId,
  currentPlayerName,
  isMyTurn,
  turnNumber,
  onExit,
  className,
}: GameHUDProps) {
  const [showRules, setShowRules] = useState(false);
  const navigate = useNavigate();

  function handleExit() {
    if (onExit) onExit();
    else navigate('/');
  }

  return (
    <>
      <div
        className={cn(
          'absolute top-0 left-0 right-0 z-20 pointer-events-none',
          'flex items-start justify-between',
          'px-4 py-2 safe-top',
          'bg-gradient-to-b from-black/45 via-black/10 to-transparent',
          className,
        )}
      >
        <button
          onClick={handleExit}
          className="pointer-events-auto mt-1 w-9 h-9 rounded-full bg-black/30 flex items-center justify-center text-white/70 hover:text-white hover:bg-black/50 transition-colors"
        >
          ←
        </button>

        <motion.div
          animate={{ scale: isMyTurn ? [1, 1.03, 1] : 1 }}
          transition={{ repeat: isMyTurn ? Infinity : 0, duration: 1.6 }}
          className={cn(
            'pointer-events-none flex items-center gap-2 px-4 py-2 rounded-full text-sm font-ui font-medium shadow-lg mt-1',
            isMyTurn
              ? 'bg-yellow-500/30 text-yellow-200 border border-yellow-500/40'
              : 'bg-black/30 text-white/70 border border-white/10',
          )}
        >
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ background: isMyTurn ? '#f6e05e' : 'rgba(255,255,255,0.4)' }}
          />
          <span className="whitespace-nowrap">
            {isMyTurn ? 'Your turn' : `${currentPlayerName || 'Opponent'}'s turn`}
          </span>
          {turnNumber !== undefined && <span className="text-xs opacity-60">#{turnNumber}</span>}
        </motion.div>

        <button
          onClick={() => setShowRules(true)}
          className="pointer-events-auto mt-1 w-9 h-9 rounded-full bg-black/30 flex items-center justify-center text-white/70 hover:text-white hover:bg-black/50 transition-colors font-bold"
        >
          ?
        </button>
      </div>

      <RulesModal gameId={gameId} isOpen={showRules} onClose={() => setShowRules(false)} />
    </>
  );
}
