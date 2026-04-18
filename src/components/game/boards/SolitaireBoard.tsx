import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '@/hooks/useGame';
import Card from '@/components/card/Card';
import GameHUD from '@/components/game/GameHUD';
import ResultOverlay from '@/components/game/ResultOverlay';
import Button from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import type { BoardProps } from '../GameBoard';
import type { Card as CardType } from '@/types';

interface DragState {
  source: 'waste' | 'tableau';
  fromCol?: number;
  cardId: string;
  cards: CardType[];
  startX: number;
  startY: number;
}

export default function SolitaireBoard({ gameId }: BoardProps) {
  const navigate = useNavigate();
  const { state, legalActions, doAction, restart } = useGame(gameId);
  const [selected, setSelected] = useState<{ source: string; cardId: string; cards: CardType[] } | null>(null);
  // dragState ref tracks drag without re-renders
  const dragStateRef = useRef<DragState | null>(null);
  // The ghost element ref — we position it directly via DOM for zero-lag
  const ghostRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const foundationRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tableauRefs = useRef<(HTMLDivElement | null)[]>([]);

  if (!state) return null;

  const sol = state as any;
  const stock: CardType[] = sol.stock ?? [];
  const waste: CardType[] = sol.waste ?? [];
  const foundations: CardType[][] = sol.foundations ?? [[], [], [], []];
  const tableau: CardType[][] = sol.tableau ?? [[], [], [], [], [], [], []];
  const topWaste = waste[waste.length - 1];
  const gameOver = state.status === 'finished' || state.status === 'ended';
  const localPlayer = state.players[0];

  const CARD_W = 50;
  const CARD_H = 70;
  const FACE_DOWN_OFFSET = 16;
  const FACE_UP_OFFSET = 22;

  function columnHeight(col: CardType[]) {
    if (col.length === 0) return CARD_H;
    let h = 0;
    col.forEach((card, i) => {
      if (i < col.length - 1) h += card.faceUp ? FACE_UP_OFFSET : FACE_DOWN_OFFSET;
    });
    return h + CARD_H;
  }

  const maxColHeight = Math.max(...tableau.map(columnHeight), CARD_H);
  const canAutoComplete = legalActions.some((a: any) => a.type === 'autoComplete');

  // RAF-based smooth drag using direct DOM transform
  const rafRef = useRef<number>(0);
  const pointerPosRef = useRef({ x: 0, y: 0 });

  const startDrag = useCallback((source: 'waste' | 'tableau', fromCol: number | undefined, cardId: string, cards: CardType[], e: React.PointerEvent) => {
    if (cards.length === 0) return;
    e.preventDefault();
    setSelected(null);
    dragStateRef.current = { source, fromCol, cardId, cards, startX: e.clientX, startY: e.clientY };
    pointerPosRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);

    function onMove(ev: PointerEvent) {
      pointerPosRef.current = { x: ev.clientX, y: ev.clientY };
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        if (ghostRef.current) {
          ghostRef.current.style.left = `${pointerPosRef.current.x - CARD_W / 2}px`;
          ghostRef.current.style.top = `${pointerPosRef.current.y - CARD_H / 2}px`;
        }
      });
    }

    function onUp(ev: PointerEvent) {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(rafRef.current);
      const ds = dragStateRef.current;
      dragStateRef.current = null;
      setIsDragging(false);

      if (!ds) return;
      const x = ev.clientX;
      const y = ev.clientY;

      const hitFoundation = foundationRefs.current.findIndex((el) => {
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      });

      const hitTableau = tableauRefs.current.findIndex((el) => {
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      });

      if (hitFoundation !== -1) {
        if (ds.source === 'waste') {
          doAction({ type: 'wasteToFoundation', payload: {} });
        } else {
          doAction({ type: 'tableauToFoundation', payload: { fromCol: ds.fromCol, cardId: ds.cardId } });
        }
      } else if (hitTableau !== -1) {
        if (ds.source === 'waste') {
          doAction({ type: 'wasteToTableau', payload: { colIndex: hitTableau } });
        } else {
          doAction({ type: 'tableauToTableau', payload: { fromCol: ds.fromCol, toCol: hitTableau, cardId: ds.cardId } });
        }
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }, [doAction]);

  function handleStockClick() {
    doAction({ type: 'stockToWaste', payload: {} });
  }

  function handleWasteTap() {
    if (!topWaste || isDragging) return;
    setSelected((prev) => (prev?.source === 'waste' ? null : { source: 'waste', cardId: topWaste.id, cards: [topWaste] }));
  }

  function handleTableauCardClick(colIndex: number, card: CardType) {
    const col = tableau[colIndex];
    const cardIdx = col.findIndex((c) => c.id === card.id);
    if (!card.faceUp) return;

    if (selected) {
      if (selected.source === 'waste') {
        doAction({ type: 'wasteToTableau', payload: { colIndex } });
      } else {
        doAction({ type: 'tableauToTableau', payload: { fromCol: parseInt(selected.source, 10), toCol: colIndex, cardId: selected.cardId } });
      }
      setSelected(null);
      return;
    }

    setSelected({ source: String(colIndex), cardId: card.id, cards: col.slice(cardIdx) });
  }

  function handleTableauEmptyClick(colIndex: number) {
    if (!selected) return;
    if (selected.source === 'waste') {
      doAction({ type: 'wasteToTableau', payload: { colIndex } });
    } else {
      doAction({ type: 'tableauToTableau', payload: { fromCol: parseInt(selected.source, 10), toCol: colIndex, cardId: selected.cardId } });
    }
    setSelected(null);
  }

  function handleFoundationClick() {
    if (!selected) {
      if (legalActions.some((a: any) => a.type === 'wasteToFoundation')) {
        doAction({ type: 'wasteToFoundation', payload: {} });
      }
      return;
    }
    if (selected.source === 'waste') {
      doAction({ type: 'wasteToFoundation', payload: {} });
    } else {
      doAction({ type: 'tableauToFoundation', payload: { fromCol: parseInt(selected.source, 10), cardId: selected.cardId } });
    }
    setSelected(null);
  }

  const dragCards = dragStateRef.current?.cards ?? [];

  return (
    <div className="relative w-full h-full bg-felt-dark flex flex-col overflow-hidden">
      <GameHUD gameId={gameId} currentPlayerName="" isMyTurn onExit={() => navigate('/')} />

      <div className="flex-1 overflow-y-auto overflow-x-hidden game-safe-top game-safe-bottom px-2 pb-6">
        <div className="flex items-center gap-2 px-1 pb-3">
          <div
            className="rounded-sm border-2 border-dashed border-white/20 flex items-center justify-center cursor-pointer transition-transform active:scale-95 flex-shrink-0"
            style={{ width: CARD_W, height: CARD_H }}
            onClick={handleStockClick}
          >
            {stock.length > 0 ? <Card card={stock[stock.length - 1]} faceUp={false} size="sm" /> : <span className="text-white/30 text-lg">↺</span>}
          </div>

          <div
            className={cn('rounded-sm border-2 border-dashed border-white/10 cursor-pointer flex-shrink-0', selected?.source === 'waste' && 'ring-2 ring-yellow-400')}
            style={{ width: CARD_W, height: CARD_H }}
            onClick={handleWasteTap}
            onPointerDown={(e) => topWaste && startDrag('waste', undefined, topWaste.id, [topWaste], e)}
          >
            {topWaste && <Card card={topWaste} faceUp size="sm" selected={selected?.source === 'waste'} />}
          </div>

          <div className="flex-1" />

          {foundations.map((foundation, i) => {
            const top = foundation[foundation.length - 1];
            return (
              <div
                key={i}
                ref={(el) => { foundationRefs.current[i] = el; }}
                className="rounded-sm border-2 border-dashed border-white/20 flex items-center justify-center cursor-pointer flex-shrink-0"
                style={{ width: CARD_W, height: CARD_H }}
                onClick={handleFoundationClick}
              >
                {top ? <Card card={top} faceUp size="sm" /> : <span className="text-white/20 text-sm font-card">A</span>}
              </div>
            );
          })}
        </div>

        <div className="flex gap-1 w-full" style={{ minHeight: maxColHeight + 16 }}>
          {tableau.map((col, colIndex) => {
            const colH = columnHeight(col);
            return (
              <div
                key={colIndex}
                ref={(el) => { tableauRefs.current[colIndex] = el; }}
                className="relative flex-1"
                style={{ height: colH + 8 }}
                onClick={() => { if (selected && col.length === 0) handleTableauEmptyClick(colIndex); }}
              >
                <div className="absolute inset-x-0 top-0 rounded-sm border-2 border-dashed border-white/10" style={{ height: CARD_H }} />

                {col.map((card, cardIdx) => {
                  const top = col.slice(0, cardIdx).reduce((acc, c) => acc + (c.faceUp ? FACE_UP_OFFSET : FACE_DOWN_OFFSET), 0);
                  const isSelectedCard = selected?.cards?.some((c) => c.id === card.id) ?? false;
                  return (
                    <div
                      key={card.id}
                      className="absolute left-0 right-0"
                      style={{ top, zIndex: cardIdx + (isSelectedCard ? 20 : 0) }}
                      onClick={(e) => { e.stopPropagation(); handleTableauCardClick(colIndex, card); }}
                      onPointerDown={(e) => {
                        if (!card.faceUp) return;
                        const ci = col.findIndex((c) => c.id === card.id);
                        startDrag('tableau', colIndex, card.id, col.slice(ci), e);
                      }}
                    >
                      <Card card={card} faceUp={card.faceUp} size="sm" selected={isSelectedCard} />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {selected && !isDragging && (
        <div className="absolute bottom-5 left-0 right-0 flex justify-center pointer-events-none game-safe-bottom">
          <div className="bg-black/60 text-white/60 text-xs font-ui px-3 py-1.5 rounded-full">
            Tap a pile to place · or drag directly
          </div>
        </div>
      )}

      {canAutoComplete && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center game-safe-bottom">
          <Button variant="gold" onClick={() => doAction({ type: 'autoComplete', payload: {} })}>
            Auto Complete ✨
          </Button>
        </div>
      )}

      {/* Ghost drag layer — positioned via direct DOM, zero React re-renders during drag */}
      <div
        ref={ghostRef}
        className="pointer-events-none absolute z-50"
        style={{ display: isDragging ? 'block' : 'none', left: 0, top: 0 }}
      >
        {dragCards.map((card, idx) => (
          <div key={card.id} className="absolute" style={{ top: idx * 18, left: 0 }}>
            <Card card={card} faceUp size="sm" />
          </div>
        ))}
      </div>

      <ResultOverlay
        visible={gameOver}
        winners={localPlayer ? [localPlayer] : []}
        isLocalPlayerWinner={gameOver}
        players={state.players}
        onPlayAgain={restart}
        onExit={() => navigate('/')}
      />
    </div>
  );
}
