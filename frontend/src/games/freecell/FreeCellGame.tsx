import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpToLine, Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import { playFeel } from '../shared/gameFeel';
import {
  getCardImageUrl,
  getRankLabel,
  getSuitSymbol,
  isRedSuit,
  type PlayingCardData,
} from '../shared/cardEngine';
import {
  autoSendSafeFreeCellStep,
  canAutoCompleteFreeCell,
  canDropOnFreeCellFoundation,
  canDropOnFreeCellTableau,
  createFreeCellGame,
  findBestFreeCellQuickMove,
  findFreeCellFoundationIndex,
  getFreeCellHint,
  getMaxSupermoveCount,
  isFreeCellWon,
  isValidFreeCellRun,
  moveFreeCellCards,
  stepAutoCompleteFreeCell,
  undoFreeCellMove,
  type FreeCellHint,
  type FreeCellSource,
  type FreeCellState,
} from './engine';

interface FreeCellGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const SUIT_PLACEHOLDERS = ['♠', '♥', '♦', '♣'] as const;

interface FreeCellCardViewProps {
  card: PlayingCardData;
  heightPx: number;
  selected?: boolean;
  hinted?: boolean;
  movable?: boolean;
  topPx?: number;
  zIndex?: number;
  absolute?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
}

function FreeCellCardView({
  card,
  heightPx,
  selected = false,
  hinted = false,
  movable = true,
  topPx,
  zIndex,
  absolute = true,
  onClick,
  onDoubleClick,
}: FreeCellCardViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const red = isRedSuit(card.suit);
  const rankLabel = getRankLabel(card.rank);
  const suitSymbol = getSuitSymbol(card.suit);

  return (
    <button
      type="button"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label={`${rankLabel}${suitSymbol}`}
      style={{
        height: `${heightPx}px`,
        ...(topPx !== undefined ? { top: `${topPx}px` } : {}),
        ...(zIndex !== undefined ? { zIndex } : {}),
      }}
      className={`${absolute ? 'absolute inset-x-0' : 'relative w-full'} overflow-hidden rounded-lg border bg-white text-left transition-transform select-none sm:rounded-xl ${
        selected
          ? '-translate-y-1 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.45)] ring-2 ring-amber-400'
          : hinted
            ? 'border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.65)] ring-2 ring-sky-400'
            : movable
              ? 'border-slate-300/95 shadow-[0_2px_6px_rgba(15,23,42,0.28)]'
              : 'border-slate-300/80 brightness-[0.96] shadow-[0_1px_4px_rgba(15,23,42,0.22)]'
      }`}
    >
      {/* Fallback nítido e instantâneo */}
      <div
        className={`flex h-full w-full flex-col justify-between p-0.5 leading-none sm:p-1 ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-black">
          <span>{rankLabel}</span>
          <span>{suitSymbol}</span>
        </div>
        <div className="self-center text-sm font-black opacity-80 sm:text-lg">
          {suitSymbol}
        </div>
      </div>

      {!imgFailed && (
        <img
          src={getCardImageUrl(card.suit, card.rank)}
          alt={`${rankLabel}${suitSymbol}`}
          draggable={false}
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full bg-white object-fill"
        />
      )}
    </button>
  );
}

function isSameSource(a: FreeCellSource | null, b: FreeCellSource): boolean {
  if (!a || a.zone !== b.zone) return false;
  if (a.zone === 'freecell' && b.zone === 'freecell') return a.index === b.index;
  if (a.zone === 'tableau' && b.zone === 'tableau') {
    return a.col === b.col && a.cardIndex === b.cardIndex;
  }
  return false;
}

function computeStep(count: number, availHeight: number, cardHeight: number): number {
  if (count <= 1) return 0;
  const ideal = Math.max(21, Math.round(cardHeight * 0.36));
  const maxSpan = Math.max(60, availHeight - cardHeight - 10);
  return Math.max(13, Math.min(ideal, Math.floor(maxSpan / (count - 1))));
}

export function FreeCellGame({ difficulty, onBack }: FreeCellGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.freecell?.[difficulty]?.level ?? 1;
  const sessionKey = buildSessionKey('freecell', difficulty);

  const [gameState, setGameState] = useState<FreeCellState>(() => {
    const saved = loadGameSession<FreeCellState>(sessionKey);
    if (
      saved &&
      saved.columns?.length === 8 &&
      saved.freeCells?.length === 4 &&
      saved.foundations?.length === 4 &&
      !isFreeCellWon(saved)
    ) {
      return saved;
    }
    return createFreeCellGame(difficulty, initialLevel);
  });

  const [selected, setSelected] = useState<FreeCellSource | null>(null);
  const [hint, setHint] = useState<FreeCellHint | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; lostStars?: number } | null>(
    null,
  );
  const [tableauSize, setTableauSize] = useState({ width: 366, height: 480 });

  const tableauRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  useEffect(() => {
    const el = tableauRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setTableauSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (result || isFreeCellWon(gameState)) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<FreeCellState>(sessionKey, {
      ...gameState,
      history: gameState.history.slice(-45),
    });
  }, [gameState, result, sessionKey]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2000);
  }, []);

  const checkWin = useCallback(
    (nextState: FreeCellState) => {
      if (isFreeCellWon(nextState)) {
        setAutoCompleting(false);
        const stars =
          nextState.moves <= nextState.targetMoves
            ? 3
            : nextState.moves <= nextState.targetMoves + 30
              ? 2
              : 1;
        completeLevel('freecell', difficulty, stars, nextState.score);
        playFeel('victory');
        setResult({ won: true, stars });
        return true;
      }
      return false;
    },
    [completeLevel, difficulty],
  );

  useEffect(() => {
    if (!autoCompleting || result || pauseOverlay !== 'none') return;
    const timer = window.setTimeout(() => {
      setGameState((curr) => {
        const step = stepAutoCompleteFreeCell(curr);
        if (!step.moved) {
          setAutoCompleting(false);
          return curr;
        }
        playFeel('drop');
        if (isFreeCellWon(step.state)) {
          window.setTimeout(() => checkWin(step.state), 60);
        }
        return step.state;
      });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [autoCompleting, checkWin, gameState, pauseOverlay, result]);

  const resetGame = useCallback(
    (targetLevel: number) => {
      clearGameSession(sessionKey);
      setGameState(createFreeCellGame(difficulty, targetLevel));
      setSelected(null);
      setHint(null);
      setToast(null);
      setAutoCompleting(false);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    setAutoCompleting(false);
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({ won: false, stars: 0, lostStars: lost });
  }, [recordDefeat, sessionKey]);

  const getSelectedCards = (sel: FreeCellSource | null): PlayingCardData[] => {
    if (!sel) return [];
    if (sel.zone === 'freecell') {
      const c = gameState.freeCells[sel.index];
      return c ? [c] : [];
    }
    const col = gameState.columns[sel.col];
    return col ? col.slice(sel.cardIndex) : [];
  };

  const tryQuickMove = (from: FreeCellSource) => {
    const best = findBestFreeCellQuickMove(gameState, from);
    if (!best) return false;
    const res = moveFreeCellCards(gameState, from, best);
    if (!res.moved) return false;
    setSelected(null);
    setHint(null);
    setGameState(res.state);
    playFeel(res.toFoundation ? 'combo' : 'drop');
    checkWin(res.state);
    return true;
  };

  const handleFreeCellTap = (index: number) => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    const occupant = gameState.freeCells[index];

    if (selected && occupant === null) {
      const res = moveFreeCellCards(gameState, selected, { zone: 'freecell', index });
      if (res.moved) {
        setSelected(null);
        setHint(null);
        setGameState(res.state);
        playFeel('drop');
        checkWin(res.state);
        return;
      }
      playFeel('error');
      showToast('Apenas 1 carta por vez cabe na célula livre.');
      return;
    }

    if (occupant) {
      const src: FreeCellSource = { zone: 'freecell', index };
      if (isSameSource(selected, src)) {
        if (!tryQuickMove(src)) {
          setSelected(null);
          playFeel('tap');
        }
        return;
      }
      setSelected(src);
      setHint(null);
      playFeel('select');
    } else {
      setSelected(null);
    }
  };

  const handleFoundationTap = (index: number) => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    if (!selected) return;
    const res = moveFreeCellCards(gameState, selected, { zone: 'foundation', index });
    if (res.moved) {
      setSelected(null);
      setHint(null);
      setGameState(res.state);
      playFeel('combo');
      checkWin(res.state);
      return;
    }
    playFeel('error');
    setSelected(null);
  };

  const handleTableauTap = (col: number, cardIndex?: number) => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    const pile = gameState.columns[col];

    if (selected) {
      if (selected.zone === 'tableau' && selected.col === col && cardIndex === selected.cardIndex) {
        if (!tryQuickMove(selected)) {
          setSelected(null);
          playFeel('tap');
        }
        return;
      }

      const res = moveFreeCellCards(gameState, selected, { zone: 'tableau', col });
      if (res.moved) {
        setSelected(null);
        setHint(null);
        setGameState(res.state);
        playFeel('drop');
        checkWin(res.state);
        return;
      }
    }

    if (cardIndex !== undefined && isValidFreeCellRun(pile, cardIndex)) {
      const runLen = pile.length - cardIndex;
      const maxSuper = getMaxSupermoveCount(gameState, false);
      if (runLen > maxSuper) {
        playFeel('error');
        showToast(`Supermove exige espaço! Máximo atual: ${maxSuper} cartas.`);
        return;
      }
      setSelected({ zone: 'tableau', col, cardIndex });
      setHint(null);
      playFeel('select');
      return;
    }

    if (selected) {
      setSelected(null);
      playFeel('error');
    }
  };

  const handleAutoSendButton = () => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;

    if (canAutoCompleteFreeCell(gameState)) {
      setSelected(null);
      setHint(null);
      setAutoCompleting(true);
      playFeel('combo');
      return;
    }

    // Sobe todas as cartas seguras em cadeia
    let curr = gameState;
    let movedCount = 0;
    for (let guard = 0; guard < 52; guard += 1) {
      const step = autoSendSafeFreeCellStep(curr);
      if (!step.moved) break;
      curr = step.state;
      movedCount += 1;
    }

    if (movedCount > 0) {
      setSelected(null);
      setHint(null);
      setGameState(curr);
      playFeel('combo');
      showToast(`${movedCount} ${movedCount === 1 ? 'carta enviada' : 'cartas enviadas'} à fundação!`);
      checkWin(curr);
      return;
    }

    // Se nenhuma "segura", tenta enviar a carta selecionada ou primeira elegível
    if (selected) {
      const cards = getSelectedCards(selected);
      if (cards.length === 1) {
        const fIdx = findFreeCellFoundationIndex(gameState, cards[0]);
        if (fIdx !== null) {
          const res = moveFreeCellCards(gameState, selected, { zone: 'foundation', index: fIdx });
          if (res.moved) {
            setSelected(null);
            setGameState(res.state);
            playFeel('combo');
            checkWin(res.state);
            return;
          }
        }
      }
    }

    playFeel('error');
    showToast('Nenhuma carta pronta para subir agora.');
  };

  const handleUndo = () => {
    if (result || autoCompleting) return;
    const outcome = undoFreeCellMove(gameState);
    if (!outcome.undone) return;
    setSelected(null);
    setHint(null);
    setGameState(outcome.state);
    playFeel('tap');
  };

  const handleHint = () => {
    if (result || autoCompleting) return;
    const nextHint = getFreeCellHint(gameState);
    if (!nextHint) {
      playFeel('error');
      showToast('Sem jogadas disponíveis. Tente Desfazer!');
      return;
    }
    audioEngine.playHint();
    setHint(nextHint);
    setSelected(null);

    if (nextHint.to.zone === 'foundation') {
      showToast('Dica: Envie a carta destacada para a Fundação!');
    } else if (nextHint.to.zone === 'freecell') {
      showToast('Dica: Guarde a carta destacada em uma Célula Livre!');
    } else {
      showToast(`Dica: Mova para a Coluna ${nextHint.to.col + 1}!`);
    }
  };

  const gapPx = tableauSize.width >= 600 ? 8 : 4;
  const colWidth = Math.max(38, (tableauSize.width - gapPx * 7) / 8);
  const cardHeight = Math.round(Math.max(60, Math.min(126, colWidth * 1.44)));
  const topSlotHeight = Math.min(cardHeight, 88);

  const selectedCards = getSelectedCards(selected);
  const maxSuper = getMaxSupermoveCount(gameState, false);
  const canAutoComplete = canAutoCompleteFreeCell(gameState);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-emerald-950/30 dark:bg-slate-950/55"
    >
      <GameHud
        title="FreeCell"
        levelLabel={`Nível ${gameState.level} • Pilha máx ${maxSuper} • Meta ${gameState.targetMoves} mov.`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('freecell', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Topo em 8 colunas: 4 Células Livres (esq) + 4 Fundações (dir) */}
      <div className="mx-auto w-full max-w-3xl shrink-0 overflow-x-hidden px-1.5 pt-2 sm:px-4">
        <div
          style={{ gap: `${gapPx}px` }}
          className="grid grid-cols-8 items-start"
        >
          {/* 4 Células Livres */}
          {gameState.freeCells.map((card, idx) => {
            const isSel = selected?.zone === 'freecell' && selected.index === idx;
            const isHintFrom = hint?.from.zone === 'freecell' && hint.from.index === idx;
            const isHintTo = hint?.to.zone === 'freecell' && hint.to.index === idx;
            const canAccept = card === null && selectedCards.length === 1;

            return (
              <div
                key={`fc-${idx}`}
                style={{ height: `${topSlotHeight}px` }}
                className="relative"
              >
                {card ? (
                  <FreeCellCardView
                    card={card}
                    heightPx={topSlotHeight}
                    absolute={false}
                    selected={isSel}
                    hinted={isHintFrom}
                    onClick={() => handleFreeCellTap(idx)}
                    onDoubleClick={() => tryQuickMove({ zone: 'freecell', index: idx })}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFreeCellTap(idx)}
                    aria-label={`Célula livre ${idx + 1}`}
                    style={{ height: `${topSlotHeight}px` }}
                    className={`flex w-full items-center justify-center rounded-lg border border-dashed text-xs leading-none font-black tracking-tighter transition-colors sm:rounded-xl ${
                      isHintTo
                        ? 'border-sky-300 bg-sky-400/35 text-white ring-2 ring-sky-400'
                        : canAccept
                          ? 'border-emerald-300 bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300'
                          : 'border-emerald-200/45 bg-emerald-950/40 text-emerald-100/65'
                    }`}
                  >
                    LIVRE
                  </button>
                )}
              </div>
            );
          })}

          {/* 4 Fundações */}
          {gameState.foundations.map((pile, fIdx) => {
            const top = pile[pile.length - 1];
            const canAccept =
              selectedCards.length === 1 && canDropOnFreeCellFoundation(selectedCards[0], pile);
            const isHintTo = hint?.to.zone === 'foundation' && hint.to.index === fIdx;

            return (
              <div
                key={`fn-${fIdx}`}
                style={{ height: `${topSlotHeight}px` }}
                className="relative"
              >
                {top ? (
                  <FreeCellCardView
                    card={top}
                    heightPx={topSlotHeight}
                    absolute={false}
                    hinted={canAccept || isHintTo}
                    onClick={() => handleFoundationTap(fIdx)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFoundationTap(fIdx)}
                    aria-label={`Fundação ${fIdx + 1}`}
                    style={{ height: `${topSlotHeight}px` }}
                    className={`flex w-full flex-col items-center justify-center rounded-lg border border-dashed transition-colors sm:rounded-xl ${
                      canAccept || isHintTo
                        ? 'border-amber-300 bg-amber-400/35 text-amber-100 ring-2 ring-amber-300'
                        : 'border-amber-300/50 bg-amber-950/35 text-amber-100/75'
                    }`}
                  >
                    <span className="text-sm font-black sm:text-base">
                      {SUIT_PLACEHOLDERS[fIdx]}
                    </span>
                    <span className="text-xs leading-none font-black opacity-85">A→K</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Faixa de placar + Supermove / Toast / Auto-Completar */}
        <div className="mt-1.5 flex min-h-[32px] min-w-0 items-center justify-between gap-2">
          <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-extrabold whitespace-nowrap text-white">
            <span className="rounded-lg bg-slate-900/75 px-2 py-0.5 backdrop-blur-xs">
              Mov: {gameState.moves}
            </span>
            <span className="rounded-lg bg-slate-900/75 px-2 py-0.5 backdrop-blur-xs">
              Pts: {gameState.score}
            </span>
          </div>

          {toast ? (
            <span className="min-w-0 truncate rounded-full bg-slate-950/90 px-2.5 py-0.5 text-sm font-extrabold text-amber-200 shadow-xs">
              {toast}
            </span>
          ) : canAutoComplete ? (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setAutoCompleting(true);
                playFeel('combo');
              }}
              className="flex min-h-[44px] shrink-0 animate-pulse items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[13px] font-black text-slate-950 shadow-md"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Completar</span>
            </button>
          ) : (
            <span className="min-w-0 truncate text-right text-[13px] font-bold text-emerald-100/90">
              Pilha: até {maxSuper}
            </span>
          )}
        </div>
      </div>

      {/* Mesa principal: 8 Colunas abertas */}
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 px-1.5 pt-1 pb-2 sm:px-4">
        <div
          ref={tableauRef}
          style={{
            gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
            gap: `${gapPx}px`,
          }}
          className="grid h-full w-full"
        >
          {gameState.columns.map((col, colIdx) => {
            const canAccept =
              selectedCards.length > 0 &&
              !(selected?.zone === 'tableau' && selected.col === colIdx) &&
              canDropOnFreeCellTableau(selectedCards, col, gameState);
            const isHintDest = hint?.to.zone === 'tableau' && hint.to.col === colIdx;
            const step = computeStep(col.length, tableauSize.height, cardHeight);

            return (
              <div
                key={colIdx}
                onClick={() => {
                  if (col.length === 0) handleTableauTap(colIdx);
                }}
                className={`relative h-full rounded-lg transition-colors sm:rounded-xl ${
                  canAccept
                    ? 'bg-emerald-300/25 ring-2 ring-emerald-300/85'
                    : isHintDest
                      ? 'bg-sky-300/25 ring-2 ring-sky-400'
                      : 'bg-emerald-950/20 dark:bg-slate-950/35'
                }`}
              >
                {col.length === 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTableauTap(colIdx);
                    }}
                    aria-label={`Coluna vazia ${colIdx + 1}`}
                    style={{ height: `${cardHeight}px` }}
                    className="flex w-full items-center justify-center rounded-lg border border-dashed border-emerald-200/40 text-sm font-black text-emerald-100/65 sm:rounded-xl"
                  >
                    +
                  </button>
                )}

                {col.map((card, cardIdx) => {
                  const movable =
                    isValidFreeCellRun(col, cardIdx) && col.length - cardIdx <= maxSuper;
                  const isPartOfSelection =
                    selected?.zone === 'tableau' &&
                    selected.col === colIdx &&
                    cardIdx >= selected.cardIndex;
                  const isHintSource =
                    hint?.from.zone === 'tableau' &&
                    hint.from.col === colIdx &&
                    cardIdx >= hint.from.cardIndex;

                  return (
                    <FreeCellCardView
                      key={card.id}
                      card={card}
                      heightPx={cardHeight}
                      topPx={cardIdx * step}
                      zIndex={cardIdx + 1}
                      movable={movable}
                      selected={isPartOfSelection}
                      hinted={isHintSource}
                      onClick={() => handleTableauTap(colIdx, cardIdx)}
                      onDoubleClick={() => {
                        if (movable) {
                          tryQuickMove({ zone: 'tableau', col: colIdx, cardIndex: cardIdx });
                        }
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </main>

      {/* Rodapé de ações */}
      <footer className="pb-safe mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-2 pt-1 sm:px-4">
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.history.length === 0 || Boolean(result) || autoCompleting}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 py-2 text-[13px] font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40 sm:text-sm"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={Boolean(result) || autoCompleting}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-4 py-2 text-[13px] font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40 sm:text-sm"
        >
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <span>Dica</span>
        </button>

        <button
          type="button"
          onClick={handleAutoSendButton}
          disabled={Boolean(result) || autoCompleting}
          className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl py-2 text-[13px] font-black text-white shadow-md active:scale-[0.98] disabled:opacity-40 sm:text-sm ${
            canAutoComplete
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600'
              : 'bg-gradient-to-r from-amber-500 to-orange-600'
          }`}
        >
          {canAutoComplete ? (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Auto-Completar</span>
            </>
          ) : (
            <>
              <ArrowUpToLine className="h-4 w-4" />
              <span>Auto-Subir</span>
            </>
          )}
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="FreeCell"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'FreeCell Concluído!' : 'Partida Encerrada'}
        subtitle={
          result?.won
            ? `Todas as 52 cartas chegaram às fundações no nível ${gameState.level}.`
            : 'Reorganize as colunas livres e tente novamente!'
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
