import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Dices, RotateCcw } from 'lucide-react';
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
  applyBackgammonMove,
  createInitialBackgammonState,
  getAllLegalBackgammonMoves,
  getPipCount,
  rollBackgammonDice,
  type BackgammonMove,
  type BackgammonPlayer,
  type BackgammonState,
} from './engine';
import { chooseBackgammonAiMove } from './ai';
import { BackgammonChecker, BackgammonDie, DiceRollStage } from './BackgammonVisuals';

interface BackgammonGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface FlyingCheckerAnim {
  key: number;
  owner: BackgammonPlayer;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hideDestinationPoint: number | 'off';
  captured?: {
    owner: BackgammonPlayer;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
  };
}

// Ordem visual clássica: linha superior 12..23 (esquerda p/ direita), linha inferior 11..0 (esquerda p/ direita)
const TOP_POINTS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const BOTTOM_POINTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

const ROLL_DURATION_MS = 560;
const ROLL_SETTLE_OVERLAY_MS = 650;
const MOVE_FLIGHT_MS = 290;
const LAND_PULSE_MS = 340;

export function BackgammonGame({ difficulty, mode, onBack }: BackgammonGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.backgammon[difficulty].level;
  const sessionKey = buildSessionKey('backgammon', mode === '2p' ? '2p' : difficulty);

  const [initialBoot] = useState<BackgammonState>(() => {
    const saved = loadGameSession<BackgammonState>(sessionKey);
    if (saved && Array.isArray(saved.points) && saved.points.length === 24 && saved.phase !== 'finished') {
      return saved;
    }
    return createInitialBackgammonState();
  });

  const [gameState, setGameState] = useState<BackgammonState>(initialBoot);
  const [turnHistory, setTurnHistory] = useState<BackgammonState[]>([]);
  const [selectedSource, setSelectedSource] = useState<number | 'bar' | null>(null);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [showDiceOverlay, setShowDiceOverlay] = useState(false);
  const [previewDice, setPreviewDice] = useState<[number, number]>([3, 5]);
  const [movingAnim, setMovingAnim] = useState<FlyingCheckerAnim | null>(null);
  const [lastMove, setLastMove] = useState<{ from: number | 'bar'; to: number | 'off' } | null>(null);
  const [lastLandedPoint, setLastLandedPoint] = useState<number | 'off' | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  // Refs do tabuleiro e alvos para medir voo exato em pixels
  const boardRef = useRef<HTMLDivElement | null>(null);
  const pointRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const barRef = useRef<HTMLButtonElement | null>(null);
  const offRef = useRef<HTMLDivElement | null>(null);

  // Timers gerenciados para limpeza segura no unmount / reinício / desfazer
  const rollTimerRef = useRef<number | null>(null);
  const rollTickRef = useRef<number | null>(null);
  const rollOverlayTimerRef = useRef<number | null>(null);
  const moveTimerRef = useRef<number | null>(null);
  const landTimerRef = useRef<number | null>(null);
  const animCounterRef = useRef(0);

  const clearAllTimers = useCallback(() => {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    if (rollTickRef.current !== null) {
      window.clearInterval(rollTickRef.current);
      rollTickRef.current = null;
    }
    if (rollOverlayTimerRef.current !== null) {
      window.clearTimeout(rollOverlayTimerRef.current);
      rollOverlayTimerRef.current = null;
    }
    if (moveTimerRef.current !== null) {
      window.clearTimeout(moveTimerRef.current);
      moveTimerRef.current = null;
    }
    if (landTimerRef.current !== null) {
      window.clearTimeout(landTimerRef.current);
      landTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const legalMoves = useMemo(() => getAllLegalBackgammonMoves(gameState), [gameState]);
  const movesFromSelected = useMemo(
    () => (selectedSource !== null ? legalMoves.filter((m) => m.from === selectedSource) : []),
    [legalMoves, selectedSource],
  );
  const movableSources = useMemo(
    () => new Set(legalMoves.map((m) => m.from)),
    [legalMoves],
  );

  // Mede o centro de uma peça ou pilha relativo ao container do tabuleiro
  const measureSlotCenter = useCallback(
    (loc: number | 'bar' | 'off', stackIndex: number): { x: number; y: number } => {
      const boardEl = boardRef.current;
      if (!boardEl) return { x: 160, y: 180 };
      const br = boardEl.getBoundingClientRect();

      if (loc === 'bar') {
        const el = barRef.current;
        if (!el) return { x: br.width / 2, y: br.height * 0.25 };
        const r = el.getBoundingClientRect();
        return { x: r.left - br.left + r.width / 2, y: r.top - br.top + r.height / 2 };
      }

      if (loc === 'off') {
        const el = offRef.current;
        if (!el) return { x: br.width - 36, y: br.height / 2 };
        const r = el.getBoundingClientRect();
        return { x: r.left - br.left + r.width / 2, y: r.top - br.top + r.height / 2 };
      }

      const ptEl = pointRefs.current[loc];
      if (!ptEl) return { x: br.width / 2, y: br.height / 2 };
      const r = ptEl.getBoundingClientRect();
      const isTop = loc >= 12;
      const stepPx = br.height >= 390 ? 24 : 21;
      const visualSlot = Math.max(0, Math.min(4, stackIndex));
      const offsetFromEdge = 15 + visualSlot * stepPx;

      return {
        x: r.left - br.left + r.width / 2,
        y: isTop
          ? r.top - br.top + offsetFromEdge
          : r.bottom - br.top - offsetFromEdge,
      };
    },
    [],
  );

  useEffect(() => {
    if (result || gameState.phase === 'finished') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<BackgammonState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

  useEffect(() => {
    if (result || movingAnim || rollingAnim || gameState.phase !== 'finished' || !gameState.winner) return;
    if (mode === '1p') {
      if (gameState.winner === 'w') {
        const isGammon = gameState.off.b === 0;
        const stars = isGammon || difficulty === 'hard' || difficulty === 'extraHard' ? 3 : 2;
        completeLevel('backgammon', difficulty, stars, 600);
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle: isGammon
            ? 'Gamão perfeito! Você retirou todas as 15 pedras antes da IA!'
            : 'Todas as suas 15 pedras saíram do tabuleiro primeiro!',
        });
      } else {
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          lostStars: lost,
          subtitle: 'A IA retirou todas as pedras antes.',
        });
      }
    } else {
      audioEngine.playVictory();
      setResult({
        won: true,
        stars: 3,
        subtitle: gameState.winner === 'w' ? 'Pedras Claras (J1) venceram!' : 'Pedras Escuras (J2) venceram!',
      });
    }
  }, [completeLevel, difficulty, gameState.off.b, gameState.phase, gameState.winner, mode, movingAnim, recordDefeat, result, rollingAnim]);

  const handleRollDice = useCallback(() => {
    if (gameState.phase !== 'roll' || rollingAnim || movingAnim || pauseOverlay !== 'none' || result) return;

    if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
    if (rollTickRef.current !== null) window.clearInterval(rollTickRef.current);
    if (rollOverlayTimerRef.current !== null) window.clearTimeout(rollOverlayTimerRef.current);

    audioEngine.playDice();
    triggerHaptic([12, 24, 14]);
    setRollingAnim(true);
    setShowDiceOverlay(true);
    setPreviewDice([
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
    ]);

    rollTickRef.current = window.setInterval(() => {
      setPreviewDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 65);

    rollTimerRef.current = window.setTimeout(() => {
      if (rollTickRef.current !== null) {
        window.clearInterval(rollTickRef.current);
        rollTickRef.current = null;
      }
      rollTimerRef.current = null;
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      setPreviewDice([d1, d2]);
      setRollingAnim(false);
      setTurnHistory([]);
      setSelectedSource(null);
      setGameState((prev) => rollBackgammonDice(prev, d1, d2));

      rollOverlayTimerRef.current = window.setTimeout(() => {
        setShowDiceOverlay(false);
        rollOverlayTimerRef.current = null;
      }, ROLL_SETTLE_OVERLAY_MS);
    }, ROLL_DURATION_MS);
  }, [gameState.phase, movingAnim, pauseOverlay, result, rollingAnim]);

  const executeMove = useCallback(
    (move: BackgammonMove) => {
      if (movingAnim || rollingAnim) return;

      const mover = gameState.turn;
      const fromStackCount =
        move.from === 'bar' ? gameState.bar[mover] : Math.abs(gameState.points[move.from]);
      const { state: next, hitOpponent } = applyBackgammonMove(gameState, move);
      const toStackCount =
        move.to === 'off' ? next.off[mover] : Math.abs(next.points[move.to]);

      const fromPos = measureSlotCenter(move.from, Math.max(0, fromStackCount - 1));
      const toPos = measureSlotCenter(move.to, Math.max(0, toStackCount - 1));

      let capturedFlight: FlyingCheckerAnim['captured'];
      if (hitOpponent && move.to !== 'off') {
        const opp: BackgammonPlayer = mover === 'w' ? 'b' : 'w';
        const hitStart = measureSlotCenter(move.to, 0);
        const barTarget = measureSlotCenter('bar', 0);
        capturedFlight = {
          owner: opp,
          fromX: hitStart.x,
          fromY: hitStart.y,
          toX: barTarget.x,
          toY: barTarget.y,
        };
      }

      audioEngine.playPieceMove(hitOpponent);
      triggerHaptic(hitOpponent ? [18, 30, 20] : 12);

      animCounterRef.current += 1;
      const animKey = animCounterRef.current;

      setTurnHistory((prev) => (next.turn === gameState.turn ? [...prev, gameState] : []));
      setLastMove({ from: move.from, to: move.to });
      setGameState(next);
      setSelectedSource(null);
      setMovingAnim({
        key: animKey,
        owner: mover,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: toPos.x,
        toY: toPos.y,
        hideDestinationPoint: move.to,
        captured: capturedFlight,
      });

      if (moveTimerRef.current !== null) window.clearTimeout(moveTimerRef.current);
      if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);

      moveTimerRef.current = window.setTimeout(() => {
        moveTimerRef.current = null;
        setMovingAnim(null);
        setLastLandedPoint(move.to);
        landTimerRef.current = window.setTimeout(() => {
          landTimerRef.current = null;
          setLastLandedPoint(null);
        }, LAND_PULSE_MS);
      }, MOVE_FLIGHT_MS);
    },
    [gameState, measureSlotCenter, movingAnim, rollingAnim],
  );

  // IA automática para Pretas no 1P (aguarda rolagem e voo de peças concluírem)
  const isAiTurn = mode === '1p' && gameState.turn === 'b';
  useEffect(() => {
    if (
      !isAiTurn ||
      gameState.phase === 'finished' ||
      pauseOverlay !== 'none' ||
      result ||
      rollingAnim ||
      movingAnim ||
      showDiceOverlay
    ) {
      return;
    }
    if (gameState.phase === 'roll') {
      const t = window.setTimeout(() => handleRollDice(), 360);
      return () => window.clearTimeout(t);
    }
    if (gameState.phase === 'move') {
      const t = window.setTimeout(() => {
        const move = chooseBackgammonAiMove(gameState, difficulty);
        if (move) executeMove(move);
      }, 340);
      return () => window.clearTimeout(t);
    }
  }, [
    difficulty,
    executeMove,
    gameState,
    handleRollDice,
    isAiTurn,
    movingAnim,
    pauseOverlay,
    result,
    rollingAnim,
    showDiceOverlay,
  ]);

  const handlePointTap = (pointIdx: number) => {
    if (isAiTurn || gameState.phase !== 'move' || rollingAnim || movingAnim || pauseOverlay !== 'none' || result) {
      return;
    }

    const matchingMove = movesFromSelected.find((m) => m.to === pointIdx);
    if (matchingMove) {
      executeMove(matchingMove);
      return;
    }

    if (movableSources.has(pointIdx)) {
      audioEngine.playTap();
      setSelectedSource(selectedSource === pointIdx ? null : pointIdx);
      return;
    }
    setSelectedSource(null);
  };

  const handleBarTap = () => {
    if (isAiTurn || gameState.phase !== 'move' || rollingAnim || movingAnim || !movableSources.has('bar')) {
      return;
    }
    audioEngine.playTap();
    setSelectedSource(selectedSource === 'bar' ? null : 'bar');
  };

  const handleBearOffTap = () => {
    if (isAiTurn || gameState.phase !== 'move' || rollingAnim || movingAnim) return;
    const offMove = movesFromSelected.find((m) => m.to === 'off');
    if (offMove) executeMove(offMove);
  };

  const handleUndo = () => {
    if (turnHistory.length === 0 || isAiTurn || movingAnim || rollingAnim || result) return;
    clearAllTimers();
    audioEngine.playTap();
    setGameState(turnHistory[turnHistory.length - 1]);
    setTurnHistory((prev) => prev.slice(0, -1));
    setSelectedSource(null);
    setMovingAnim(null);
    setLastMove(null);
    setLastLandedPoint(null);
    setShowDiceOverlay(false);
  };

  const restartMatch = useCallback(() => {
    clearAllTimers();
    clearGameSession(sessionKey);
    setGameState(createInitialBackgammonState());
    setTurnHistory([]);
    setSelectedSource(null);
    setRollingAnim(false);
    setShowDiceOverlay(false);
    setMovingAnim(null);
    setLastMove(null);
    setLastLandedPoint(null);
    setPauseOverlay('none');
    setResult(null);
  }, [clearAllTimers, sessionKey]);

  const handleConfirmSurrender = () => {
    clearAllTimers();
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = mode === '1p' ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou o Gamão — contou como derrota.',
    });
  };

  // Monta os dados da faixa central marcando dados já gastos como usados
  const centerStripDice = useMemo(() => {
    if (!gameState.rolledDice) {
      return gameState.dice.map((val, idx) => ({ value: val, used: false, key: `rem-${idx}` }));
    }
    const [d1, d2] = gameState.rolledDice;
    if (d1 === d2) {
      return [0, 1, 2, 3].map((slot) => ({
        value: d1,
        used: slot >= gameState.dice.length,
        key: `dbl-${slot}`,
      }));
    }
    const pool = [...gameState.dice];
    return [d1, d2].map((val, idx) => {
      const found = pool.indexOf(val);
      if (found >= 0) {
        pool.splice(found, 1);
        return { value: val, used: false, key: `die-${idx}` };
      }
      return { value: val, used: true, key: `die-${idx}` };
    });
  }, [gameState.dice, gameState.rolledDice]);

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = gameState.points[idx];
    const owner: BackgammonPlayer | null = val > 0 ? 'w' : val < 0 ? 'b' : null;
    const rawCount = Math.abs(val);
    const isHiddenDest = movingAnim?.hideDestinationPoint === idx;
    const displayCount = isHiddenDest ? Math.max(0, rawCount - 1) : rawCount;
    const visibleCheckers = Math.min(5, displayCount);

    const isSelected = selectedSource === idx;
    const isTarget = movesFromSelected.some((m) => m.to === idx);
    const canPick = !isAiTurn && !movingAnim && !rollingAnim && movableSources.has(idx);
    const isDarkTri = idx % 2 === 0;
    const isRecentTrail = lastMove?.from === idx || lastMove?.to === idx;
    const isLandedNow = lastLandedPoint === idx;

    return (
      <button
        key={idx}
        ref={(el) => {
          pointRefs.current[idx] = el;
        }}
        type="button"
        data-backgammon-point={idx}
        onClick={() => handlePointTap(idx)}
        className={`relative flex h-full flex-1 flex-col items-center transition-colors ${
          isTop ? 'justify-start pt-1' : 'justify-end pb-1'
        } ${
          isSelected
            ? 'bg-sky-500/25'
            : isTarget
              ? 'bg-emerald-500/25'
              : isRecentTrail
                ? 'bg-amber-400/12'
                : ''
        }`}
      >
        {/* Triângulo em marchetaria com borda sutil */}
        <svg
          viewBox="0 0 20 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon
            points={isTop ? '0.6,0 19.4,0 10,74' : '0.6,80 19.4,80 10,6'}
            fill={isDarkTri ? '#8B2E12' : '#EAD9C3'}
            stroke={isDarkTri ? '#5C1B08' : '#C4A882'}
            strokeWidth="0.6"
            opacity={0.95}
          />
        </svg>

        {/* Pulso dourado ao pousar peça */}
        {isLandedNow && (
          <motion.span
            initial={{ scale: 0.7, opacity: 0.9 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 0.34, ease: 'easeOut' }}
            className={`pointer-events-none absolute z-20 h-6 w-6 rounded-full border-2 border-[#FFE600] ${
              isTop ? 'top-2' : 'bottom-2'
            }`}
          />
        )}

        {/* Pedras empilhadas (até 5 visíveis + contador na 5ª pedra) */}
        <div
          className={`relative z-10 flex flex-col items-center gap-0.5 ${
            isTop ? '' : 'flex-col-reverse'
          }`}
        >
          {owner &&
            Array.from({ length: visibleCheckers }).map((_, k) => {
              const isTopPiece = k === visibleCheckers - 1;
              return (
                <BackgammonChecker
                  key={k}
                  owner={owner}
                  countLabel={displayCount > 5 && k === 4 ? displayCount : undefined}
                  isMovable={canPick && isTopPiece}
                  isSelected={isSelected && isTopPiece}
                />
              );
            })}
        </div>

        {isTarget && (
          <motion.span
            animate={{ scale: [1, 1.25, 1] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            className={`relative z-20 h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] ring-2 ring-white ${
              isTop ? 'mt-1' : 'mb-1'
            }`}
          />
        )}
      </button>
    );
  };

  const wPips = getPipCount(gameState, 'w');
  const bPips = getPipCount(gameState, 'b');
  const canBearOffNow = movesFromSelected.some((m) => m.to === 'off');

  const visibleBarW =
    movingAnim?.captured?.owner === 'w' ? Math.max(0, gameState.bar.w - 1) : gameState.bar.w;
  const visibleBarB =
    movingAnim?.captured?.owner === 'b' ? Math.max(0, gameState.bar.b - 1) : gameState.bar.b;

  const isDoublesNow =
    rollingAnim
      ? previewDice[0] === previewDice[1]
      : Boolean(gameState.rolledDice && gameState.rolledDice[0] === gameState.rolledDice[1]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/backgammon-bg.webp"
      overlayClassName="bg-slate-950/35 dark:bg-slate-950/65"
    >
      <GameHud
        title="Gamão"
        levelLabel={mode === '2p' ? '2P Local' : `Nível ${initialLevel} • Clássico`}
        difficulty={mode === '2p' ? undefined : difficulty}
        difficultyLabelOverride={mode === '2p' ? undefined : getDifficultyLabelForGame('backgammon', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={restartMatch}
      />

      {/* Placar Pip-count e Saídas */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-1.5">
        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs font-black transition-all ${
            gameState.turn === 'w'
              ? 'border-[#FF6B00] bg-white text-[#2C2420] shadow-md'
              : 'border-slate-300 bg-white/85 text-slate-600'
          }`}
        >
          <BackgammonChecker owner="w" size="sm" />
          <span>Claras: {gameState.off.w}/15</span>
          <span className="opacity-70">({wPips}p)</span>
        </div>

        <div
          ref={offRef}
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs font-black transition-all ${
            gameState.turn === 'b'
              ? 'border-[#FF6B00] bg-slate-900 text-white shadow-md'
              : 'border-slate-700 bg-slate-900/80 text-slate-300'
          }`}
        >
          <BackgammonChecker owner="b" size="sm" />
          <span>Escuras: {gameState.off.b}/15</span>
          <span className="opacity-70">({bPips}p)</span>
        </div>
      </div>

      {/* Tabuleiro artesanal de Gamão */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-center gap-2 px-2.5 py-1.5">
        <div
          ref={boardRef}
          data-backgammon-board="true"
          style={{
            backgroundImage: 'linear-gradient(135deg, rgba(69,26,3,0.92), rgba(44,16,3,0.96)), url(/textures/wood-frame.webp)',
            backgroundSize: 'cover',
            backgroundBlendMode: 'multiply',
          }}
          className="arcade-card-shadow relative flex h-[360px] w-full flex-col overflow-hidden rounded-3xl border-[5px] border-[#381302] p-1.5 shadow-[0_14px_28px_rgba(15,23,42,0.45),inset_0_1px_2px_rgba(255,214,153,0.25)] sm:h-[400px]"
        >
          {/* Metade superior (12..17 | Barra | 18..23) */}
          <div className="flex min-h-0 flex-1 overflow-hidden rounded-t-2xl bg-[#F6EBDC] shadow-inner">
            <div className="flex flex-1">{TOP_POINTS.slice(0, 6).map((idx) => renderPoint(idx, true))}</div>
            <button
              ref={barRef}
              type="button"
              onClick={handleBarTap}
              aria-label="Barra central"
              className={`relative flex w-8 shrink-0 flex-col items-center justify-center gap-1 border-x-2 border-[#3E1604] bg-gradient-to-b from-[#6C2E0B] via-[#532106] to-[#6C2E0B] text-[10px] font-black shadow-inner ${
                selectedSource === 'bar' ? 'ring-2 ring-inset ring-sky-400' : ''
              }`}
            >
              {/* Dobradiça superior em latão */}
              <span className="pointer-events-none absolute top-1.5 h-2 w-4 rounded-xs bg-gradient-to-r from-amber-700 via-amber-300 to-amber-700 opacity-75" />
              {visibleBarW > 0 && (
                <BackgammonChecker
                  owner="w"
                  countLabel={visibleBarW > 1 ? visibleBarW : undefined}
                  isMovable={!isAiTurn && movableSources.has('bar') && gameState.turn === 'w'}
                  isSelected={selectedSource === 'bar' && gameState.turn === 'w'}
                />
              )}
              {visibleBarB > 0 && (
                <BackgammonChecker
                  owner="b"
                  countLabel={visibleBarB > 1 ? visibleBarB : undefined}
                  isMovable={!isAiTurn && movableSources.has('bar') && gameState.turn === 'b'}
                  isSelected={selectedSource === 'bar' && gameState.turn === 'b'}
                />
              )}
            </button>
            <div className="flex flex-1">{TOP_POINTS.slice(6).map((idx) => renderPoint(idx, true))}</div>
          </div>

          {/* Faixa central com dados 3D + Bear-off */}
          <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-y border-[#3E1604] bg-gradient-to-r from-[#3B1504] via-[#4E1D07] to-[#3B1504] px-3 text-xs font-black text-amber-100">
            <span className="truncate">{gameState.statusText}</span>
            <div className="flex shrink-0 items-center gap-1.5" data-backgammon-active-dice="true">
              {centerStripDice.map((d) => (
                <BackgammonDie
                  key={d.key}
                  value={d.value}
                  tone={gameState.turn}
                  used={d.used}
                  size="sm"
                />
              ))}
              {canBearOffNow && (
                <button
                  type="button"
                  data-backgammon-bearoff-btn="true"
                  onClick={handleBearOffTap}
                  className="rounded-lg bg-emerald-400 px-2.5 py-1 text-xs font-black text-slate-950 shadow-sm active:scale-95"
                >
                  Retirar
                </button>
              )}
            </div>
          </div>

          {/* Metade inferior (11..6 | Barra | 5..0) */}
          <div className="flex min-h-0 flex-1 overflow-hidden rounded-b-2xl bg-[#F6EBDC] shadow-inner">
            <div className="flex flex-1">{BOTTOM_POINTS.slice(0, 6).map((idx) => renderPoint(idx, false))}</div>
            <div className="relative w-8 shrink-0 border-x-2 border-[#3E1604] bg-gradient-to-b from-[#6C2E0B] via-[#532106] to-[#6C2E0B]">
              <span className="pointer-events-none absolute bottom-1.5 left-1/2 h-2 w-4 -translate-x-1/2 rounded-xs bg-gradient-to-r from-amber-700 via-amber-300 to-amber-700 opacity-75" />
            </div>
            <div className="flex flex-1">{BOTTOM_POINTS.slice(6).map((idx) => renderPoint(idx, false))}</div>
          </div>

          {/* Palco animado de rolagem dos dados sobre o tabuleiro */}
          <DiceRollStage
            visible={showDiceOverlay}
            rolling={rollingAnim}
            displayDice={rollingAnim ? previewDice : gameState.rolledDice ?? previewDice}
            turn={gameState.turn}
            isDoubles={isDoublesNow}
          />

          {/* Camada de voo das peças (peça movida + eventual peça capturada indo à barra) */}
          {movingAnim && (
            <>
              <motion.div
                key={`fly-${movingAnim.key}`}
                data-backgammon-flying-piece="true"
                initial={{
                  x: movingAnim.fromX - 14,
                  y: movingAnim.fromY - 14,
                  scale: 1,
                }}
                animate={{
                  x: movingAnim.toX - 14,
                  y: movingAnim.toY - 14,
                  scale: [1, 1.24, 1.04, 1],
                }}
                transition={{
                  duration: MOVE_FLIGHT_MS / 1000,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="pointer-events-none absolute top-0 left-0 z-40"
              >
                <BackgammonChecker owner={movingAnim.owner} size="lg" isFloating />
              </motion.div>

              {movingAnim.captured && (
                <motion.div
                  key={`cap-${movingAnim.key}`}
                  data-backgammon-captured-piece="true"
                  initial={{
                    x: movingAnim.captured.fromX - 12,
                    y: movingAnim.captured.fromY - 12,
                    scale: 1,
                  }}
                  animate={{
                    x: movingAnim.captured.toX - 12,
                    y: movingAnim.captured.toY - 12,
                    scale: [1, 1.18, 0.96, 1],
                  }}
                  transition={{
                    duration: MOVE_FLIGHT_MS / 1000,
                    delay: 0.08,
                    ease: 'easeOut',
                  }}
                  className="pointer-events-none absolute top-0 left-0 z-35"
                >
                  <BackgammonChecker owner={movingAnim.captured.owner} size="md" isFloating />
                </motion.div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Controles inferiores */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 gap-2.5 px-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={turnHistory.length === 0 || isAiTurn || Boolean(movingAnim) || rollingAnim}
          className="milkfed-elevated flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer Turno</span>
        </button>

        <button
          type="button"
          data-backgammon-roll-btn="true"
          disabled={isAiTurn || gameState.phase !== 'roll' || rollingAnim || Boolean(movingAnim)}
          onClick={handleRollDice}
          className="flex min-h-[50px] flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-4 py-2 text-base font-black text-white shadow-lg active:scale-95 disabled:opacity-45"
        >
          <Dices className={`h-5 w-5 ${rollingAnim ? 'animate-spin' : ''}`} />
          <span>{rollingAnim ? 'Rolando...' : gameState.phase === 'roll' ? 'Rolar Dados' : 'Mova suas pedras'}</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Gamão"
        onResume={() => setPauseOverlay('none')}
        onRestart={restartMatch}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Vitória no Gamão!' : 'Derrota!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Retiradas', value: `${gameState.off.w} × ${gameState.off.b}` },
        ]}
        onNextLevel={mode === '1p' && result?.won ? restartMatch : undefined}
        onRetry={restartMatch}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
