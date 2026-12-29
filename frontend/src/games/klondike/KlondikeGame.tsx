import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ArrowUpToLine,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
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
  autoSendToKlondikeFoundation,
  canAutoCompleteKlondike,
  canDropOnKlondikeFoundation,
  canDropOnKlondikeTableau,
  createKlondikeGame,
  drawKlondikeStock,
  findBestKlondikeDestination,
  findFoundationIndexForCard,
  getKlondikeHint,
  hasAnyKlondikeMove,
  isKlondikeWon,
  isValidKlondikeRun,
  moveKlondikeCards,
  stepAutoCompleteKlondike,
  undoKlondikeMove,
  type KlondikeHint,
  type KlondikeLocation,
  type KlondikeState,
} from './engine';

interface KlondikeGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const FOUNDATION_SUIT_ICONS = ['♠', '♥', '♦', '♣'] as const;

interface PlayingCardTileProps {
  card: PlayingCardData;
  heightPx: number;
  selected?: boolean;
  hinted?: boolean;
  topPx?: number;
  leftPx?: number;
  zIndex?: number;
  absolute?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
}

function PlayingCardTile({
  card,
  heightPx,
  selected = false,
  hinted = false,
  topPx,
  leftPx,
  zIndex,
  absolute = true,
  onClick,
  onDoubleClick,
}: PlayingCardTileProps) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  const style: React.CSSProperties = {
    height: `${heightPx}px`,
    ...(topPx !== undefined ? { top: `${topPx}px` } : {}),
    ...(leftPx !== undefined ? { left: `${leftPx}px` } : {}),
    ...(zIndex !== undefined ? { zIndex } : {}),
  };

  if (!card.faceUp) {
    const patternId = `klondike-back-${uid}`;
    return (
      <div
        style={style}
        className={`${absolute ? 'absolute inset-x-0' : 'relative w-full'} overflow-hidden rounded-lg border border-amber-300/70 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] p-[2.5px] shadow-md select-none sm:rounded-xl`}
      >
        <div className="relative h-full w-full overflow-hidden rounded-md border border-amber-200/55 sm:rounded-lg">
          <svg className="h-full w-full" aria-hidden="true">
            <defs>
              <pattern id={patternId} width="10" height="10" patternUnits="userSpaceOnUse">
                <path
                  d="M5 0L10 5L5 10L0 5Z"
                  fill="none"
                  stroke="#FCD34D"
                  strokeOpacity="0.34"
                  strokeWidth="0.9"
                />
                <circle cx="5" cy="5" r="1.1" fill="#FDE68A" fillOpacity="0.42" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
        </div>
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const rankLabel = getRankLabel(card.rank);
  const suitSymbol = getSuitSymbol(card.suit);

  return (
    <button
      type="button"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label={`${rankLabel}${suitSymbol}`}
      style={style}
      className={`${absolute ? 'absolute inset-x-0' : 'relative w-full'} overflow-hidden rounded-lg border bg-white text-left transition-transform select-none sm:rounded-xl ${
        selected
          ? '-translate-y-1 border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.45)] ring-2 ring-amber-400'
          : hinted
            ? 'border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.65)] ring-2 ring-sky-400'
            : 'border-slate-300/95 shadow-[0_2px_6px_rgba(15,23,42,0.28)]'
      }`}
    >
      {/* Fallback imediato enquanto a imagem .webp decodifica */}
      <div
        className={`flex h-full w-full flex-col justify-between p-1 leading-none ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-black">
          <span>{rankLabel}</span>
          <span>{suitSymbol}</span>
        </div>
        <div className="self-center text-base font-black opacity-80 sm:text-xl">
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

function isSameLocation(a: KlondikeLocation | null, b: KlondikeLocation): boolean {
  if (!a || a.zone !== b.zone) return false;
  if (a.zone === 'waste' && b.zone === 'waste') return true;
  if (a.zone === 'foundation' && b.zone === 'foundation') return a.index === b.index;
  if (a.zone === 'tableau' && b.zone === 'tableau') {
    return a.col === b.col && a.cardIndex === b.cardIndex;
  }
  return false;
}

function computeColumnSteps(
  col: readonly PlayingCardData[],
  availHeight: number,
  cardHeight: number,
): { faceDownStep: number; faceUpStep: number } {
  const idealDown = Math.max(9, Math.round(cardHeight * 0.16));
  const idealUp = Math.max(22, Math.round(cardHeight * 0.34));
  const downCount = col.slice(0, -1).filter((c) => !c.faceUp).length;
  const upCount = Math.max(0, col.length - 1 - downCount);
  const rawSpan = downCount * idealDown + upCount * idealUp;
  const maxSpan = Math.max(60, availHeight - cardHeight - 10);
  const scale = rawSpan > maxSpan ? maxSpan / rawSpan : 1;
  return {
    faceDownStep: Math.max(5, Math.floor(idealDown * scale)),
    faceUpStep: Math.max(14, Math.floor(idealUp * scale)),
  };
}

export function KlondikeGame({ difficulty, onBack }: KlondikeGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.klondike?.[difficulty]?.level ?? 1;
  const sessionKey = buildSessionKey('klondike', difficulty);

  const [gameState, setGameState] = useState<KlondikeState>(() => {
    const saved = loadGameSession<KlondikeState>(sessionKey);
    if (saved && saved.columns?.length === 7 && saved.foundations?.length === 4 && !isKlondikeWon(saved)) {
      return saved;
    }
    return createKlondikeGame(difficulty, initialLevel);
  });

  const [selected, setSelected] = useState<KlondikeLocation | null>(null);
  const [hint, setHint] = useState<KlondikeHint | null>(null);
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
    if (result || isKlondikeWon(gameState)) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<KlondikeState>(sessionKey, {
      ...gameState,
      history: gameState.history.slice(-45),
    });
  }, [gameState, result, sessionKey]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2000);
  }, []);

  const handleWinCheck = useCallback(
    (nextState: KlondikeState) => {
      if (isKlondikeWon(nextState)) {
        setAutoCompleting(false);
        const stars =
          nextState.moves <= nextState.targetMoves
            ? 3
            : nextState.moves <= nextState.targetMoves + 35
              ? 2
              : 1;
        completeLevel('klondike', difficulty, stars, nextState.score);
        playFeel('victory');
        setResult({ won: true, stars });
        return true;
      }
      return false;
    },
    [completeLevel, difficulty],
  );

  // Animação suave de Auto-Completar
  useEffect(() => {
    if (!autoCompleting || result || pauseOverlay !== 'none') return;
    const timer = window.setTimeout(() => {
      setGameState((curr) => {
        const step = stepAutoCompleteKlondike(curr);
        if (!step.moved) {
          setAutoCompleting(false);
          return curr;
        }
        playFeel('drop');
        if (isKlondikeWon(step.state)) {
          window.setTimeout(() => handleWinCheck(step.state), 60);
        }
        return step.state;
      });
    }, 85);
    return () => window.clearTimeout(timer);
  }, [autoCompleting, gameState, handleWinCheck, pauseOverlay, result]);

  const resetGame = useCallback(
    (targetLevel: number) => {
      clearGameSession(sessionKey);
      setGameState(createKlondikeGame(difficulty, targetLevel));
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

  const getSelectedCard = (sel: KlondikeLocation | null): PlayingCardData | null => {
    if (!sel) return null;
    if (sel.zone === 'waste') return gameState.waste[gameState.waste.length - 1] ?? null;
    if (sel.zone === 'foundation') {
      const pile = gameState.foundations[sel.index];
      return pile?.[pile.length - 1] ?? null;
    }
    return gameState.columns[sel.col]?.[sel.cardIndex] ?? null;
  };

  const trySmartSend = (from: KlondikeLocation) => {
    const autoFound = autoSendToKlondikeFoundation(gameState, from);
    if (autoFound.moved) {
      setSelected(null);
      setHint(null);
      setGameState(autoFound.state);
      playFeel('combo');
      handleWinCheck(autoFound.state);
      return true;
    }

    const best = findBestKlondikeDestination(gameState, from);
    if (best) {
      const outcome = moveKlondikeCards(gameState, from, best);
      if (outcome.moved) {
        setSelected(null);
        setHint(null);
        setGameState(outcome.state);
        playFeel(outcome.toFoundation ? 'combo' : 'drop');
        handleWinCheck(outcome.state);
        return true;
      }
    }
    return false;
  };

  const handleStockTap = () => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    setSelected(null);
    setHint(null);
    const outcome = drawKlondikeStock(gameState);
    if (!outcome.ok) {
      playFeel('error');
      if (outcome.reason === 'recycle_limit') {
        showToast('Limite de reciclagens do monte atingido!');
      } else {
        showToast('Monte vazio.');
      }
      return;
    }
    setGameState(outcome.state);
    audioEngine.playCardFlip();
  };

  const handleWasteTap = () => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    if (gameState.waste.length === 0) return;
    const loc: KlondikeLocation = { zone: 'waste' };

    if (isSameLocation(selected, loc)) {
      if (!trySmartSend(loc)) {
        setSelected(null);
        playFeel('tap');
      }
      return;
    }

    setSelected(loc);
    setHint(null);
    playFeel('select');
  };

  const handleFoundationTap = (index: number) => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;

    if (selected) {
      const outcome = moveKlondikeCards(gameState, selected, { zone: 'foundation', index });
      if (outcome.moved) {
        setSelected(null);
        setHint(null);
        setGameState(outcome.state);
        playFeel('combo');
        handleWinCheck(outcome.state);
        return;
      }
    }

    const pile = gameState.foundations[index];
    if (pile.length > 0) {
      const loc: KlondikeLocation = { zone: 'foundation', index };
      if (isSameLocation(selected, loc)) {
        setSelected(null);
      } else {
        setSelected(loc);
        playFeel('select');
      }
    } else {
      setSelected(null);
    }
  };

  const handleTableauTap = (col: number, cardIndex?: number) => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;
    const pile = gameState.columns[col];

    // Se já havia uma seleção, tenta mover para esta coluna primeiro
    if (selected) {
      if (selected.zone === 'tableau' && selected.col === col && cardIndex === selected.cardIndex) {
        // Segundo toque na mesma carta → envia automaticamente para fundação ou melhor destino!
        if (!trySmartSend(selected)) {
          setSelected(null);
          playFeel('tap');
        }
        return;
      }

      const outcome = moveKlondikeCards(gameState, selected, { zone: 'tableau', col });
      if (outcome.moved) {
        setSelected(null);
        setHint(null);
        setGameState(outcome.state);
        playFeel('drop');
        handleWinCheck(outcome.state);
        return;
      }
    }

    // Caso contrário, seleciona a carta/pilha tocada
    if (cardIndex !== undefined && isValidKlondikeRun(pile, cardIndex)) {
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

  const handleQuickFoundationButton = () => {
    if (result || pauseOverlay !== 'none' || autoCompleting) return;

    if (canAutoCompleteKlondike(gameState)) {
      setSelected(null);
      setHint(null);
      setAutoCompleting(true);
      playFeel('combo');
      return;
    }

    if (selected) {
      const res = autoSendToKlondikeFoundation(gameState, selected);
      if (res.moved) {
        setSelected(null);
        setHint(null);
        setGameState(res.state);
        playFeel('combo');
        handleWinCheck(res.state);
        return;
      }
    }

    // Busca qualquer carta exposta (mesa ou descarte) pronta para fundação
    if (gameState.waste.length > 0) {
      const res = autoSendToKlondikeFoundation(gameState, { zone: 'waste' });
      if (res.moved) {
        setSelected(null);
        setHint(null);
        setGameState(res.state);
        playFeel('combo');
        handleWinCheck(res.state);
        return;
      }
    }
    for (let col = 0; col < gameState.columns.length; col += 1) {
      const pile = gameState.columns[col];
      if (pile.length === 0) continue;
      const res = autoSendToKlondikeFoundation(gameState, {
        zone: 'tableau',
        col,
        cardIndex: pile.length - 1,
      });
      if (res.moved) {
        setSelected(null);
        setHint(null);
        setGameState(res.state);
        playFeel('combo');
        handleWinCheck(res.state);
        return;
      }
    }

    playFeel('error');
    showToast('Nenhuma carta pronta para subir à fundação.');
  };

  const handleUndo = () => {
    if (result || autoCompleting) return;
    const outcome = undoKlondikeMove(gameState);
    if (!outcome.undone) return;
    setSelected(null);
    setHint(null);
    setGameState(outcome.state);
    playFeel('tap');
  };

  const handleHint = () => {
    if (result || autoCompleting) return;
    const nextHint = getKlondikeHint(gameState);
    if (!nextHint) {
      playFeel('error');
      showToast('Sem jogadas disponíveis. Tente Desfazer.');
      if (!hasAnyKlondikeMove(gameState)) {
        showToast('Sem movimentos restantes — use Desfazer ou reinicie.');
      }
      return;
    }
    audioEngine.playHint();
    setHint(nextHint);
    setSelected(null);

    if (nextHint.type === 'draw') {
      showToast('Dica: Compre do monte!');
    } else if (nextHint.type === 'recycle') {
      showToast('Dica: Recicle o monte de descarte!');
    } else if (nextHint.to.zone === 'foundation') {
      showToast('Dica: Envie a carta destacada para a Fundação!');
    } else {
      showToast(`Dica: Mova para a Coluna ${nextHint.to.col + 1}!`);
    }
  };

  const gapPx = tableauSize.width >= 600 ? 10 : 5;
  const colWidth = Math.max(28, Math.floor((tableauSize.width - gapPx * 6) / 7));
  const cardHeight = Math.round(Math.max(54, Math.min(132, colWidth * 1.44)));
  const topCardHeight = Math.min(cardHeight, 96);

  const selectedCard = getSelectedCard(selected);
  const canAutoComplete = canAutoCompleteKlondike(gameState);
  const anyReadyForFoundation =
    (gameState.waste.length > 0 &&
      findFoundationIndexForCard(gameState, gameState.waste[gameState.waste.length - 1]) !== null) ||
    gameState.columns.some(
      (col) => col.length > 0 && findFoundationIndexForCard(gameState, col[col.length - 1]) !== null,
    );

  const visibleWaste =
    gameState.drawCount === 3 ? gameState.waste.slice(-3) : gameState.waste.slice(-1);

  const recyclesLeft =
    gameState.maxRecycles !== null ? Math.max(0, gameState.maxRecycles - gameState.recyclesUsed) : null;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-emerald-950/25 dark:bg-slate-950/55"
    >
      <GameHud
        title="Paciência Klondike"
        levelLabel={`Nível ${gameState.level} • Compra ${gameState.drawCount} • Meta ${gameState.targetMoves} mov.`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('klondike', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Topo alinhado em 7 colunas: Monte (1) + Descarte (2) + 4 Fundações (4..7) */}
      <div className="mx-auto w-full max-w-3xl shrink-0 overflow-x-hidden px-1.5 pt-2 pb-0.5 sm:px-4">
        <div
          style={{ gap: `${gapPx}px` }}
          className="grid grid-cols-7 items-start"
        >
          {/* Coluna 1: Monte de Compra */}
          <button
            type="button"
            onClick={handleStockTap}
            aria-label={gameState.stock.length > 0 ? 'Comprar carta do monte' : 'Reciclar descarte'}
            style={{ height: `${topCardHeight}px` }}
            className={`relative flex w-full min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg border transition-transform active:scale-95 sm:rounded-xl ${
              gameState.stock.length > 0
                ? 'border-amber-300/80 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] shadow-md'
                : 'border-dashed border-amber-200/60 bg-emerald-950/40 text-amber-100'
            } ${hint?.type === 'draw' || hint?.type === 'recycle' ? 'ring-2 ring-sky-400' : ''}`}
          >
            {gameState.stock.length > 0 ? (
              <>
                <span className="rounded-full bg-amber-400/95 px-1.5 py-0.5 text-[13px] leading-tight font-black text-slate-950 shadow-xs">
                  {gameState.stock.length}
                </span>
                <span className="mt-1 text-xs leading-none font-extrabold text-amber-100/90">
                  +{gameState.drawCount}
                </span>
              </>
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <RefreshCw className="h-4 w-4 opacity-85" />
                <span className="text-xs leading-none font-black opacity-85">
                  {recyclesLeft !== null ? `${recyclesLeft}×` : '∞'}
                </span>
              </div>
            )}
          </button>

          {/* Colunas 2–3: Descarte (leque de até 3 cartas no modo Compra 3) */}
          <div
            style={{ height: `${topCardHeight}px` }}
            className="relative col-span-2 min-w-0"
          >
            {visibleWaste.length === 0 ? (
              <div
                style={{ width: `${colWidth}px`, height: `${topCardHeight}px` }}
                className="flex max-w-full items-center justify-center rounded-lg border border-dashed border-emerald-200/35 bg-emerald-950/25 text-xs font-bold text-emerald-100/60 sm:rounded-xl"
              >
                —
              </div>
            ) : (
              visibleWaste.map((card, idx) => {
                const isTop = idx === visibleWaste.length - 1;
                const fanOffset =
                  gameState.drawCount === 3
                    ? idx * Math.min(14, Math.floor((colWidth + gapPx) / 2))
                    : 0;
                const isSel = isTop && selected?.zone === 'waste';
                const isHinted =
                  isTop && hint?.type === 'move' && hint.from.zone === 'waste';

                return (
                  <div
                    key={card.id}
                    style={{
                      width: `${colWidth}px`,
                      left: `${fanOffset}px`,
                      zIndex: idx + 1,
                    }}
                    className="absolute top-0"
                  >
                    <PlayingCardTile
                      card={card}
                      heightPx={topCardHeight}
                      absolute={false}
                      selected={isSel}
                      hinted={isHinted}
                      onClick={isTop ? handleWasteTap : undefined}
                      onDoubleClick={isTop ? () => trySmartSend({ zone: 'waste' }) : undefined}
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Colunas 4–7: 4 Fundações (Ás → Rei) */}
          {gameState.foundations.map((pile, fIdx) => {
            const top = pile[pile.length - 1];
            const canAcceptSelected =
              Boolean(selectedCard) &&
              selected?.zone !== 'foundation' &&
              (selected?.zone !== 'tableau' ||
                selected.cardIndex === gameState.columns[selected.col].length - 1) &&
              canDropOnKlondikeFoundation(selectedCard!, pile);
            const isHintDest =
              hint?.type === 'move' && hint.to.zone === 'foundation' && hint.to.index === fIdx;
            const isSel = selected?.zone === 'foundation' && selected.index === fIdx;

            return (
              <div
                key={fIdx}
                style={{ height: `${topCardHeight}px` }}
                className="relative min-w-0"
              >
                {top ? (
                  <PlayingCardTile
                    card={top}
                    heightPx={topCardHeight}
                    absolute={false}
                    selected={isSel}
                    hinted={isHintDest || canAcceptSelected}
                    onClick={() => handleFoundationTap(fIdx)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFoundationTap(fIdx)}
                    aria-label={`Fundação ${fIdx + 1}`}
                    style={{ height: `${topCardHeight}px` }}
                    className={`flex w-full flex-col items-center justify-center rounded-lg border border-dashed transition-colors sm:rounded-xl ${
                      canAcceptSelected || isHintDest
                        ? 'border-amber-300 bg-amber-400/30 text-amber-100 ring-2 ring-amber-300'
                        : 'border-amber-200/50 bg-emerald-950/35 text-amber-100/75'
                    }`}
                  >
                    <span className="text-sm font-black sm:text-base">
                      {FOUNDATION_SUIT_ICONS[fIdx]}
                    </span>
                    <span className="text-xs leading-none font-black opacity-85">A→K</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Faixa compacta de placar + Toast / Auto-Completar */}
        <div className="mt-1.5 flex min-h-[32px] min-w-0 items-center justify-between gap-2 overflow-x-hidden">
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
              2× sobe à fundação
            </span>
          )}
        </div>
      </div>

      {/* Mesa principal: 7 Colunas */}
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 overflow-x-hidden px-1.5 pt-2 pb-2 sm:px-4">
        <div
          ref={tableauRef}
          style={{
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: `${gapPx}px`,
          }}
          className="grid h-full w-full min-w-0"
        >
          {gameState.columns.map((col, colIdx) => {
            const canAcceptSelected =
              Boolean(selectedCard) &&
              !(selected?.zone === 'tableau' && selected.col === colIdx) &&
              canDropOnKlondikeTableau(selectedCard!, col);
            const isHintDest =
              hint?.type === 'move' && hint.to.zone === 'tableau' && hint.to.col === colIdx;

            const { faceDownStep, faceUpStep } = computeColumnSteps(
              col,
              tableauSize.height,
              cardHeight,
            );

            let currentTop = 0;

            return (
              <div
                key={colIdx}
                onClick={() => {
                  if (col.length === 0) handleTableauTap(colIdx);
                }}
                className={`relative h-full min-w-0 rounded-lg transition-colors sm:rounded-xl ${
                  canAcceptSelected
                    ? 'bg-emerald-300/25 ring-2 ring-emerald-300/80'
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
                    className="flex w-full items-center justify-center rounded-lg border border-dashed border-amber-200/45 text-sm font-black text-amber-100/70 sm:rounded-xl"
                  >
                    K
                  </button>
                )}

                {col.map((card, cardIdx) => {
                  const topPx = currentTop;
                  currentTop += card.faceUp ? faceUpStep : faceDownStep;

                  const isPartOfSelection =
                    selected?.zone === 'tableau' &&
                    selected.col === colIdx &&
                    cardIdx >= selected.cardIndex;
                  const isHintSource =
                    hint?.type === 'move' &&
                    hint.from.zone === 'tableau' &&
                    hint.from.col === colIdx &&
                    cardIdx >= hint.from.cardIndex;

                  return (
                    <PlayingCardTile
                      key={card.id}
                      card={card}
                      heightPx={cardHeight}
                      topPx={topPx}
                      zIndex={cardIdx + 1}
                      selected={isPartOfSelection}
                      hinted={isHintSource}
                      onClick={() => handleTableauTap(colIdx, cardIdx)}
                      onDoubleClick={() => {
                        if (card.faceUp && cardIdx === col.length - 1) {
                          trySmartSend({ zone: 'tableau', col: colIdx, cardIndex: cardIdx });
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

      {/* Barra inferior tátil */}
      <footer className="pb-safe mx-auto flex w-full max-w-3xl shrink-0 items-center gap-1.5 overflow-x-hidden px-1.5 pt-1 sm:gap-2 sm:px-4">
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.history.length === 0 || Boolean(result) || autoCompleting}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl border border-b-2 px-2 py-2 text-[13px] font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40 sm:gap-1.5 sm:text-sm"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span className="truncate">Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={Boolean(result) || autoCompleting}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-2xl border border-b-2 px-3 py-2 text-[13px] font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40 sm:gap-1.5 sm:px-4 sm:text-sm"
        >
          <Lightbulb className="h-4 w-4 shrink-0 text-amber-500" />
          <span>Dica</span>
        </button>

        <button
          type="button"
          onClick={handleQuickFoundationButton}
          disabled={Boolean(result) || autoCompleting || (!canAutoComplete && !anyReadyForFoundation)}
          className={`flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl px-2 py-2 text-[13px] font-black text-white shadow-md active:scale-[0.98] disabled:opacity-40 sm:gap-1.5 sm:text-sm ${
            canAutoComplete
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600'
              : 'bg-gradient-to-r from-amber-500 to-orange-600'
          }`}
        >
          {canAutoComplete ? (
            <>
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="truncate sm:hidden">Completar</span>
              <span className="hidden truncate sm:inline">Auto-Completar</span>
            </>
          ) : (
            <>
              <ArrowUpToLine className="h-4 w-4 shrink-0" />
              <span className="truncate">Fundação</span>
            </>
          )}
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Paciência Klondike"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Klondike Concluída!' : 'Partida Encerrada'}
        subtitle={
          result?.won
            ? `Todas as 52 cartas foram empilhadas de Ás ao Rei no nível ${gameState.level}.`
            : 'Você pode tentar novamente quando quiser!'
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
