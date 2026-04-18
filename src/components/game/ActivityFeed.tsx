import { motion, AnimatePresence } from 'framer-motion';
import type { LogEntry } from '@/hooks/useGameLog';

interface ActivityFeedProps {
  entries: LogEntry[];
}

export default function ActivityFeed({ entries }: ActivityFeedProps) {
  if (entries.length === 0) return null;

  return (
    <div className="absolute left-3 bottom-24 z-10 flex flex-col gap-1 items-start pointer-events-none max-w-[200px]">
      <AnimatePresence mode="popLayout">
        {entries.slice(-3).map((entry) => (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, x: -20, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -10, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-ui shadow-lg
              ${entry.highlight
                ? 'bg-yellow-500/90 text-yellow-900 font-bold'
                : 'bg-black/60 text-white/80'}
            `}
          >
            {entry.emoji && <span>{entry.emoji}</span>}
            <span>{entry.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
