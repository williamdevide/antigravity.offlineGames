import { useCallback, useEffect, useRef, useState } from 'react';
import { Layers, Lightbulb, RotateCcw, Spade } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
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

export function SpiderGame({ difficulty, onBack }: SpiderGameProps) {
  const { progress, completeLevel } = useGameStore();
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
  const [result, setResult] = useState<{ won: boolean; stars: number } | null>(null);
  const [tableauSize, setTableauSize] = useState<{ width: number; height: number }>({
    width: 348,
    height: 520,
  });

  const tableauRef = useRef<HTMLDivElement | null>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);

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
      clearGameSession(sessionKey);
      setGameState(createSpiderGame(difficulty, targetLevel));
      setHintMove(null);
      setDrag(null);
      setToast(null);
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const checkWin = useCallback(
    (nextState: SpiderState) => {
      if (!isSpiderWon(nextState)) return;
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
    },
    [completeLevel, difficulty],
  );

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
    if (result) return;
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
    if (result) return;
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
    setGameState(outcome.state);
    if (outcome.sequenceCompleted) {
      audioEngine.playSequenceComplete();
      triggerHaptic([25, 35, 50]);
    } else {
      audioEngine.playCardFlip();
      triggerHaptic(14);
    }
    checkWin(outcome.state);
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
        onBack={onBack}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Faixa de status compacta */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-3 pt-2 sm:px-4">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3].map((slot) => {
            const suit = gameState.completedSuits[slot];
            return (
              <div
                key={slot}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-extrabold ${
                  suit
                    ? 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                    : 'border-slate-200 bg-white/85 text-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-700'
                }`}
              >
                {suit ? SUIT_SYMBOLS[suit] : <Spade className="h-3.5 w-3.5" />}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
          <span className="rounded-lg bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            Mov: {gameState.moves}
          </span>
          <span className="rounded-lg bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
            Pts: {gameState.score}
          </span>
        </div>
      </div>

      {/* Toast informativo */}
      <div className="mx-auto flex h-6 w-full max-w-3xl items-center justify-center px-3">
        {toast && (
          <span className="rounded-full bg-slate-900 px-3 py-0.5 text-[11px] font-bold text-white shadow-sm dark:bg-slate-100 dark:text-slate-900">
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

            const idealDownStep = Math.max(11, Math.round(cardHeight * 0.19));
            const idealUpStep = Math.max(23, Math.round(cardHeight * 0.37));
            const downCount = col.slice(0, -1).filter((c) => !c.faceUp).length;
            const upCount = Math.max(0, col.length - 1 - downCount);
            const rawSpan = downCount * idealDownStep + upCount * idealUpStep;
            const maxSpan = Math.max(60, tableauSize.height - cardHeight - 6);
            const scale = rawSpan > maxSpan ? maxSpan / rawSpan : 1;
            const faceDownStep = Math.max(6, Math.floor(idealDownStep * scale));
            const faceUpStep = Math.max(14, Math.floor(idealUpStep * scale));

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
                    className="flex items-center justify-center rounded-xl border border-dashed border-amber-200/45 bg-emerald-950/20 text-xs font-extrabold text-amber-100/65"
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
      <footer className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-3 pb-3 pt-1 sm:px-4">
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.history.length === 0 || Boolean(result)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 py-3 text-xs font-extrabold text-slate-700 shadow-xs active:scale-[0.98] disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={Boolean(result)}
          className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 text-xs font-extrabold text-slate-700 shadow-xs active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <span>Dica</span>
        </button>

        <button
          type="button"
          onClick={handleDealStock}
          disabled={gameState.stock.length === 0 || Boolean(result)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 py-3 text-xs font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-40"
        >
          <Layers className="h-4 w-4" />
          <span>Monte ({gameState.stock.length})</span>
        </button>
      </footer>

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

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title="Paciência Concluída!"
        subtitle={`Todas as 4 sequências de Rei ao Ás foram formadas no nível ${gameState.level}.`}
        stars={result?.stars ?? 0}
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
