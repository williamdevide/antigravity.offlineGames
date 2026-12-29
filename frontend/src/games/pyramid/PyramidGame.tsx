import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Lightbulb, RefreshCw, RotateCcw } from 'lucide-react';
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
  canPairPyramidTargets,
  canRemovePyramidKing,
  createPyramidGame,
  drawPyramidStock,
  getPyramidCardAt,
  getPyramidHint,
  getRemainingPyramidCards,
  hasAnyPyramidMove,
  isPyramidCardExposed,
  isPyramidWon,
  isSamePyramidTarget,
  removePyramidKing,
  removePyramidPair,
  undoPyramidMove,
  type PyramidHint,
  type PyramidState,
  type PyramidTarget,
} from './engine';

interface PyramidGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface PyramidCardTileProps {
  card: PlayingCardData;
  widthPx: number;
  heightPx: number;
  exposed: boolean;
  selected?: boolean;
  hinted?: boolean;
  isPairCandidate?: boolean;
  onClick?: () => void;
}

function PyramidCardTile({
  card,
  widthPx,
  heightPx,
  exposed,
  selected = false,
  hinted = false,
  isPairCandidate = false,
  onClick,
}: PyramidCardTileProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const red = isRedSuit(card.suit);
  const rankLabel = getRankLabel(card.rank);
  const suitSymbol = getSuitSymbol(card.suit);

  return (
    <button
      type="button"
      disabled={!exposed}
      onClick={onClick}
      aria-label={`${rankLabel}${suitSymbol}${exposed ? '' : ' (coberta)'}`}
      style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
      className={`relative overflow-hidden rounded-lg border bg-white text-left transition-all select-none sm:rounded-xl ${
        selected
          ? '-translate-y-1.5 scale-[1.04] border-amber-400 shadow-[0_8px_18px_rgba(251,191,36,0.55)] ring-2 ring-amber-400'
          : hinted
            ? 'border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.75)] ring-2 ring-sky-400'
            : isPairCandidate
              ? 'border-emerald-400 shadow-[0_4px_12px_rgba(52,211,153,0.45)] ring-2 ring-emerald-400/90'
              : exposed
                ? 'border-slate-300 shadow-[0_4px_10px_rgba(15,23,42,0.34)] active:scale-95'
                : 'cursor-default border-slate-400/70 brightness-[0.80] shadow-[0_2px_5px_rgba(15,23,42,0.28)]'
      }`}
    >
      <div
        className={`flex h-full w-full flex-col justify-between p-1 leading-none ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-black">
          <span>{rankLabel}</span>
          <span>{suitSymbol}</span>
        </div>
        <div className="self-center text-base font-black opacity-80 sm:text-lg">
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

      {exposed && card.rank === 13 && (
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 rounded bg-amber-400/95 px-1 text-xs leading-none font-black text-slate-950 shadow-xs">
          13
        </span>
      )}
    </button>
  );
}

function isTargetHinted(hint: PyramidHint | null, target: PyramidTarget): boolean {
  if (!hint) return false;
  if (hint.type === 'king') return isSamePyramidTarget(hint.target, target);
  if (hint.type === 'pair') {
    return isSamePyramidTarget(hint.a, target) || isSamePyramidTarget(hint.b, target);
  }
  return false;
}

export function PyramidGame({ difficulty, onBack }: PyramidGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.pyramid?.[difficulty]?.level ?? 1;
  const sessionKey = buildSessionKey('pyramid', difficulty);

  const [gameState, setGameState] = useState<PyramidState>(() => {
    const saved = loadGameSession<PyramidState>(sessionKey);
    if (saved && saved.pyramid?.length === 7 && !isPyramidWon(saved)) {
      return saved;
    }
    return createPyramidGame(difficulty, initialLevel);
  });

  const [selected, setSelected] = useState<PyramidTarget | null>(null);
  const [hint, setHint] = useState<PyramidHint | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; lostStars?: number } | null>(
    null,
  );
  const [boardSize, setBoardSize] = useState({ width: 368, height: 390 });

  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setBoardSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (result || isPyramidWon(gameState)) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<PyramidState>(sessionKey, {
      ...gameState,
      history: gameState.history.slice(-45),
    });
  }, [gameState, result, sessionKey]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2200);
  }, []);

  const checkOutcome = useCallback(
    (nextState: PyramidState) => {
      if (isPyramidWon(nextState)) {
        const stars =
          nextState.moves <= nextState.targetMoves
            ? 3
            : nextState.moves <= nextState.targetMoves + 16
              ? 2
              : 1;
        completeLevel('pyramid', difficulty, stars, nextState.score);
        playFeel('victory');
        setResult({ won: true, stars });
        return;
      }

      if (!hasAnyPyramidMove(nextState)) {
        clearGameSession(sessionKey);
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({ won: false, stars: 0, lostStars: lost });
      }
    },
    [completeLevel, difficulty, recordDefeat, sessionKey],
  );

  const resetGame = useCallback(
    (targetLevel: number) => {
      clearGameSession(sessionKey);
      setGameState(createPyramidGame(difficulty, targetLevel));
      setSelected(null);
      setHint(null);
      setToast(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({ won: false, stars: 0, lostStars: lost });
  }, [recordDefeat, sessionKey]);

  const handleTargetTap = (target: PyramidTarget) => {
    if (result || pauseOverlay !== 'none') return;

    // Rei (13) sai imediatamente com 1 toque!
    if (canRemovePyramidKing(gameState, target)) {
      const outcome = removePyramidKing(gameState, target);
      if (outcome.removed) {
        setSelected(null);
        setHint(null);
        setGameState(outcome.state);
        playFeel('combo');
        if (outcome.clearedRow) showToast('Linha limpa! Bônus +pontos!');
        checkOutcome(outcome.state);
        return;
      }
    }

    if (selected) {
      if (isSamePyramidTarget(selected, target)) {
        setSelected(null);
        playFeel('tap');
        return;
      }

      if (canPairPyramidTargets(gameState, selected, target)) {
        const outcome = removePyramidPair(gameState, selected, target);
        if (outcome.removed) {
          setSelected(null);
          setHint(null);
          setGameState(outcome.state);
          playFeel('combo');
          if (outcome.clearedRow) showToast('Linha da pirâmide limpa!');
          checkOutcome(outcome.state);
          return;
        }
      }

      // Soma != 13 → troca seleção para a nova carta com feedback suave
      const cardA = getPyramidCardAt(gameState, selected);
      const cardB = getPyramidCardAt(gameState, target);
      if (cardA && cardB) {
        playFeel('error');
        showToast(`${cardA.rank} + ${cardB.rank} = ${cardA.rank + cardB.rank} (precisa somar 13!)`);
      }
      setSelected(target);
      setHint(null);
      return;
    }

    setSelected(target);
    setHint(null);
    playFeel('select');
  };

  const handleDrawOrRecycle = () => {
    if (result || pauseOverlay !== 'none') return;
    setSelected(null);
    setHint(null);
    const outcome = drawPyramidStock(gameState);
    if (!outcome.ok) {
      playFeel('error');
      if (outcome.reason === 'recycle_limit') {
        showToast('Sem reciclagens restantes neste nível!');
      } else {
        showToast('Monte e descarte vazios.');
      }
      checkOutcome(gameState);
      return;
    }
    setGameState(outcome.state);
    audioEngine.playCardFlip();
    if (outcome.recycled) {
      const left = outcome.state.maxRecycles - outcome.state.recyclesUsed;
      showToast(`Monte reciclado! (${left} ${left === 1 ? 'ciclo restante' : 'ciclos restantes'})`);
    }
    checkOutcome(outcome.state);
  };

  const handleUndo = () => {
    if (result) return;
    const outcome = undoPyramidMove(gameState);
    if (!outcome.undone) return;
    setSelected(null);
    setHint(null);
    setGameState(outcome.state);
    playFeel('tap');
  };

  const handleHint = () => {
    if (result) return;
    const nextHint = getPyramidHint(gameState);
    if (!nextHint) {
      playFeel('error');
      showToast('Nenhuma combinação 13 disponível. Use Desfazer!');
      return;
    }
    audioEngine.playHint();
    setHint(nextHint);
    setSelected(null);

    if (nextHint.type === 'king') {
      showToast('Dica: Toque no Rei (K = 13) destacado!');
    } else if (nextHint.type === 'pair') {
      showToast('Dica: Combine o par destacado que soma 13!');
    } else if (nextHint.type === 'draw') {
      showToast('Dica: Vire a próxima carta do monte!');
    } else {
      showToast('Dica: Recicle o descarte para novas combinações!');
    }
  };

  const remaining = getRemainingPyramidCards(gameState);
  const recyclesLeft = Math.max(0, gameState.maxRecycles - gameState.recyclesUsed);
  const selectedCard = selected ? getPyramidCardAt(gameState, selected) : null;

  // Cálculo responsivo da pirâmide de 7 linhas
  const gapX = boardSize.width >= 560 ? 8 : 4;
  const maxCardWByWidth = Math.floor((boardSize.width - gapX * 6) / 7);
  const maxCardWByHeight = Math.floor((boardSize.height - 12) / (1.38 * 4.1));
  const cardWidth = Math.max(42, Math.min(78, maxCardWByWidth, maxCardWByHeight));
  const cardHeight = Math.round(cardWidth * 1.38);
  const rowStep = Math.max(
    Math.round(cardHeight * 0.42),
    Math.min(Math.round(cardHeight * 0.54), Math.floor((boardSize.height - cardHeight - 8) / 6)),
  );
  const pyramidTotalHeight = cardHeight + 6 * rowStep;

  const stockTop = gameState.stock[gameState.stock.length - 1] ?? null;
  const wasteTop = gameState.waste[gameState.waste.length - 1] ?? null;
  const trayCardW = Math.max(54, Math.min(74, cardWidth + 8));
  const trayCardH = Math.round(trayCardW * 1.38);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/spider-bg.webp"
      overlayClassName="bg-emerald-950/28 dark:bg-slate-950/55"
    >
      <GameHud
        title="Paciência Pirâmide"
        levelLabel={`Nível ${gameState.level} • Restam ${remaining}/28 • Ciclos ${recyclesLeft}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('pyramid', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Faixa compacta de placar e guia de soma 13 */}
      <div className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-2 overflow-x-hidden px-3 pt-1.5">
        <div className="flex shrink-0 items-center gap-1.5 text-[13px] font-extrabold whitespace-nowrap text-white">
          <span className="rounded-lg bg-slate-900/75 px-2 py-0.5 backdrop-blur-xs">
            Mov: {gameState.moves}
          </span>
          <span className="rounded-lg bg-slate-900/75 px-2 py-0.5 backdrop-blur-xs">
            Pts: {gameState.score}
          </span>
        </div>

        {toast ? (
          <span className="min-w-0 truncate rounded-full bg-slate-950/90 px-3 py-0.5 text-sm font-extrabold text-amber-200 shadow-xs">
            {toast}
          </span>
        ) : selectedCard ? (
          <span className="min-w-0 truncate rounded-full bg-amber-400 px-3 py-0.5 text-[13px] font-black text-slate-950 shadow-xs">
            {getRankLabel(selectedCard.rank)} ({selectedCard.rank}) + {13 - selectedCard.rank} = 13
          </span>
        ) : (
          <span className="min-w-0 truncate text-right text-[13px] font-bold text-emerald-100/90">
            Soma 13 (K sai direto)
          </span>
        )}
      </div>

      {/* Área central: Pirâmide 7 linhas */}
      <main
        ref={boardRef}
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center px-2 py-1"
      >
        <div
          style={{ height: `${pyramidTotalHeight}px` }}
          className="relative w-full"
        >
          {gameState.pyramid.map((rowCards, rowIdx) => (
            <div
              key={rowIdx}
              style={{
                top: `${rowIdx * rowStep}px`,
                gap: `${gapX}px`,
                zIndex: rowIdx + 1,
              }}
              className="pointer-events-none absolute inset-x-0 flex justify-center"
            >
              {rowCards.map((card, colIdx) => {
                if (!card) {
                  return (
                    <div
                      key={`empty-${rowIdx}-${colIdx}`}
                      style={{ width: `${cardWidth}px`, height: `${cardHeight}px` }}
                      className="pointer-events-none"
                    />
                  );
                }

                const exposed = isPyramidCardExposed(gameState.pyramid, rowIdx, colIdx);
                const target: PyramidTarget = { zone: 'pyramid', row: rowIdx, col: colIdx };
                const isSel = selected !== null && isSamePyramidTarget(selected, target);
                const isHinted = isTargetHinted(hint, target);
                const isCandidate =
                  exposed &&
                  selected !== null &&
                  !isSel &&
                  canPairPyramidTargets(gameState, selected, target);

                return (
                  <div key={card.id} className="pointer-events-auto">
                    <PyramidCardTile
                      card={card}
                      widthPx={cardWidth}
                      heightPx={cardHeight}
                      exposed={exposed}
                      selected={isSel}
                      hinted={isHinted}
                      isPairCandidate={isCandidate}
                      onClick={() => handleTargetTap(target)}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </main>

      {/* Bandeja de Monte (Compra) + Virar/Reciclar + Descarte */}
      <section className="mx-auto flex w-full max-w-md shrink-0 items-center justify-center gap-3 px-3 pb-2">
        {/* Topo da Compra */}
        <div className="flex flex-col items-center gap-1">
          <span className="text-[13px] font-black tracking-wide text-emerald-100/95 uppercase">
            Compra ({gameState.stock.length})
          </span>
          {stockTop ? (
            <PyramidCardTile
              card={stockTop}
              widthPx={trayCardW}
              heightPx={trayCardH}
              exposed
              selected={selected?.zone === 'stock'}
              hinted={isTargetHinted(hint, { zone: 'stock' })}
              isPairCandidate={
                selected !== null &&
                selected.zone !== 'stock' &&
                canPairPyramidTargets(gameState, selected, { zone: 'stock' })
              }
              onClick={() => handleTargetTap({ zone: 'stock' })}
            />
          ) : (
            <div
              style={{ width: `${trayCardW}px`, height: `${trayCardH}px` }}
              className="flex items-center justify-center rounded-xl border border-dashed border-amber-200/45 bg-emerald-950/35 text-xs font-bold text-amber-100/75"
            >
              Vazio
            </div>
          )}
        </div>

        {/* Botão Virar / Reciclar */}
        <button
          type="button"
          onClick={handleDrawOrRecycle}
          disabled={
            Boolean(result) ||
            (gameState.stock.length === 0 && (gameState.waste.length === 0 || recyclesLeft === 0))
          }
          className={`mt-4 flex min-h-[52px] min-w-[104px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-2 text-sm font-black text-white shadow-md transition-transform active:scale-95 disabled:opacity-40 ${
            hint?.type === 'draw' || hint?.type === 'recycle'
              ? 'bg-sky-500 ring-2 ring-sky-300'
              : gameState.stock.length > 0
                ? 'bg-gradient-to-r from-amber-500 to-orange-600'
                : 'bg-gradient-to-r from-emerald-500 to-teal-600'
          }`}
        >
          {gameState.stock.length > 0 ? (
            <>
              <ArrowRight className="h-4.5 w-4.5" />
              <span>Virar</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-4.5 w-4.5" />
              <span>Reciclar ({recyclesLeft})</span>
            </>
          )}
        </button>

        {/* Topo do Descarte */}
        <div className="flex flex-col items-center gap-1">
          <span className="text-[13px] font-black tracking-wide text-emerald-100/95 uppercase">
            Descarte ({gameState.waste.length})
          </span>
          {wasteTop ? (
            <PyramidCardTile
              card={wasteTop}
              widthPx={trayCardW}
              heightPx={trayCardH}
              exposed
              selected={selected?.zone === 'waste'}
              hinted={isTargetHinted(hint, { zone: 'waste' })}
              isPairCandidate={
                selected !== null &&
                selected.zone !== 'waste' &&
                canPairPyramidTargets(gameState, selected, { zone: 'waste' })
              }
              onClick={() => handleTargetTap({ zone: 'waste' })}
            />
          ) : (
            <div
              style={{ width: `${trayCardW}px`, height: `${trayCardH}px` }}
              className="flex items-center justify-center rounded-xl border border-dashed border-emerald-200/40 bg-emerald-950/35 text-xs font-bold text-emerald-100/70"
            >
              —
            </div>
          )}
        </div>
      </section>

      {/* Rodapé de ações */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center gap-2 px-3 pt-0.5">
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.history.length === 0 || Boolean(result)}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 py-2 text-sm font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={Boolean(result)}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-b-2 py-2 text-sm font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-40"
        >
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <span>Dica</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Paciência Pirâmide"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Pirâmide Conquistada!' : 'Sem Pares Soma 13'}
        subtitle={
          result?.won
            ? `Todas as 28 cartas da pirâmide foram removidas no nível ${gameState.level}!`
            : `Restaram ${remaining} cartas na pirâmide. Tente uma nova estratégia!`
        }
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Removidas', value: `${28 - remaining}/28` },
          { label: 'Pontuação', value: gameState.score },
        ]}
        onNextLevel={() => resetGame(gameState.level + 1)}
        onRetry={() => resetGame(gameState.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
