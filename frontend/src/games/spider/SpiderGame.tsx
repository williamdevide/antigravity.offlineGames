import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Layers, Lightbulb, RotateCcw, Spade } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { triggerHaptic } from '../../utils/haptics';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import {
  canDropOnColumn,
  createSpiderGame,
  dealFromStock,
  findBestTapDestination,
  getSpiderConfig,
  getSpiderHint,
  hasAnySpiderMove,
  isSpiderWon,
  isValidRun,
  moveCards,
  SUIT_SYMBOLS,
  undoSpiderMove,
  type SpiderCard,
  type SpiderState,
} from './engine';
import { SpiderCardView } from './SpiderCardView';

interface SpiderGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface DragSession {
  fromCol: number;
  startIndex: number;
  cards: SpiderCard[];
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  cardWidth: number;
  isDragging: boolean;
  hoveredCol: number | null;
}

interface DealingFlightCard {
  id: string;
  card: SpiderCard;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  delaySec: number;
}

function computeColumnSteps(
  col: readonly SpiderCard[],
  availHeight: number,
  cardHeight: number,
): { faceDownStep: number; faceUpStep: number } {
  const idealDownStep = Math.max(11, Math.round(cardHeight * 0.19));
  const idealUpStep = Math.max(23, Math.round(cardHeight * 0.37));
  const downCount = col.slice(0, -1).filter((c) => !c.faceUp).length;
  const upCount = Math.max(0, col.length - 1 - downCount);
  const rawSpan = downCount * idealDownStep + upCount * idealUpStep;
  const maxSpan = Math.max(60, availHeight - cardHeight - 6);
  const scale = rawSpan > maxSpan ? maxSpan / rawSpan : 1;
  return {
    faceDownStep: Math.max(6, Math.floor(idealDownStep * scale)),
    faceUpStep: Math.max(14, Math.floor(idealUpStep * scale)),
  };
}

export function SpiderGame({ difficulty, onBack }: SpiderGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.spider[difficulty].level;
  const sessionKey = buildSessionKey('spider', difficulty);
  const spiderCfg = getSpiderConfig(difficulty);

  const [gameState, setGameState] = useState<SpiderState>(() => {
    const saved = loadGameSession<SpiderState>(sessionKey);
    if (saved && saved.columns?.length === spiderCfg.columns && !isSpiderWon(saved)) {
      return saved;
    }
    return createSpiderGame(difficulty, initialLevel);
  });
  const [toast, setToast] = useState<string | null>(null);
  const [hintMove, setHintMove] = useState<{ fromCol: number; toCol: number } | null>(null);
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [dealingCards, setDealingCards] = useState<DealingFlightCard[]>([]);
  const [hiddenCardIds, setHiddenCardIds] = useState<Set<string>>(() => new Set());
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; lostStars?: number } | null>(
    null,
  );

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);
  const [tableauSize, setTableauSize] = useState<{ width: number; height: number }>({
    width: 348,
    height: 520,
  });

  const tableauRef = useRef<HTMLDivElement | null>(null);
  const stockBtnRef = useRef<HTMLButtonElement | null>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dealTimersRef = useRef<number[]>([]);

  const clearDealTimers = useCallback(() => {
    for (const id of dealTimersRef.current) {
      window.clearTimeout(id);
    }
    dealTimersRef.current = [];
  }, []);

  useEffect(() => clearDealTimers, [clearDealTimers]);

  useEffect(() => {
    const el = tableauRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setTableauSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (result || isSpiderWon(gameState)) {
      clearGameSession(sessionKey);
      return;
    }
    const trimmedHistory = gameState.history.slice(-40);
    saveGameSession<SpiderState>(sessionKey, {
      ...gameState,
      history: trimmedHistory,
    });
  }, [gameState, result, sessionKey]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2000);
  }, []);

  const resetGame = useCallback(
    (targetLevel: number) => {
      clearDealTimers();
      clearGameSession(sessionKey);
      setGameState(createSpiderGame(difficulty, targetLevel));
      setDealingCards([]);
      setHiddenCardIds(new Set());
      setHintMove(null);
      setDrag(null);
      setToast(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [clearDealTimers, difficulty, sessionKey],
  );

  const checkWin = useCallback(
    (nextState: SpiderState) => {
      if (isSpiderWon(nextState)) {
        const stars =
          nextState.moves <= nextState.targetMoves
            ? 3
            : nextState.moves <= nextState.targetMoves + 18
              ? 2
              : 1;
        completeLevel('spider', difficulty, stars, nextState.score);
        audioEngine.playVictory();
        triggerHaptic([30, 40, 60]);
        setResult({ won: true, stars });
        return;
      }

      if (nextState.stock.length === 0 && !hasAnySpiderMove(nextState)) {
        clearGameSession(sessionKey);
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        triggerHaptic([45, 30, 60]);
        setResult({ won: false, stars: 0, lostStars: lost });
      }
    },
    [completeLevel, difficulty, recordDefeat, sessionKey],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearDealTimers();
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    triggerHaptic([45, 30, 60]);
    setResult({ won: false, stars: 0, lostStars: lost });
  }, [clearDealTimers, recordDefeat, sessionKey]);

  const executeMove = useCallback(
    (fromCol: number, startIndex: number, toCol: number) => {
      const outcome = moveCards(gameState, fromCol, startIndex, toCol);
      if (!outcome.moved) {
        audioEngine.playError();
        triggerHaptic(20);
        return false;
      }

      setHintMove(null);
      setGameState(outcome.state);

      if (outcome.sequenceCompleted) {
        audioEngine.playSequenceComplete();
        triggerHaptic([25, 35, 50]);
        showToast('Sequência K→Ás recolhida!');
      } else {
        audioEngine.playCardPlace();
        triggerHaptic(10);
      }

      checkWin(outcome.state);
      return true;
    },
    [checkWin, gameState, showToast],
  );

  const findColumnAtX = (clientX: number): number | null => {
    for (let i = 0; i < columnRefs.current.length; i += 1) {
      const el = columnRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left - 4 && clientX <= rect.right + 4) {
        return i;
      }
    }
    return null;
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    fromCol: number,
    cardIndex: number,
  ) => {
    if (result || pauseOverlay !== 'none') return;
    const col = gameState.columns[fromCol];
    if (!isValidRun(col, cardIndex)) return;

    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    const rect = e.currentTarget.getBoundingClientRect();
    setDrag({
      fromCol,
      startIndex: cardIndex,
      cards: col.slice(cardIndex),
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      cardWidth: rect.width,
      isDragging: false,
      hoveredCol: null,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const movedEnough = drag.isDragging || Math.hypot(dx, dy) > 8;
    const hovered = movedEnough ? findColumnAtX(e.clientX) : null;

    setDrag((prev) =>
      prev
        ? {
            ...prev,
            currentX: e.clientX,
            currentY: e.clientY,
            isDragging: movedEnough,
            hoveredCol: hovered,
          }
        : null,
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const session = drag;
    setDrag(null);

    if (!session.isDragging) {
      // Tap-to-Move inteligente
      const bestDest = findBestTapDestination(gameState, session.fromCol, session.startIndex);
      if (bestDest !== null) {
        executeMove(session.fromCol, session.startIndex, bestDest);
      } else {
        audioEngine.playError();
        triggerHaptic(18);
        showToast('Sem destino válido para esta carta.');
      }
      return;
    }

    const dropCol = findColumnAtX(e.clientX);
    if (dropCol !== null && dropCol !== session.fromCol) {
      executeMove(session.fromCol, session.startIndex, dropCol);
    }
  };

  const handleDealStock = () => {
    if (result || pauseOverlay !== 'none' || dealingCards.length > 0) return;
    const currentStockBatch = gameState.stock[gameState.stock.length - 1];
    const outcome = dealFromStock(gameState);
    if (!outcome.ok) {
      audioEngine.playError();
      triggerHaptic([30, 20, 30]);
      if (outcome.reason === 'empty_column') {
        showToast('Preencha todas as colunas vazias antes de comprar!');
      } else {
        showToast('Não há mais cartas no monte.');
      }
      return;
    }

    setHintMove(null);

    const stockRect = stockBtnRef.current?.getBoundingClientRect();
    const currColCount = gameState.columns.length;
    const currGap = tableauSize.width >= 640 ? 10 : tableauSize.width >= 420 ? 7 : 5;
    const currColWidth = Math.max(36, (tableauSize.width - currGap * (currColCount - 1)) / currColCount);
    const currCardHeight = Math.round(Math.max(68, Math.min(156, currColWidth * 1.48)));

    const flights: DealingFlightCard[] = [];
    if (stockRect && currentStockBatch) {
      for (let colIdx = 0; colIdx < currColCount; colIdx += 1) {
        const dealtCard = currentStockBatch[colIdx];
        const colEl = columnRefs.current[colIdx];
        if (!dealtCard || !colEl) continue;
        const colRect = colEl.getBoundingClientRect();
        const colBefore = gameState.columns[colIdx];
        const { faceDownStep, faceUpStep } = computeColumnSteps(
          colBefore,
          tableauSize.height,
          currCardHeight,
        );
        let stackY = 0;
        for (const c of colBefore) {
          stackY += c.faceUp ? faceUpStep : faceDownStep;
        }
        const clampedTop = Math.min(Math.max(0, colRect.height - currCardHeight - 4), stackY);

        flights.push({
          id: dealtCard.id,
          card: { ...dealtCard, faceUp: true },
          fromX: stockRect.left + stockRect.width / 2 - colRect.width / 2,
          fromY: stockRect.top + stockRect.height / 2 - currCardHeight / 2,
          toX: colRect.left,
          toY: colRect.top + clampedTop,
          width: colRect.width,
          delaySec: colIdx * 0.055,
        });
      }
    }

    if (flights.length === 0) {
      setGameState(outcome.state);
      if (outcome.sequenceCompleted) {
        audioEngine.playSequenceComplete();
        triggerHaptic([25, 35, 50]);
      } else {
        audioEngine.playCardFlip();
        triggerHaptic(14);
      }
      checkWin(outcome.state);
      return;
    }

    clearDealTimers();
    setGameState(outcome.state);
    setHiddenCardIds(new Set(flights.map((f) => f.id)));
    setDealingCards(flights);
    triggerHaptic(14);

    // Som em cascata e revelação gradual na pilha conforme cada carta pousa
    flights.forEach((f, idx) => {
      const flipTimer = window.setTimeout(() => {
        audioEngine.playCardFlip();
      }, idx * 55);
      const revealTimer = window.setTimeout(() => {
        setHiddenCardIds((prev) => {
          const next = new Set(prev);
          next.delete(f.id);
          return next;
        });
      }, idx * 55 + 245);
      dealTimersRef.current.push(flipTimer, revealTimer);
    });

    const endMs = (flights.length - 1) * 55 + 275;
    const finishTimer = window.setTimeout(() => {
      setDealingCards([]);
      setHiddenCardIds(new Set());
      if (outcome.sequenceCompleted) {
        audioEngine.playSequenceComplete();
        triggerHaptic([25, 35, 50]);
        showToast('Sequência K→Ás recolhida!');
      }
      checkWin(outcome.state);
    }, endMs);
    dealTimersRef.current.push(finishTimer);
  };

  const handleUndo = () => {
    if (result) return;
    const outcome = undoSpiderMove(gameState);
    if (!outcome.undone) return;
    audioEngine.playTap();
    triggerHaptic(10);
    setHintMove(null);
    setGameState(outcome.state);
  };

  const handleHint = () => {
    if (result) return;
    const hint = getSpiderHint(gameState);
    if (!hint) {
      showToast('Nenhuma jogada óbvia disponível. Use Desfazer.');
      return;
    }
    audioEngine.playHint();
    triggerHaptic(12);
    if (hint.type === 'deal') {
      showToast('Dica: Compre novas cartas do monte!');
      setHintMove(null);
    } else {
      setHintMove({ fromCol: hint.fromCol, toCol: hint.toCol });
      showToast(`Dica: Coluna ${hint.fromCol + 1} → Coluna ${hint.toCol + 1}`);
    }
  };

  const colCount = gameState.columns.length;
  const gapPx = tableauSize.width >= 640 ? 10 : tableauSize.width >= 420 ? 7 : 5;
  const colWidth = Math.max(36, (tableauSize.width - gapPx * (colCount - 1)) / colCount);
  const cardHeight = Math.round(Math.max(68, Math.min(156, colWidth * 1.48)));
  const compactCards = colWidth < 48;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-emerald-950/15 dark:bg-slate-950/45"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDrag(null)}
    >
      <GameHud
        title="Paciência Spider"
        levelLabel={`Nível ${gameState.level} • ${colCount} montes • Meta ${gameState.targetMoves} mov.`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('spider', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Faixa superior: 4 espaços amplos de baralhos completados + placar compacto */}
      <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between gap-2 overflow-x-hidden px-2 pt-1.5 sm:px-4">
        <div data-spider-foundations="true" className="flex items-center gap-1.5 sm:gap-2.5">
          {[0, 1, 2, 3].map((slot) => {
            const suit = gameState.completedSuits[slot];
            return (
              <div
                key={slot}
                data-foundation-slot={slot}
                className={`relative flex h-[62px] w-[44px] items-center justify-center overflow-hidden rounded-xl border transition-all sm:h-[78px] sm:w-[56px] ${
                  suit
                    ? 'border-amber-400 bg-white shadow-md ring-2 ring-amber-300/60'
                    : 'border-dashed border-amber-200/55 bg-emerald-950/35 text-amber-100/75 dark:border-amber-400/35 dark:bg-slate-900/65'
                }`}
              >
                {suit ? (
                  <>
                    <img
                      src={`/cards/${suit}-13.webp`}
                      alt={`Baralho completo ${SUIT_SYMBOLS[suit]}`}
                      className="h-full w-full object-fill"
                    />
                    <span className="absolute right-0.5 bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center leading-none">
                    <Spade className="h-3.5 w-3.5 opacity-60 sm:h-4 sm:w-4" />
                    <span className="mt-1 text-xs leading-none font-black tracking-tight opacity-80">
                      K→A
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1 text-[13px] font-bold text-slate-700 dark:text-slate-200">
          <span className="rounded-xl bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            Mov: {gameState.moves}
          </span>
          <span className="rounded-xl bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            Pts: {gameState.score}
          </span>
        </div>
      </div>

      {/* Toast informativo */}
      <div className="mx-auto flex min-h-[28px] w-full max-w-3xl items-center justify-center overflow-x-hidden px-3 py-0.5">
        {toast && (
          <span className="max-w-full truncate rounded-full bg-slate-900 px-3 py-0.5 text-sm font-extrabold text-white shadow-sm dark:bg-slate-100 dark:text-slate-900">
            {toast}
          </span>
        )}
      </div>

      {/* Mesa ampla e responsiva (8 → 7 → 6 → 5 colunas) com cartas estilo Cassino Luxo */}
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 px-1.5 pb-2 sm:px-4">
        <div
          ref={tableauRef}
          data-spider-cols={colCount}
          style={{
            gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
            gap: `${gapPx}px`,
          }}
          className="grid h-full w-full"
        >
          {gameState.columns.map((col, colIdx) => {
            const isValidDropHighlight =
              drag?.isDragging &&
              drag.hoveredCol === colIdx &&
              colIdx !== drag.fromCol &&
              canDropOnColumn(drag.cards[0], col);
            const isHintSource = hintMove?.fromCol === colIdx;
            const isHintDest = hintMove?.toCol === colIdx;

            const { faceDownStep, faceUpStep } = computeColumnSteps(
              col,
              tableauSize.height,
              cardHeight,
            );

            let currentTop = 0;

            return (
              <div
                key={colIdx}
                ref={(el) => {
                  columnRefs.current[colIdx] = el;
                }}
                className={`relative h-full rounded-xl transition-colors ${
                  isValidDropHighlight
                    ? 'bg-emerald-200/55 ring-2 ring-emerald-400 dark:bg-emerald-950/50'
                    : isHintDest
                      ? 'bg-sky-100/65 ring-2 ring-sky-400 dark:bg-sky-950/40'
                      : isHintSource
                        ? 'ring-2 ring-amber-400'
                        : 'bg-emerald-950/20 dark:bg-slate-950/45'
                }`}
              >
                {col.length === 0 && (
                  <div
                    style={{ height: `${cardHeight}px` }}
                    className="flex items-center justify-center rounded-xl border border-dashed border-amber-200/45 bg-emerald-950/20 text-sm font-extrabold text-amber-100/75"
                  >
                    K
                  </div>
                )}

                {col.map((card, cardIdx) => {
                  const topPx = currentTop;
                  currentTop += card.faceUp ? faceUpStep : faceDownStep;

                  const isBeingDragged =
                    drag?.isDragging &&
                    drag.fromCol === colIdx &&
                    cardIdx >= drag.startIndex;
                  const movable = isValidRun(col, cardIdx);

                  return (
                    <SpiderCardView
                      key={card.id}
                      card={card}
                      heightPx={cardHeight}
                      compact={compactCards}
                      movable={movable}
                      dimmed={Boolean(isBeingDragged)}
                      invisible={hiddenCardIds.has(card.id)}
                      topPx={topPx}
                      zIndex={cardIdx + 1}
                      onPointerDown={(e) => handleCardPointerDown(e, colIdx, cardIdx)}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </main>

      {/* Barra inferior de ações (Desfazer, Dica e Monte) */}
      <footer className="pb-safe mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-2 pt-1 sm:px-4">
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.history.length === 0 || Boolean(result)}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 py-2.5 text-sm font-extrabold text-slate-700 shadow-xs active:scale-[0.98] disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={Boolean(result)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm font-extrabold text-slate-700 shadow-xs active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <Lightbulb className="h-4.5 w-4.5 text-amber-500" />
          <span>Dica</span>
        </button>

        <button
          ref={stockBtnRef}
          type="button"
          onClick={handleDealStock}
          disabled={gameState.stock.length === 0 || Boolean(result) || dealingCards.length > 0}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-40"
        >
          <Layers className="h-4.5 w-4.5" />
          <span>Monte ({gameState.stock.length})</span>
        </button>
      </footer>

      {/* Animação sequencial das cartas saindo do Monte para cada pilha */}
      {dealingCards.length > 0 && (
        <div data-spider-dealing="true" className="pointer-events-none fixed inset-0 z-50">
          {dealingCards.map((flight) => (
            <motion.div
              key={flight.id}
              initial={{
                x: flight.fromX,
                y: flight.fromY,
                scale: 0.7,
                opacity: 0.9,
              }}
              animate={{
                x: flight.toX,
                y: flight.toY,
                scale: 1,
                opacity: 1,
              }}
              transition={{
                duration: 0.24,
                delay: flight.delaySec,
                ease: 'easeOut',
              }}
              style={{ width: `${flight.width}px`, height: `${cardHeight}px` }}
              className="fixed top-0 left-0"
            >
              <SpiderCardView card={flight.card} heightPx={cardHeight} elevated />
            </motion.div>
          ))}
        </div>
      )}

      {/* Overlay flutuante durante Drag-and-Drop */}
      {drag?.isDragging && (
        <div
          className="pointer-events-none fixed z-50"
          style={{
            left: drag.currentX - drag.cardWidth / 2,
            top: drag.currentY - Math.round(cardHeight * 0.42),
            width: drag.cardWidth,
          }}
        >
          {drag.cards.map((card, idx) => (
            <SpiderCardView
              key={card.id}
              card={card}
              heightPx={cardHeight}
              compact={compactCards}
              elevated
              topPx={idx * Math.min(28, Math.max(20, Math.round(cardHeight * 0.3)))}
            />
          ))}
        </div>
      )}

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Paciência Spider"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Paciência Concluída!' : 'Sem Jogadas Disponíveis'}
        subtitle={
          result?.won
            ? `Todas as 4 sequências de Rei ao Ás foram formadas no nível ${gameState.level}.`
            : `Partida encerrada com ${gameState.completedSuits.length}/4 baralhos completos.`
        }
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Movimentos', value: gameState.moves },
          { label: 'Pontuação', value: gameState.score },
        ]}
        onNextLevel={() => resetGame(gameState.level + 1)}
        onRetry={() => resetGame(gameState.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
