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
  getCompoundBackgammonMovesFrom,
  getPipCount,
  rollBackgammonDice,
  type BackgammonCompoundMove,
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
  arcMidX: number;
  arcMidY: number;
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
const MOVE_FLIGHT_MS = 380;
const LAND_PULSE_MS = 420;

function formatStepLabel(steps: BackgammonMove[]): string {
  if (steps.length === 1) return String(steps[0].die);
  const first = steps[0].die;
  if (steps.every((s) => s.die === first)) {
    return `${first}×${steps.length}`;
  }
  return steps.map((s) => s.die).join('+');
}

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
  const [isChainedFlight, setIsChainedFlight] = useState(false);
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
  const whiteOffRef = useRef<HTMLDivElement | null>(null);
  const blackOffRef = useRef<HTMLDivElement | null>(null);

  // Fila de passos para lances combinados (ex: soma de 2, 3 ou 4 dados)
  const pendingStepsRef = useRef<BackgammonMove[]>([]);
  const gameStateRef = useRef<BackgammonState>(gameState);
  gameStateRef.current = gameState;

  // Timers gerenciados para limpeza segura no unmount / reinício / desfazer
  const rollTimerRef = useRef<number | null>(null);
  const rollTickRef = useRef<number | null>(null);
  const rollOverlayTimerRef = useRef<number | null>(null);
  const moveTimerRef = useRef<number | null>(null);
  const landTimerRef = useRef<number | null>(null);
  const animCounterRef = useRef(0);

  const clearAllTimers = useCallback(() => {
    pendingStepsRef.current = [];
    setIsChainedFlight(false);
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
  const compoundMovesFromSelected = useMemo(
    () =>
      selectedSource !== null
        ? getCompoundBackgammonMovesFrom(gameState, selectedSource)
        : [],
    [gameState, selectedSource],
  );
  const compoundByTarget = useMemo(() => {
    const map = new Map<number, BackgammonCompoundMove>();
    for (const cm of compoundMovesFromSelected) {
      if (typeof cm.to === 'number') {
        map.set(cm.to, cm);
      }
    }
    return map;
  }, [compoundMovesFromSelected]);
  const offCompoundMove = useMemo(
    () => compoundMovesFromSelected.find((cm) => cm.to === 'off') ?? null,
    [compoundMovesFromSelected],
  );
  const movableSources = useMemo(
    () => new Set(legalMoves.map((m) => m.from)),
    [legalMoves],
  );

  // Mede o centro de uma peça ou pilha relativo ao container do tabuleiro
  const measureSlotCenter = useCallback(
    (loc: number | 'bar' | 'off', stackIndex: number, owner: BackgammonPlayer): { x: number; y: number } => {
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
        const trayEl = owner === 'w' ? whiteOffRef.current : blackOffRef.current;
        if (trayEl) {
          const r = trayEl.getBoundingClientRect();
          return { x: r.left - br.left + r.width / 2, y: r.top - br.top + r.height / 2 };
        }
        return { x: owner === 'w' ? 56 : br.width - 56, y: -16 };
      }

      const ptEl = pointRefs.current[loc];
      if (!ptEl) return { x: br.width / 2, y: br.height / 2 };
      const r = ptEl.getBoundingClientRect();
      const isTop = loc >= 12;
      const stepPx = br.height >= 400 ? 27 : 24;
      const visualSlot = Math.max(0, Math.min(4, stackIndex));
      const offsetFromEdge = 17 + visualSlot * stepPx;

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
    if (result || movingAnim || isChainedFlight || rollingAnim || gameState.phase !== 'finished' || !gameState.winner) {
      return;
    }
    if (mode === '1p') {
      if (gameState.winner === 'w') {
        const isGammon = gameState.off.b === 0;
        const baseStars = difficulty === 'hard' || difficulty === 'extraHard' ? 3 : 2;
        const stars = isGammon ? 6 : baseStars;
        completeLevel('backgammon', difficulty, stars, isGammon ? 1200 : 600);
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle: isGammon
            ? 'Gamão perfeito! Adversário não retirou nenhuma peça — 6 estrelas em dobro!'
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
      const isGammon =
        (gameState.winner === 'w' && gameState.off.b === 0) ||
        (gameState.winner === 'b' && gameState.off.w === 0);
      audioEngine.playVictory();
      setResult({
        won: true,
        stars: isGammon ? 6 : 3,
        subtitle: gameState.winner === 'w' ? 'Pedras Claras (J1) venceram!' : 'Pedras Escuras (J2) venceram!',
      });
    }
  }, [
    completeLevel,
    difficulty,
    gameState.off.b,
    gameState.off.w,
    gameState.phase,
    gameState.winner,
    isChainedFlight,
    mode,
    movingAnim,
    recordDefeat,
    result,
    rollingAnim,
  ]);

  const handleRollDice = useCallback(() => {
    if (
      gameState.phase !== 'roll' ||
      rollingAnim ||
      movingAnim ||
      isChainedFlight ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }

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
  }, [gameState.phase, isChainedFlight, movingAnim, pauseOverlay, result, rollingAnim]);

  // Executa um passo com animação de voo parabólico e dispara próximo passo da fila se houver
  const runSingleAnimatedStep = useCallback(
    (step: BackgammonMove, baseState: BackgammonState) => {
      const mover = baseState.turn;
      const opp: BackgammonPlayer = mover === 'w' ? 'b' : 'w';
      const fromStackCount =
        step.from === 'bar' ? baseState.bar[mover] : Math.abs(baseState.points[step.from]);
      const { state: next, hitOpponent } = applyBackgammonMove(baseState, step);
      const toStackCount =
        step.to === 'off' ? next.off[mover] : Math.abs(next.points[step.to]);

      const fromPos = measureSlotCenter(step.from, Math.max(0, fromStackCount - 1), mover);
      const toPos = measureSlotCenter(step.to, Math.max(0, toStackCount - 1), mover);
      const midX = (fromPos.x + toPos.x) / 2;
      const dist = Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y);
      const midY = Math.min(fromPos.y, toPos.y) - Math.min(48, Math.max(22, dist * 0.24));

      let capturedFlight: FlyingCheckerAnim['captured'];
      if (hitOpponent && step.to !== 'off') {
        const hitStart = measureSlotCenter(step.to, 0, opp);
        const barTarget = measureSlotCenter('bar', 0, opp);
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

      gameStateRef.current = next;
      setLastMove({ from: step.from, to: step.to });
      setGameState(next);
      setMovingAnim({
        key: animKey,
        owner: mover,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: toPos.x,
        toY: toPos.y,
        arcMidX: midX,
        arcMidY: midY,
        hideDestinationPoint: step.to,
        captured: capturedFlight,
      });

      if (moveTimerRef.current !== null) window.clearTimeout(moveTimerRef.current);
      if (landTimerRef.current !== null) window.clearTimeout(landTimerRef.current);

      moveTimerRef.current = window.setTimeout(() => {
        moveTimerRef.current = null;
        setMovingAnim(null);
        setLastLandedPoint(step.to);
        landTimerRef.current = window.setTimeout(() => {
          landTimerRef.current = null;
          setLastLandedPoint(null);
        }, LAND_PULSE_MS);

        const nextInQueue = pendingStepsRef.current.shift();
        if (nextInQueue) {
          runSingleAnimatedStep(nextInQueue, gameStateRef.current);
        } else {
          setIsChainedFlight(false);
        }
      }, MOVE_FLIGHT_MS);
    },
    [measureSlotCenter],
  );

  const executeStepsSequence = useCallback(
    (steps: BackgammonMove[]) => {
      if (steps.length === 0 || movingAnim || isChainedFlight || rollingAnim) return;

      const snapshotBefore = gameStateRef.current;
      // Determina o turno final após aplicar todos os passos para manter Desfazer coerente no turno do jogador
      let sim = snapshotBefore;
      for (const s of steps) {
        sim = applyBackgammonMove(sim, s).state;
      }
      setTurnHistory((prev) => (sim.turn === snapshotBefore.turn ? [...prev, snapshotBefore] : []));
      setSelectedSource(null);

      const [first, ...rest] = steps;
      pendingStepsRef.current = rest;
      setIsChainedFlight(rest.length > 0);
      runSingleAnimatedStep(first, snapshotBefore);
    },
    [isChainedFlight, movingAnim, rollingAnim, runSingleAnimatedStep],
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
      isChainedFlight ||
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
        if (move) executeStepsSequence([move]);
      }, 340);
      return () => window.clearTimeout(t);
    }
  }, [
    difficulty,
    executeStepsSequence,
    gameState,
    handleRollDice,
    isAiTurn,
    isChainedFlight,
    movingAnim,
    pauseOverlay,
    result,
    rollingAnim,
    showDiceOverlay,
  ]);

  const handlePointTap = (pointIdx: number) => {
    if (
      isAiTurn ||
      gameState.phase !== 'move' ||
      rollingAnim ||
      movingAnim ||
      isChainedFlight ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }

    // 1. Se o ponto tocado é destino direto ou combinado da peça selecionada, executa o voo
    const matchedCompound = compoundByTarget.get(pointIdx);
    if (matchedCompound) {
      executeStepsSequence(matchedCompound.steps);
      return;
    }

    // 2. Se tocou novamente na própria peça selecionada e ela pode sair (bear-off), retira direto
    if (selectedSource === pointIdx) {
      if (offCompoundMove) {
        executeStepsSequence(offCompoundMove.steps);
        return;
      }
      setSelectedSource(null);
      return;
    }

    // 3. Se tocou numa peça movível
    if (movableSources.has(pointIdx)) {
      const movesFromPoint = getCompoundBackgammonMovesFrom(gameState, pointIdx);
      const onlyOff = movesFromPoint.find((m) => m.to === 'off');
      const boardTargets = movesFromPoint.filter((m) => typeof m.to === 'number');

      // Retira direto no 1º toque quando sair do tabuleiro é o único destino da peça
      if (onlyOff && boardTargets.length === 0) {
        executeStepsSequence(onlyOff.steps);
        return;
      }

      audioEngine.playTap();
      setSelectedSource(pointIdx);
      return;
    }

    setSelectedSource(null);
  };

  const handleBarTap = () => {
    if (
      isAiTurn ||
      gameState.phase !== 'move' ||
      rollingAnim ||
      movingAnim ||
      isChainedFlight ||
      !movableSources.has('bar')
    ) {
      return;
    }
    audioEngine.playTap();
    setSelectedSource(selectedSource === 'bar' ? null : 'bar');
  };

  const handleBearOffTrayTap = () => {
    if (isAiTurn || gameState.phase !== 'move' || rollingAnim || movingAnim || isChainedFlight) return;
    if (offCompoundMove) {
      executeStepsSequence(offCompoundMove.steps);
    }
  };

  const handleUndo = () => {
    if (turnHistory.length === 0 || isAiTurn || movingAnim || isChainedFlight || rollingAnim || result) {
      return;
    }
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
    const targetCompound = compoundByTarget.get(idx);
    const isTarget = Boolean(targetCompound);
    const canPick =
      !isAiTurn && !movingAnim && !isChainedFlight && !rollingAnim && movableSources.has(idx);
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
        className={`relative flex h-full flex-1 flex-col items-center transition-colors active:bg-amber-400/25 ${
          isTop ? 'justify-start pt-1.5' : 'justify-end pb-1.5'
        } ${
          isSelected
            ? 'bg-sky-500/28 ring-2 ring-inset ring-sky-400/80'
            : isTarget
              ? 'bg-emerald-500/28 ring-2 ring-inset ring-emerald-400/75'
              : canPick
                ? 'bg-amber-400/12'
                : isRecentTrail
                  ? 'bg-amber-400/10'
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
            points={isTop ? '0.6,0 19.4,0 10,76' : '0.6,80 19.4,80 10,4'}
            fill={isDarkTri ? '#8B2E12' : '#EAD9C3'}
            stroke={isDarkTri ? '#5C1B08' : '#C4A882'}
            strokeWidth="0.6"
            opacity={0.95}
          />
        </svg>

        {/* Barra de toque superior/inferior nos pontos selecionáveis */}
        {canPick && !isSelected && (
          <span
            className={`pointer-events-none absolute inset-x-1 z-20 h-1 rounded-full bg-[#FFE600] shadow-[0_0_6px_rgba(255,230,0,0.9)] ${
              isTop ? 'top-0.5' : 'bottom-0.5'
            }`}
          />
        )}

        {/* Anel pulsante dourado ao pousar peça */}
        {isLandedNow && (
          <motion.span
            initial={{ scale: 0.7, opacity: 0.95 }}
            animate={{ scale: 1.75, opacity: 0 }}
            transition={{ duration: 0.42, ease: 'easeOut' }}
            className={`pointer-events-none absolute z-20 h-7 w-7 rounded-full border-2 border-[#FFE600] shadow-[0_0_12px_rgba(255,230,0,0.9)] ${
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

        {/* Selo explícito para retirar quando a peça selecionada tem saída E jogada no tabuleiro */}
        {isSelected && offCompoundMove && (
          <span
            data-backgammon-direct-off-hint="true"
            className={`relative z-30 rounded-full bg-emerald-400 px-1.5 py-0.5 text-xs font-black text-slate-950 uppercase shadow-md ${
              isTop ? 'mt-1' : 'mb-1'
            }`}
          >
            Retirar
          </span>
        )}

        {/* Indicador de destino com valor do dado único ou soma combinada */}
        {isTarget && targetCompound && (
          <motion.span
            data-backgammon-target-badge={idx}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: [1, 1.12, 1], opacity: 1 }}
            transition={{
              scale: { duration: 1.05, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.14 },
            }}
            className={`relative z-20 flex min-w-[22px] items-center justify-center rounded-full border border-white bg-emerald-400 px-1.5 py-0.5 font-mono text-xs font-black leading-none text-slate-950 tabular-nums shadow-[0_2px_8px_rgba(16,185,129,0.75)] ${
              isTop ? 'mt-1' : 'mb-1'
            }`}
          >
            {formatStepLabel(targetCompound.steps)}
          </motion.span>
        )}
      </button>
    );
  };

  const wPips = getPipCount(gameState, 'w');
  const bPips = getPipCount(gameState, 'b');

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

      {/* Placar Pip-count e Bandejas de Saída clicáveis para Bear-Off direto */}
      <div className="mx-auto flex w-full max-w-md min-w-0 shrink-0 items-center justify-between gap-2 overflow-x-hidden px-3 pt-1">
        <div
          ref={whiteOffRef}
          onClick={gameState.turn === 'w' ? handleBearOffTrayTap : undefined}
          className={`flex min-w-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-[13px] font-black transition-all sm:text-sm ${
            gameState.turn === 'w' && offCompoundMove
              ? 'cursor-pointer border-emerald-400 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400 shadow-md'
              : gameState.turn === 'w'
                ? 'border-[#FF6B00] bg-white text-[#2C2420] shadow-md'
                : 'border-slate-300 bg-white/85 text-slate-600'
          }`}
        >
          <BackgammonChecker owner="w" size="sm" />
          <span className="truncate">Claras: <span className="font-mono tabular-nums">{gameState.off.w}/15</span></span>
          <span className="shrink-0 font-mono text-[13px] tabular-nums opacity-75">({wPips}p)</span>
        </div>

        <div
          ref={blackOffRef}
          onClick={gameState.turn === 'b' && mode === '2p' ? handleBearOffTrayTap : undefined}
          className={`flex min-w-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-[13px] font-black transition-all sm:text-sm ${
            gameState.turn === 'b' && offCompoundMove && mode === '2p'
              ? 'cursor-pointer border-emerald-400 bg-emerald-950 text-emerald-100 ring-2 ring-emerald-400 shadow-md'
              : gameState.turn === 'b'
                ? 'border-[#FF6B00] bg-slate-900 text-white shadow-md'
                : 'border-slate-700 bg-slate-900/80 text-slate-300'
          }`}
        >
          <BackgammonChecker owner="b" size="sm" />
          <span className="truncate">Escuras: <span className="font-mono tabular-nums">{gameState.off.b}/15</span></span>
          <span className="shrink-0 font-mono text-[13px] tabular-nums opacity-75">({bPips}p)</span>
        </div>
      </div>

      {/* Tabuleiro artesanal de Gamão */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-center gap-1.5 px-2.5 py-1">
        <div
          ref={boardRef}
          data-backgammon-board="true"
          style={{
            backgroundImage: 'linear-gradient(135deg, rgba(69,26,3,0.92), rgba(44,16,3,0.96)), url(/textures/wood-frame.webp)',
            backgroundSize: 'cover',
            backgroundBlendMode: 'multiply',
          }}
          className="arcade-card-shadow relative flex h-[388px] w-full flex-col overflow-hidden rounded-3xl border-[5px] border-[#381302] p-1.5 shadow-[0_14px_28px_rgba(15,23,42,0.45),inset_0_1px_2px_rgba(255,214,153,0.25)] sm:h-[428px]"
        >
          {/* Metade superior (12..17 | Barra | 18..23) */}
          <div className="flex min-h-0 flex-1 overflow-hidden rounded-t-2xl bg-[#F6EBDC] shadow-inner">
            <div className="flex flex-1">{TOP_POINTS.slice(0, 6).map((idx) => renderPoint(idx, true))}</div>
            <button
              ref={barRef}
              type="button"
              onClick={handleBarTap}
              aria-label="Barra central"
              className={`relative flex w-8 shrink-0 flex-col items-center justify-center gap-1 border-x-2 border-[#3E1604] bg-gradient-to-b from-[#6C2E0B] via-[#532106] to-[#6C2E0B] text-xs font-black shadow-inner ${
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

          {/* Faixa central com dados 3D */}
          <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-y border-[#3E1604] bg-gradient-to-r from-[#3B1504] via-[#4E1D07] to-[#3B1504] px-3 text-[13px] font-black text-amber-100">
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

          {/* Rastro visual dourado em arco durante a passagem da peça */}
          {movingAnim && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
            >
              <motion.path
                key={`trail-${movingAnim.key}`}
                d={`M ${movingAnim.fromX} ${movingAnim.fromY} Q ${movingAnim.arcMidX} ${movingAnim.arcMidY} ${movingAnim.toX} ${movingAnim.toY}`}
                fill="none"
                stroke="#FFE600"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="6 5"
                initial={{ pathLength: 0, opacity: 0.95 }}
                animate={{ pathLength: 1, opacity: [0.95, 0.85, 0.2] }}
                transition={{ duration: MOVE_FLIGHT_MS / 1000, ease: 'easeOut' }}
              />
              <motion.circle
                cx={movingAnim.fromX}
                cy={movingAnim.fromY}
                r="10"
                fill="none"
                stroke="#FFE600"
                strokeWidth="2.5"
                initial={{ scale: 0.7, opacity: 0.8 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 0.28 }}
              />
            </svg>
          )}

          {/* Camada de voo em arco parabólico das peças (peça movida + eventual peça capturada) */}
          {movingAnim && (
            <>
              <motion.div
                key={`fly-${movingAnim.key}`}
                data-backgammon-flying-piece="true"
                initial={{
                  x: movingAnim.fromX - 16,
                  y: movingAnim.fromY - 16,
                  scale: 1,
                }}
                animate={{
                  x: [movingAnim.fromX - 16, movingAnim.arcMidX - 16, movingAnim.toX - 16],
                  y: [movingAnim.fromY - 16, movingAnim.arcMidY - 16, movingAnim.toY - 16],
                  scale: [1, 1.4, 1.04],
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
                    x: movingAnim.captured.fromX - 14,
                    y: movingAnim.captured.fromY - 14,
                    scale: 1,
                  }}
                  animate={{
                    x: movingAnim.captured.toX - 14,
                    y: movingAnim.captured.toY - 14,
                    scale: [1, 1.28, 0.96],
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
          disabled={turnHistory.length === 0 || isAiTurn || Boolean(movingAnim) || isChainedFlight || rollingAnim || Boolean(result)}
          className="milkfed-elevated flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer Turno</span>
        </button>

        <button
          type="button"
          data-backgammon-roll-btn="true"
          disabled={isAiTurn || gameState.phase !== 'roll' || rollingAnim || Boolean(movingAnim) || isChainedFlight}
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
