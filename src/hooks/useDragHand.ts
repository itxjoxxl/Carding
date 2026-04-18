import { useRef, useState, useCallback, useEffect } from 'react';
import type { Card } from '@/types/card';

interface DragHandResult {
  displayOrder: Card[];
  getDragProps: (index: number) => Record<string, unknown>;
  containerRef: React.RefObject<HTMLDivElement>;
  draggingCardId: string | null;
  dragOffsetX: number;
  dragIndex: number | null;
}

export function useDragHand(
  cards: Card[],
  onReorder: (newOrder: Card[]) => void,
  disabled?: boolean,
): DragHandResult {
  const containerRef = useRef<HTMLDivElement>(null!);
  const [displayOrder, setDisplayOrder] = useState<Card[]>(() => [...cards]);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const committedRef = useRef<Card[]>([...cards]);

  // Track raw drag state without triggering re-renders
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startIndex: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  useEffect(() => {
    committedRef.current = [...cards];
    setDisplayOrder([...cards]);
  }, [cards]);

  function reorder(arr: Card[], from: number, to: number): Card[] {
    if (from === to) return arr;
    const next = [...arr];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  }

  function pointerToIndex(pointerX: number, containerEl: HTMLElement, cardCount: number): number {
    const rect = containerEl.getBoundingClientRect();
    if (cardCount <= 1) return 0;
    const innerWidth = Math.max(rect.width - 24, 1);
    const relX = Math.min(Math.max(pointerX - rect.left - 12, 0), innerWidth);
    const slotWidth = innerWidth / cardCount;
    return Math.min(cardCount - 1, Math.max(0, Math.round(relX / slotWidth)));
  }

  const getDragProps = useCallback(
    (index: number) => {
      if (disabled) return {};

      return {
        onPointerDown: (e: React.PointerEvent) => {
          if (disabled) return;
          // Only handle primary button / first touch
          if (e.button !== 0 && e.pointerType === 'mouse') return;

          dragStateRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startIndex: index,
            moved: false,
            pointerId: e.pointerId,
          };

          const handleMove = (ev: PointerEvent) => {
            if (!dragStateRef.current || ev.pointerId !== dragStateRef.current.pointerId) return;
            const dx = ev.clientX - dragStateRef.current.startX;
            const dy = ev.clientY - dragStateRef.current.startY;
            const dist = Math.sqrt(dx * dx + dy * dy);

            // Only start drag after 10px movement — allows taps to work
            if (!dragStateRef.current.moved && dist < 10) return;

            dragStateRef.current.moved = true;

            const card = committedRef.current[dragStateRef.current.startIndex];
            if (!card) return;

            if (!draggingCardId) {
              setDraggingCardId(card.id);
              setDragIndex(dragStateRef.current.startIndex);
            }

            setDragOffsetX(dx);

            const containerEl = containerRef.current;
            if (containerEl) {
              const targetIndex = pointerToIndex(ev.clientX, containerEl, committedRef.current.length);
              setDisplayOrder(reorder(committedRef.current, dragStateRef.current.startIndex, targetIndex));
            }
          };

          const handleUp = (ev: PointerEvent) => {
            if (!dragStateRef.current || ev.pointerId !== dragStateRef.current.pointerId) return;

            window.removeEventListener('pointermove', handleMove);
            window.removeEventListener('pointerup', handleUp);

            const wasDrag = dragStateRef.current.moved;
            const startIndex = dragStateRef.current.startIndex;
            dragStateRef.current = null;

            // Reset visual state immediately — no flash
            setDraggingCardId(null);
            setDragIndex(null);
            setDragOffsetX(0);

            if (wasDrag) {
              const containerEl = containerRef.current;
              if (containerEl) {
                const targetIndex = pointerToIndex(ev.clientX, containerEl, committedRef.current.length);
                const reordered = reorder(committedRef.current, startIndex, targetIndex);
                committedRef.current = reordered;
                setDisplayOrder(reordered);
                onReorder(reordered);
              }
            } else {
              // It was a tap — restore display order and let onClick fire
              setDisplayOrder([...committedRef.current]);
            }
          };

          window.addEventListener('pointermove', handleMove);
          window.addEventListener('pointerup', handleUp, { once: true });
        },
      };
    },
    [disabled, onReorder, draggingCardId],
  );

  return {
    displayOrder,
    getDragProps,
    containerRef,
    draggingCardId,
    dragOffsetX,
    dragIndex,
  };
}
