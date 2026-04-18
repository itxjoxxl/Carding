import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Button from '@/components/ui/Button';
import type { GameConfig } from '@/games/registry';

interface GameTipsOverlayProps {
  game: GameConfig;
  visible: boolean;
}

export default function GameTipsOverlay({ game, visible }: GameTipsOverlayProps) {
  const storageKey = `carded:tutorial:${game.id}`;
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const slides = useMemo(() => {
    const introTip = game.rules.tips[0] ?? game.rules.howToPlay[0] ?? game.description;
    return [
      {
        title: 'How to win',
        body: game.rules.objective,
      },
      {
        title: 'First move',
        body: game.rules.howToPlay[0] ?? game.description,
      },
      {
        title: 'Pro tip',
        body: introTip,
      },
    ];
  }, [game]);

  useEffect(() => {
    setIndex(0);
    setDismissed(window.localStorage.getItem(storageKey) === 'seen');
  }, [storageKey]);

  if (!visible || dismissed) return null;

  const atEnd = index >= slides.length - 1;

  function finishTutorial() {
    window.localStorage.setItem(storageKey, 'seen');
    setDismissed(true);
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 z-40 flex items-end justify-center bg-black/45 px-4 pb-6 pointer-events-auto"
      >
        <motion.div
          initial={{ y: 28, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 24, opacity: 0, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="w-full max-w-md rounded-[28px] border border-white/10 bg-felt-dark/95 p-5 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.24em] text-white/45 font-ui">First game help</div>
              <div className="text-2xl text-yellow-400 font-card mt-1">{slides[index].title}</div>
            </div>
            <button
              onClick={finishTutorial}
              className="w-9 h-9 rounded-full bg-white/5 text-white/50 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Skip tutorial"
            >
              ✕
            </button>
          </div>

          <div className="rounded-3xl border border-white/8 bg-black/20 px-4 py-4 mb-4">
            <p className="text-white/80 text-sm leading-6 font-ui">{slides[index].body}</p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {slides.map((_, slideIndex) => (
                <div
                  key={slideIndex}
                  className={`h-2 rounded-full transition-all ${slideIndex === index ? 'w-6 bg-yellow-400' : 'w-2 bg-white/20'}`}
                />
              ))}
            </div>

            <div className="flex gap-2">
              {!atEnd && (
                <Button variant="ghost" size="sm" onClick={finishTutorial}>
                  Skip
                </Button>
              )}
              <Button
                variant="gold"
                size="sm"
                onClick={() => {
                  if (atEnd) finishTutorial();
                  else setIndex((current) => current + 1);
                }}
              >
                {atEnd ? 'Got it' : 'Next'}
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
