import { motion } from 'framer-motion';
import { Card as CardType } from '@/types';
import CardFace from './CardFace';
import CardBack from './CardBack';
import { cn } from '@/lib/cn';
import { useSettingsStore } from '@/store/settingsStore';

type CardSize = 'sm' | 'md' | 'lg';

interface CardProps {
  card: CardType;
  faceUp: boolean;
  selected?: boolean;
  disabled?: boolean;
  size?: CardSize;
  className?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
  layoutId?: string;
  dragging?: boolean;
}

const sizeClasses: Record<CardSize, string> = {
  sm: 'w-[50px] h-[70px] rounded-[5px]',
  md: 'w-[70px] h-[98px] rounded-[6px]',
  lg: 'w-[90px] h-[126px] rounded-[8px]',
};

export default function Card({
  card,
  faceUp,
  selected = false,
  disabled = false,
  size = 'md',
  className,
  onClick,
  style,
  layoutId,
  dragging = false,
}: CardProps) {
  const { cardBackColor } = useSettingsStore();

  return (
    <motion.div
      layoutId={layoutId ?? card.id}
      onClick={disabled ? undefined : onClick}
      whileHover={onClick && !disabled && !dragging ? { y: -8, scale: 1.04 } : undefined}
      whileTap={onClick && !disabled ? { scale: 0.97 } : undefined}
      animate={{
        y: selected ? -16 : 0,
        scale: dragging ? 1.08 : 1,
        zIndex: dragging ? 100 : selected ? 10 : 1,
        filter: disabled ? 'brightness(0.72)' : 'brightness(1)',
      }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      style={{
        perspective: '1000px',
        ...style,
      }}
      className={cn(
        'relative flex-shrink-0 cursor-pointer select-none overflow-hidden',
        'shadow-[0_10px_20px_rgba(0,0,0,0.24),0_2px_6px_rgba(0,0,0,0.2)]',
        sizeClasses[size],
        selected && 'ring-2 ring-yellow-400 ring-offset-1 ring-offset-transparent shadow-[0_14px_32px_rgba(0,0,0,0.36)]',
        disabled && 'cursor-default',
        className,
      )}
    >
      <div className="absolute inset-[1px] rounded-[inherit] border border-white/10 pointer-events-none z-10" />
      <div className="absolute inset-x-1 top-1 h-4 rounded-full bg-white/15 blur-md pointer-events-none z-10" />

      <motion.div
        className="absolute inset-0 preserve-3d"
        animate={{ rotateY: faceUp ? 0 : 180 }}
        transition={{ duration: 0.32, ease: 'easeInOut' }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <CardFace card={card} size={size} />
        <CardBack size={size} color={cardBackColor as 'blue' | 'red' | 'green' | 'purple'} />
      </motion.div>
    </motion.div>
  );
}
