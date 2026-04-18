import { motion } from 'framer-motion';
import { Card as CardType } from '@/types';
import Card from '@/components/card/Card';
import { useDragHand } from '@/hooks/useDragHand';
import { cn } from '@/lib/cn';

interface HandProps {
  cards: CardType[];
  playerId: string;
  isLocal: boolean;
  faceUp?: boolean;
  selectedCardIds?: string[];
  onCardClick?: (cardId: string) => void;
  onReorder?: (newCards: CardType[]) => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  maxFanAngle?: number;
}

export default function Hand({
  cards,
  isLocal,
  faceUp,
  selectedCardIds = [],
  onCardClick,
  onReorder,
  size = 'md',
  className,
  maxFanAngle = 5,
}: HandProps) {
  const shouldBeUp = faceUp ?? isLocal;
  const { displayOrder, getDragProps, containerRef, draggingCardId, dragOffsetX } = useDragHand(
    cards,
    onReorder ?? (() => {}),
    !isLocal,
  );

  const count = displayOrder.length;
  const mid = (count - 1) / 2;

  const cardWidths = { sm: 50, md: 70, lg: 90 };
  const cardW = cardWidths[size];

  // Tighter overlap: show only ~30-35% of each card (except last)
  const maxVisible = 380;
  const rawOverlap = count > 1 ? Math.min(cardW * 0.35, (maxVisible - cardW) / (count - 1)) : cardW;
  const visibleWidth = count <= 1 ? 0 : rawOverlap;

  // Total container width
  const totalWidth = count <= 1 ? cardW : Math.min(cardW + (count - 1) * visibleWidth, maxVisible);

  if (count === 0) {
    return (
      <div className={cn('flex items-center justify-center min-h-[80px]', className)}>
        <span className="text-white/20 text-sm font-ui">No cards</span>
      </div>
    );
  }

  const containerHeight = size === 'lg' ? 145 : size === 'md' ? 115 : 90;

  return (
    <div
      ref={containerRef}
      className={cn('relative flex items-end justify-center', className)}
      style={{
        height: containerHeight,
        width: totalWidth,
      }}
    >
      {displayOrder.map((card, index) => {
        const offset = index - mid;
        const fanAngle = isLocal ? maxFanAngle : Math.min(maxFanAngle, 3);
        const rotate = offset * fanAngle * (count > 1 ? 1 : 0);
        // Arc: cards near edges dip down slightly
        const arcY = Math.abs(offset) * Math.min(3, count * 0.5);
        const dragProps = isLocal ? getDragProps(index) : {};
        const isSelected = selectedCardIds.includes(card.id);
        const isDragging = draggingCardId === card.id;

        return (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: -20, scale: 0.8 }}
            animate={{
              opacity: 1,
              x: isDragging ? dragOffsetX : 0,
              y: isDragging ? -28 : isSelected ? -arcY - 20 : -arcY,
              scale: isDragging ? 1.08 : isSelected ? 1.05 : 1,
              rotate: isDragging ? 0 : rotate,
              zIndex: isDragging ? 200 : isSelected ? 100 : index,
            }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{
              type: isDragging ? 'tween' : 'spring',
              stiffness: 380,
              damping: 30,
              duration: isDragging ? 0.01 : undefined,
              delay: isDragging ? 0 : index * 0.025,
            }}
            style={{
              position: 'absolute',
              left: index * visibleWidth,
              bottom: 0,
              transformOrigin: 'bottom center',
              willChange: isDragging ? 'transform' : 'auto',
              // No layout prop — prevents the flash on drop
            }}
            {...dragProps}
          >
            <Card
              card={card}
              faceUp={shouldBeUp}
              size={size}
              selected={isSelected}
              dragging={isDragging}
              onClick={onCardClick ? () => onCardClick(card.id) : undefined}
            />
          </motion.div>
        );
      })}
    </div>
  );
}
