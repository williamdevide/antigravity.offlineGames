import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Dices, FastForward, Star } from 'lucide-react';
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
  BASE_YARD_COORDS,
  computeLudoDestination,
  createCustomLudoState,
  getMovableTokenIndices,
  getTokenBoardCoord,
  LUDO_COLORS,
  MAIN_TRACK_COORDS,
  moveLudoToken,
  rollLudoDiceState,
  SAFE_TRACK_INDICES,
  type LudoColor,
  type LudoState,
} from './engine';
import { chooseLudoAiToken } from './ai';
import { LudoDiceOverlay, LudoDieFace, LudoPieceSvg } from './LudoVisuals';

interface LudoGameProps {
  difficulty: Difficulty;
  humans?: 1 | 2 | 3 | 4;
  bots?: 0 | 1 | 2 | 3;
  quickMode?: boolean;
  onBack: () => void;
}

interface LudoMoveAnimState {
  color: LudoColor;
  tokenIdx: number;
  step: number;
}

interface LudoCellColorGroup {
  color: LudoColor;
  indices: number[];
  steps: number;
}

interface LudoFeedbackBanner {
  id: number;
  text: string;
  tone: 'capture' | 'shield' | 'bounce' | 'home';
}

const COLOR_INFO: Record<
  LudoColor,
  { name: string; fill: string; ring: string; tint: string; text: string }
> = {
  red: {
    name: 'Vermelho',
    fill: '#EF4444',
    ring: '#991B1B',
    tint: '#FECACA',
    text: 'text-rose-700 dark:text-rose-400',
  },
  green: {
    name: 'Verde',
    fill: '#10B981',
    ring: '#065F46',
    tint: '#A7F3D0',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  yellow: {
    name: 'Amarelo',
    fill: '#F59E0B',
    ring: '#92400E',
    tint: '#FDE68A',
    text: 'text-amber-700 dark:text-amber-400',
  },
  blue: {
    name: 'Azul',
    fill: '#3B82F6',
    ring: '#1E40AF',
    tint: '#BFDBFE',
    text: 'text-sky-700 dark:text-sky-400',
  },
};

const CASTLE_PAD_ORIGIN: Record<LudoColor, { x: number; y: number; fill: string }> = {
  red: { x: 0, y: 9, fill: '#EF4444' },
  green: { x: 0, y: 0, fill: '#10B981' },
  yellow: { x: 9, y: 0, fill: '#F59E0B' },
  blue: { x: 9, y: 9, fill: '#3B82F6' },
};

// Offsets dentro de cada triângulo central (6..9, 6..9) para peças que chegaram ao centro
const HOME_FINISH_OFFSETS: Record<LudoColor, [number, number][]> = {
  red: [
    [7.05, 8.55],
    [7.5, 8.2],
    [7.95, 8.55],
    [7.5, 8.68],
  ],
  green: [
    [6.45, 7.05],
    [6.8, 7.5],
    [6.45, 7.95],
    [6.32, 7.5],
  ],
  yellow: [
    [7.05, 6.45],
    [7.5, 6.8],
    [7.95, 6.45],
    [7.5, 6.32],
  ],
  blue: [
    [8.55, 7.05],
    [8.2, 7.5],
    [8.55, 7.95],
    [8.68, 7.5],
  ],
};

// Estrela de 5 pontas centrada em (0, 0) para casas seguras
const STAR_POLYGON_POINTS =
  '0,-0.34 0.095,-0.11 0.34,-0.095 0.14,0.075 0.21,0.32 0,0.175 -0.21,0.32 -0.14,0.075 -0.34,-0.095 -0.095,-0.11';

export function LudoGame({
  difficulty,
  humans = 1,
  bots = 3,
  quickMode,
  onBack,
}: LudoGameProps) {
  const {
    progress,
    ludoPieceStyle,
    ludoQuickMode,
    ludoFastMode,
    setLudoFastMode,
    completeLevel,
    recordDefeat,
  } = useGameStore();
  const initialLevel = progress.ludo[difficulty].level;
  const effectiveQuickMode = quickMode ?? ludoQuickMode;
  const hasBots = bots > 0;
  const sessionKey = buildSessionKey(
    'ludo',
    `h${humans}-b${bots}-${hasBots ? difficulty : 'local'}-${effectiveQuickMode ? 'quick' : 'classic'}`,
  );

  const [initialBoot] = useState<LudoState>(() => {
    const saved = loadGameSession<LudoState>(sessionKey);
    if (
      saved &&
      saved.phase !== 'finished' &&
      Array.isArray(saved.activePlayers) &&
      Boolean(saved.quickMode) === Boolean(effectiveQuickMode)
    ) {
      return saved;
    }
    return createCustomLudoState(humans, bots, effectiveQuickMode);
  });

  const [gameState, setGameState] = useState<LudoState>(initialBoot);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [showDiceOverlay, setShowDiceOverlay] = useState(false);
  const [previewDie, setPreviewDie] = useState(6);
  const [animToken, setAnimToken] = useState<LudoMoveAnimState | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [feedbackBanner, setFeedbackBanner] = useState<LudoFeedbackBanner | null>(null);
  const [boardShake, setBoardShake] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const rollTimerRef = useRef<number | null>(null);
  const rollTickRef = useRef<number | null>(null);
  const rollHoldRef = useRef<number | null>(null);
  const moveStepRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    if (rollTickRef.current !== null) {
      window.clearInterval(rollTickRef.current);
      rollTickRef.current = null;
    }
    if (rollHoldRef.current !== null) {
      window.clearTimeout(rollHoldRef.current);
      rollHoldRef.current = null;
    }
    if (moveStepRef.current !== null) {
      window.clearTimeout(moveStepRef.current);
      moveStepRef.current = null;
    }
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const rollAnimMs = ludoFastMode ? 240 : 480;
  const rollHoldMs = ludoFastMode ? 200 : 390;
  const hopStepMs = ludoFastMode ? 65 : 120;
  const botThinkMs = ludoFastMode ? 170 : 340;
  const autoMoveMs = ludoFastMode ? 140 : 270;

  const triggerEventBanner = useCallback(
    (text: string, tone: LudoFeedbackBanner['tone'], withShake = false) => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      setFeedbackBanner({ id: Date.now(), text, tone });
      bannerTimerRef.current = window.setTimeout(() => {
        setFeedbackBanner(null);
        bannerTimerRef.current = null;
      }, 1250);

      if (withShake) {
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
        setBoardShake(true);
        shakeTimerRef.current = window.setTimeout(() => {
          setBoardShake(false);
          shakeTimerRef.current = null;
        }, 260);
      }
    },
    [],
  );

  const activeColor = gameState.activePlayers[gameState.turnIdx];
  const isBotTurn = gameState.bots[activeColor];
  const movableTokens = useMemo(
    () =>
      gameState.phase === 'move' && gameState.dice !== null && !animToken
        ? getMovableTokenIndices(gameState, activeColor, gameState.dice)
        : [],
    [activeColor, animToken, gameState],
  );

  // Salva/limpa sessão
  useEffect(() => {
    if (result || gameState.phase === 'finished') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<LudoState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

  // Verifica vitória/derrota
  useEffect(() => {
    if (result || rollingAnim || animToken || gameState.phase !== 'finished' || !gameState.winner) {
      return;
    }
    const winnerIsBot = gameState.bots[gameState.winner];
    if (hasBots) {
      if (!winnerIsBot) {
        const stars = difficulty === 'extraHard' || difficulty === 'hard' ? 3 : 2;
        completeLevel('ludo', difficulty, stars, 500);
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle:
            gameState.winner === 'red'
              ? 'Todas as suas 4 peças chegaram ao centro primeiro!'
              : `${COLOR_INFO[gameState.winner].name} (Amigo) venceu os robôs!`,
        });
      } else {
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          lostStars: lost,
          subtitle: `O robô ${COLOR_INFO[gameState.winner].name} completou o percurso antes.`,
        });
      }
    } else {
      audioEngine.playVictory();
      setResult({
        won: true,
        stars: 3,
        subtitle:
          gameState.winner === 'red'
            ? 'Você (Vermelho) venceu a partida!'
            : `Jogador ${COLOR_INFO[gameState.winner].name} venceu a partida!`,
      });
    }
  }, [
    animToken,
    completeLevel,
    difficulty,
    gameState.bots,
    gameState.phase,
    gameState.winner,
    hasBots,
    recordDefeat,
    result,
    rollingAnim,
  ]);

  const handleRollDice = useCallback(() => {
    if (
      gameState.phase !== 'roll' ||
      rollingAnim ||
      animToken ||
      pauseOverlay !== 'none' ||
      result
    ) {
      return;
    }

    if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
    if (rollTickRef.current !== null) window.clearInterval(rollTickRef.current);
    if (rollHoldRef.current !== null) window.clearTimeout(rollHoldRef.current);

    audioEngine.playDice();
    triggerHaptic([12, 22]);
    setRollingAnim(true);
    setShowDiceOverlay(true);
    setPreviewDie(Math.floor(Math.random() * 6) + 1);

    rollTickRef.current = window.setInterval(() => {
      setPreviewDie(Math.floor(Math.random() * 6) + 1);
    }, ludoFastMode ? 45 : 70);

    rollTimerRef.current = window.setTimeout(() => {
      if (rollTickRef.current !== null) {
        window.clearInterval(rollTickRef.current);
        rollTickRef.current = null;
      }
      rollTimerRef.current = null;
      const value = Math.floor(Math.random() * 6) + 1;
      setPreviewDie(value);
      setRollingAnim(false);
      setGameState((prev) => rollLudoDiceState(prev, value));

      rollHoldRef.current = window.setTimeout(() => {
        setShowDiceOverlay(false);
        rollHoldRef.current = null;
      }, rollHoldMs);
    }, rollAnimMs);
  }, [
    animToken,
    gameState.phase,
    ludoFastMode,
    pauseOverlay,
    result,
    rollAnimMs,
    rollHoldMs,
    rollingAnim,
  ]);

  const handleTokenTap = useCallback(
    (color: LudoColor, tokenIdx: number) => {
      if (
        gameState.phase !== 'move' ||
        color !== activeColor ||
        rollingAnim ||
        animToken ||
        pauseOverlay !== 'none' ||
        result
      ) {
        return;
      }
      if (!movableTokens.includes(tokenIdx) || gameState.dice === null) return;

      const startSteps = gameState.tokens[color][tokenIdx];
      const moved = moveLudoToken(gameState, tokenIdx);
      const pathSteps = moved.pathSteps;

      let hopIndex = 0;
      const advanceHop = () => {
        if (hopIndex < pathSteps.length) {
          const stepNow = pathSteps[hopIndex];
          setAnimToken({ color, tokenIdx, step: stepNow });
          audioEngine.playTap();
          hopIndex += 1;
          moveStepRef.current = window.setTimeout(
            advanceHop,
            startSteps === -1 ? (ludoFastMode ? 110 : 190) : hopStepMs,
          );
          return;
        }

        moveStepRef.current = null;
        setAnimToken(null);
        if (moved.captured) {
          audioEngine.playCapture();
          triggerEventBanner('Capturou! +1 jogada', 'capture', true);
        } else if (moved.finishedHome) {
          audioEngine.playGoal();
          triggerEventBanner('Chegou ao centro! +1 jogada', 'home', true);
        } else if (moved.bounced) {
          audioEngine.playPieceMove(false);
          triggerEventBanner('Bateu no centro e voltou!', 'bounce', false);
        } else if (moved.blockedByShield) {
          audioEngine.playPieceMove(false);
          triggerEventBanner('Dupla igual protegida!', 'shield', false);
        } else {
          audioEngine.playPieceMove(false);
        }
        triggerHaptic(moved.captured || moved.finishedHome ? 25 : 12);
        setGameState(moved.state);
      };

      advanceHop();
    },
    [
      activeColor,
      animToken,
      gameState,
      hopStepMs,
      ludoFastMode,
      movableTokens,
      pauseOverlay,
      result,
      rollingAnim,
      triggerEventBanner,
    ],
  );

  // Turno automático dos Bots
  useEffect(() => {
    if (
      !isBotTurn ||
      gameState.phase === 'finished' ||
      pauseOverlay !== 'none' ||
      result ||
      rollingAnim ||
      showDiceOverlay ||
      animToken
    ) {
      return;
    }

    if (gameState.phase === 'roll') {
      const t = window.setTimeout(() => handleRollDice(), botThinkMs);
      return () => window.clearTimeout(t);
    }

    if (gameState.phase === 'move') {
      const t = window.setTimeout(() => {
        const chosen = chooseLudoAiToken(gameState, difficulty);
        if (chosen !== null) {
          handleTokenTap(activeColor, chosen);
        }
      }, botThinkMs);
      return () => window.clearTimeout(t);
    }
  }, [
    activeColor,
    animToken,
    botThinkMs,
    difficulty,
    gameState,
    handleRollDice,
    handleTokenTap,
    isBotTurn,
    pauseOverlay,
    result,
    rollingAnim,
    showDiceOverlay,
  ]);

  // Auto-mover humano quando há apenas 1 opção efetiva (ex.: todas as peças móveis no mesmo ponto)
  useEffect(() => {
    if (
      isBotTurn ||
      gameState.phase !== 'move' ||
      gameState.dice === null ||
      pauseOverlay !== 'none' ||
      result ||
      rollingAnim ||
      showDiceOverlay ||
      animToken ||
      movableTokens.length === 0
    ) {
      return;
    }

    const firstSteps = gameState.tokens[activeColor][movableTokens[0]];
    const allEquivalent = movableTokens.every(
      (idx) => gameState.tokens[activeColor][idx] === firstSteps,
    );
    if (!allEquivalent) return;

    const t = window.setTimeout(() => {
      handleTokenTap(activeColor, movableTokens[0]);
    }, autoMoveMs);
    return () => window.clearTimeout(t);
  }, [
    activeColor,
    animToken,
    autoMoveMs,
    gameState.dice,
    gameState.phase,
    gameState.tokens,
    handleTokenTap,
    isBotTurn,
    movableTokens,
    pauseOverlay,
    result,
    rollingAnim,
    showDiceOverlay,
  ]);

  const restartMatch = useCallback(() => {
    clearAllTimers();
    clearGameSession(sessionKey);
    setGameState(createCustomLudoState(humans, bots, effectiveQuickMode));
    setRollingAnim(false);
    setShowDiceOverlay(false);
    setAnimToken(null);
    setFeedbackBanner(null);
    setBoardShake(false);
    setPauseOverlay('none');
    setResult(null);
  }, [bots, clearAllTimers, effectiveQuickMode, humans, sessionKey]);

  const handleConfirmSurrender = () => {
    clearAllTimers();
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = hasBots ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou a partida — contou como derrota.',
    });
  };

  const getSeatLabel = (c: LudoColor) => {
    if (c === 'red') return 'Você';
    if (gameState.bots[c]) return 'Robô';
    return 'Amigo';
  };

  const matchSummary =
    bots === 0
      ? `${humans} Amigos${effectiveQuickMode ? ' • Rápido' : ''}`
      : humans === 1
        ? `Você vs. ${bots} ${bots === 1 ? 'Robô' : 'Robôs'}${effectiveQuickMode ? ' • Rápido' : ''}`
        : `${humans} Amigos + ${bots}B${effectiveQuickMode ? ' • Rápido' : ''}`;

  // Agrupa peças estacionárias por célula da trilha/reta final para evitar colisões visuais
  const trackCellGroups = useMemo(() => {
    const cellMap = new Map<string, { col: number; row: number; groups: LudoCellColorGroup[] }>();

    for (const color of gameState.activePlayers) {
      gameState.tokens[color].forEach((steps, idx) => {
        if (animToken?.color === color && animToken.tokenIdx === idx) return;
        if (steps < 0 || steps >= 56) return;

        const [col, row] = getTokenBoardCoord(color, idx, steps);
        const key = `${col},${row}`;
        let cell = cellMap.get(key);
        if (!cell) {
          cell = { col, row, groups: [] };
          cellMap.set(key, cell);
        }
        let colorGroup = cell.groups.find((g) => g.color === color);
        if (!colorGroup) {
          colorGroup = { color, indices: [], steps };
          cell.groups.push(colorGroup);
        }
        colorGroup.indices.push(idx);
      });
    }

    return Array.from(cellMap.values());
  }, [animToken, gameState.activePlayers, gameState.tokens]);

  // Prévias de destino e arcos de bate-e-volta para peças clicáveis
  const movePreviews = useMemo(() => {
    if (
      isBotTurn ||
      gameState.phase !== 'move' ||
      gameState.dice === null ||
      animToken ||
      rollingAnim
    ) {
      return [];
    }

    const seen = new Set<string>();
    const items: {
      key: string;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      bounced: boolean;
      nextSteps: number;
    }[] = [];

    for (const idx of movableTokens) {
      const curr = gameState.tokens[activeColor][idx];
      const { nextSteps, bounced } = computeLudoDestination(curr, gameState.dice);
      const [fx, fy] = getTokenBoardCoord(activeColor, idx, curr);
      const [tx, ty] = getTokenBoardCoord(activeColor, idx, nextSteps);
      const dedupKey = `${nextSteps}-${bounced ? 'b' : 'd'}-${tx},${ty}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      items.push({
        key: dedupKey,
        fromX: fx + 0.5,
        fromY: fy + 0.5,
        toX: nextSteps === 56 ? 7.5 : tx + 0.5,
        toY: nextSteps === 56 ? 7.5 : ty + 0.5,
        bounced,
        nextSteps,
      });
    }
    return items;
  }, [activeColor, animToken, gameState.dice, gameState.phase, gameState.tokens, isBotTurn, movableTokens, rollingAnim]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/ludo-bg.webp"
      overlayClassName="bg-[#F5EFEB]/55 dark:bg-slate-950/70"
    >
      <GameHud
        title="Ludo"
        levelLabel={hasBots ? `Nível ${initialLevel} • ${matchSummary}` : matchSummary}
        difficulty={hasBots ? difficulty : undefined}
        difficultyLabelOverride={hasBots ? getDifficultyLabelForGame('ludo', difficulty) : undefined}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={restartMatch}
      />

      {/* Barra dos jogadores + botão Velocidade 1×/2× */}
      <div className="mx-auto flex w-full max-w-md min-w-0 shrink-0 items-center gap-1.5 overflow-x-hidden px-3 pt-1.5">
        <div
          className={`grid min-w-0 flex-1 gap-1.5 ${
            gameState.activePlayers.length === 2
              ? 'grid-cols-2'
              : gameState.activePlayers.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-4'
          }`}
        >
          {gameState.activePlayers.map((c) => {
            const info = COLOR_INFO[c];
            const isTurn = c === activeColor;
            const homeCount = gameState.tokens[c].filter((s) => s === 56).length;
            return (
              <div
                key={c}
                className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border px-1.5 py-1.5 text-xs font-black transition-all ${
                  isTurn
                    ? 'border-[#FF6B00] bg-white shadow-sm ring-2 ring-[#FF6B00]/40 dark:bg-slate-900'
                    : 'border-slate-200 bg-white/75 opacity-80 dark:border-slate-800 dark:bg-slate-900/60'
                }`}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: info.fill }} />
                <span className="truncate">{getSeatLabel(c)}</span>
                <span className="shrink-0 font-mono tabular-nums">{homeCount}/4</span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          data-ludo-speed-btn="true"
          onClick={() => {
            audioEngine.playTap();
            setLudoFastMode(!ludoFastMode);
          }}
          title="Alternar velocidade das animações e robôs"
          className={`flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[13px] font-black transition-all active:scale-95 ${
            ludoFastMode
              ? 'border-[#FF6B00] bg-amber-100 text-[#C2410C] dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
              : 'border-slate-300 bg-white/85 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <FastForward className="h-3.5 w-3.5" />
          <span>{ludoFastMode ? '2×' : '1×'}</span>
        </button>
      </div>

      {/* Tabuleiro SVG 15×15 com Vermelho (Você) SEMPRE no inferior esquerdo */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-1.5">
        <motion.div
          animate={boardShake ? { x: [0, -4, 4, -2, 0], y: [0, 2, -2, 0] } : { x: 0, y: 0 }}
          transition={{ duration: 0.24 }}
          className="arcade-card-shadow relative aspect-square w-full max-w-[390px] overflow-hidden rounded-3xl border-4 border-[#2C2420] bg-white p-1 dark:border-slate-700"
        >
          <svg viewBox="0 0 15 15" className="h-full w-full" data-ludo-board="true">
            {/* 4 Castelos (Casas de Base) com círculos internos coloridos simétricos */}
            {LUDO_COLORS.map((c) => {
              const pad = CASTLE_PAD_ORIGIN[c];
              const info = COLOR_INFO[c];
              const isTurnPad = c === activeColor && gameState.phase !== 'finished';
              return (
                <g key={`castle-${c}`}>
                  <rect
                    x={pad.x}
                    y={pad.y}
                    width="6"
                    height="6"
                    fill={pad.fill}
                    rx="0.4"
                    stroke={isTurnPad ? '#FFFFFF' : 'none'}
                    strokeWidth={isTurnPad ? '0.16' : '0'}
                  />
                  <rect
                    x={pad.x + 0.65}
                    y={pad.y + 0.65}
                    width="4.7"
                    height="4.7"
                    fill="#FFFFFF"
                    rx="0.55"
                    stroke={info.ring}
                    strokeOpacity="0.18"
                    strokeWidth="0.06"
                  />
                  {/* 4 círculos simétricos no castelo para abrigar cada peça */}
                  {BASE_YARD_COORDS[c].map(([bx, by], idx) => (
                    <g key={`slot-${c}-${idx}`} data-ludo-yard-slot={`${c}-${idx}`}>
                      <circle
                        cx={bx + 0.5}
                        cy={by + 0.5}
                        r="0.82"
                        fill={info.tint}
                        stroke={info.fill}
                        strokeWidth="0.12"
                      />
                      <circle
                        cx={bx + 0.5}
                        cy={by + 0.5}
                        r="0.64"
                        fill="#FFFFFF"
                        fillOpacity="0.55"
                      />
                    </g>
                  ))}
                  {c === 'red' && (
                    <text
                      x="3"
                      y="14.78"
                      textAnchor="middle"
                      fontSize="0.48"
                      fontWeight="900"
                      fill="#FFFFFF"
                      letterSpacing="0.06"
                    >
                      VOCÊ
                    </text>
                  )}
                </g>
              );
            })}

            {/* Retas finais coloridas */}
            {/* Vermelho: sobe col 7 de y=13 até y=9 */}
            {[9, 10, 11, 12, 13].map((y) => (
              <rect key={`hr-${y}`} x={7} y={y} width="1" height="1" fill="#FCA5A5" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Verde: direita row 7 de x=1 até x=5 */}
            {[1, 2, 3, 4, 5].map((x) => (
              <rect key={`hg-${x}`} x={x} y={7} width="1" height="1" fill="#6EE7B7" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Amarelo: desce col 7 de y=1 até y=5 */}
            {[1, 2, 3, 4, 5].map((y) => (
              <rect key={`hy-${y}`} x={7} y={y} width="1" height="1" fill="#FDE68A" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Azul: esquerda row 7 de x=13 até x=9 */}
            {[9, 10, 11, 12, 13].map((x) => (
              <rect key={`hb-${x}`} x={x} y={7} width="1" height="1" fill="#93C5FD" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}

            {/* Setas direcionais discretas nas entradas de reta final */}
            <polygon points="7.5,14.22 7.28,14.66 7.72,14.66" fill="#EF4444" opacity="0.82" />
            <polygon points="0.78,7.5 0.34,7.28 0.34,7.72" fill="#10B981" opacity="0.82" />
            <polygon points="7.5,0.78 7.28,0.34 7.72,0.34" fill="#F59E0B" opacity="0.82" />
            <polygon points="14.22,7.5 14.66,7.28 14.66,7.72" fill="#3B82F6" opacity="0.82" />

            {/* Trilha Principal */}
            {MAIN_TRACK_COORDS.map(([col, row], idx) => {
              let fill = '#FFFFFF';
              if (idx === 0) fill = '#EF4444';
              else if (idx === 13) fill = '#10B981';
              else if (idx === 26) fill = '#F59E0B';
              else if (idx === 39) fill = '#3B82F6';
              else if (SAFE_TRACK_INDICES.has(idx)) fill = '#FEF9C3';
              const isStarSquare =
                SAFE_TRACK_INDICES.has(idx) && idx !== 0 && idx !== 13 && idx !== 26 && idx !== 39;

              return (
                <g key={`tr-${idx}`}>
                  <rect
                    x={col}
                    y={row}
                    width="1"
                    height="1"
                    fill={fill}
                    stroke="#94A3B8"
                    strokeWidth="0.06"
                  />
                  {/* Seta nas casas de saída */}
                  {idx === 0 && (
                    <polygon points={`${col + 0.5},${row + 0.22} ${col + 0.32},${row + 0.62} ${col + 0.68},${row + 0.62}`} fill="rgba(255,255,255,0.65)" />
                  )}
                  {idx === 13 && (
                    <polygon points={`${col + 0.78},${row + 0.5} ${col + 0.38},${row + 0.32} ${col + 0.38},${row + 0.68}`} fill="rgba(255,255,255,0.65)" />
                  )}
                  {idx === 26 && (
                    <polygon points={`${col + 0.5},${row + 0.78} ${col + 0.32},${row + 0.38} ${col + 0.68},${row + 0.38}`} fill="rgba(255,255,255,0.65)" />
                  )}
                  {idx === 39 && (
                    <polygon points={`${col + 0.22},${row + 0.5} ${col + 0.62},${row + 0.32} ${col + 0.62},${row + 0.68}`} fill="rgba(255,255,255,0.65)" />
                  )}
                  {/* Estrela nítida nas 4 casas seguras */}
                  {isStarSquare && (
                    <polygon
                      data-ludo-star-cell={idx}
                      transform={`translate(${col + 0.5}, ${row + 0.5})`}
                      points={STAR_POLYGON_POINTS}
                      fill="#F59E0B"
                      stroke="#B45309"
                      strokeWidth="0.045"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              );
            })}

            {/* Centro 3x3 alinhado com cada reta final */}
            <polygon points="6,9 9,9 7.5,7.5" fill="#EF4444" />
            <polygon points="6,6 6,9 7.5,7.5" fill="#10B981" />
            <polygon points="6,6 9,6 7.5,7.5" fill="#F59E0B" />
            <polygon points="9,6 9,9 7.5,7.5" fill="#3B82F6" />
            <rect x="6" y="6" width="3" height="3" fill="none" stroke="#1E293B" strokeWidth="0.08" />
            <circle cx="7.5" cy="7.5" r="0.32" fill="#FFFFFF" stroke="#1E293B" strokeWidth="0.07" />
            <polygon
              transform="translate(7.5, 7.5) scale(0.66)"
              points={STAR_POLYGON_POINTS}
              fill="#F59E0B"
            />

            {/* Prévia de destino e seta tracejada de bate-e-volta */}
            {movePreviews.map((pv) => (
              <g key={pv.key} className="pointer-events-none">
                {pv.bounced && (
                  <polyline
                    data-ludo-bounce-preview="true"
                    points={`${pv.fromX},${pv.fromY} 7.5,7.5 ${pv.toX},${pv.toY}`}
                    fill="none"
                    stroke="#FF6B00"
                    strokeWidth="0.11"
                    strokeDasharray="0.20 0.14"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                <circle
                  data-ludo-preview-target="true"
                  cx={pv.toX}
                  cy={pv.toY}
                  r="0.43"
                  fill={pv.bounced ? 'rgba(255, 107, 0, 0.22)' : 'rgba(250, 204, 21, 0.25)'}
                  stroke={pv.bounced ? '#EA580C' : '#0F172A'}
                  strokeWidth="0.09"
                  strokeDasharray="0.16 0.10"
                />
              </g>
            ))}

            {/* Peças dentro do Castelo (centralizadas nos círculos, bem grandes) */}
            {gameState.activePlayers.map((color) =>
              gameState.tokens[color].map((steps, idx) => {
                if (steps !== -1) return null;
                if (animToken?.color === color && animToken.tokenIdx === idx) return null;
                const [cx, cy] = BASE_YARD_COORDS[color][idx];
                const px = cx + 0.5;
                const py = cy + 0.5;
                const info = COLOR_INFO[color];
                const canClick =
                  !isBotTurn &&
                  !rollingAnim &&
                  !animToken &&
                  gameState.phase === 'move' &&
                  color === activeColor &&
                  movableTokens.includes(idx);

                return (
                  <g
                    key={`yard-${color}-${idx}`}
                    data-ludo-token={`${color}-${idx}`}
                    onClick={() => handleTokenTap(color, idx)}
                    style={{ cursor: canClick ? 'pointer' : 'default' }}
                  >
                    <circle cx={px} cy={py} r="0.82" fill="transparent" />
                    {canClick && (
                      <circle
                        cx={px}
                        cy={py}
                        r="0.72"
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="0.11"
                        strokeDasharray="0.22 0.12"
                      />
                    )}
                    <LudoPieceSvg
                      styleType={ludoPieceStyle}
                      fill={info.fill}
                      ring={info.ring}
                      px={px}
                      py={py}
                      sizeScale={1.24}
                      canClick={canClick}
                    />
                  </g>
                );
              }),
            )}

            {/* Peças finalizadas no Centro (steps === 56) */}
            {gameState.activePlayers.map((color) =>
              gameState.tokens[color].map((steps, idx) => {
                if (steps !== 56) return null;
                if (animToken?.color === color && animToken.tokenIdx === idx) return null;
                const [px, py] = HOME_FINISH_OFFSETS[color][idx];
                const info = COLOR_INFO[color];
                return (
                  <g key={`home-${color}-${idx}`} data-ludo-token={`${color}-${idx}`}>
                    <LudoPieceSvg
                      styleType={ludoPieceStyle}
                      fill={info.fill}
                      ring={info.ring}
                      px={px}
                      py={py}
                      sizeScale={0.56}
                    />
                  </g>
                );
              }),
            )}

            {/* Peças agrupadas na Pista & Reta Final (1 cor grande = 100%, 2 cores = 74%, 3-4 cores = 60%) */}
            {trackCellGroups.map(({ col, row, groups }) => {
              const countColors = groups.length;
              return groups.map((group, gIdx) => {
                let px = col + 0.5;
                let py = row + 0.5;
                let sizeScale = 1.0;

                if (countColors === 2) {
                  px = gIdx === 0 ? col + 0.27 : col + 0.73;
                  py = row + 0.52;
                  sizeScale = 0.74;
                } else if (countColors >= 3) {
                  const colOffset = gIdx % 2 === 0 ? 0.27 : 0.73;
                  const rowOffset = gIdx < 2 ? 0.28 : 0.74;
                  px = col + colOffset;
                  py = row + rowOffset;
                  sizeScale = 0.6;
                }

                const info = COLOR_INFO[group.color];
                const clickableIdx =
                  !isBotTurn &&
                  !rollingAnim &&
                  !animToken &&
                  gameState.phase === 'move' &&
                  group.color === activeColor
                    ? group.indices.find((i) => movableTokens.includes(i))
                    : undefined;
                const canClick = clickableIdx !== undefined;
                const primaryIdx = clickableIdx ?? group.indices[0];
                const showShield = group.indices.length >= 2 && group.steps <= 50;

                return (
                  <g
                    key={`cell-${col}-${row}-${group.color}`}
                    data-ludo-token={`${group.color}-${primaryIdx}`}
                    data-ludo-shielded={showShield ? 'true' : undefined}
                    onClick={() => {
                      if (canClick) handleTokenTap(group.color, primaryIdx);
                    }}
                    style={{ cursor: canClick ? 'pointer' : 'default' }}
                  >
                    <circle cx={px} cy={py} r="0.62" fill="transparent" />
                    {canClick && (
                      <circle
                        cx={px}
                        cy={py}
                        r={0.52 * sizeScale}
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="0.1"
                        strokeDasharray="0.18 0.12"
                      />
                    )}
                    <LudoPieceSvg
                      styleType={ludoPieceStyle}
                      fill={info.fill}
                      ring={info.ring}
                      px={px}
                      py={py}
                      sizeScale={sizeScale}
                      canClick={canClick}
                      stackCount={group.indices.length}
                      showShield={showShield}
                    />
                  </g>
                );
              });
            })}

            {/* Peça em movimento por cima de todas (suporta passo a passo inclusive bate-e-volta) */}
            {animToken && (() => {
              const [ax, ay] = getTokenBoardCoord(
                animToken.color,
                animToken.tokenIdx,
                animToken.step,
              );
              const px = animToken.step === 56 ? 7.5 : ax + 0.5;
              const py = animToken.step === 56 ? 7.5 : ay + 0.5;
              const info = COLOR_INFO[animToken.color];
              return (
                <LudoPieceSvg
                  styleType={ludoPieceStyle}
                  fill={info.fill}
                  ring={info.ring}
                  px={px}
                  py={py}
                  sizeScale={1.04}
                  isAnimating
                />
              );
            })()}
          </svg>

          {/* Dado animado rolando sobre o centro do tabuleiro */}
          <LudoDiceOverlay
            visible={showDiceOverlay}
            rolling={rollingAnim}
            value={rollingAnim ? previewDie : gameState.dice ?? previewDie}
            activeColor={activeColor}
          />

          {/* Banner flutuante de eventos especiais */}
          <AnimatePresence>
            {feedbackBanner && (
              <motion.div
                key={feedbackBanner.id}
                data-ludo-event-banner="true"
                initial={{ opacity: 0, y: 12, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3"
              >
                <span
                  className={`rounded-full px-3.5 py-1 text-sm font-black uppercase shadow-lg ring-2 ring-white/80 ${
                    feedbackBanner.tone === 'capture'
                      ? 'bg-rose-600 text-white'
                      : feedbackBanner.tone === 'shield'
                        ? 'bg-amber-400 text-slate-950'
                        : feedbackBanner.tone === 'bounce'
                          ? 'bg-orange-500 text-white'
                          : 'bg-emerald-600 text-white'
                  }`}
                >
                  {feedbackBanner.text}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>

      {/* Dado Tátil 3D e Status */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center gap-3 px-3">
        <div className="milkfed-card flex min-h-[54px] flex-1 items-center gap-2 rounded-2xl border px-3.5 py-2">
          <Star className="h-4.5 w-4.5 shrink-0 fill-amber-400 text-amber-500" />
          <div className="min-w-0">
            <p className={`text-sm font-black uppercase ${COLOR_INFO[activeColor].text}`}>
              Vez: {COLOR_INFO[activeColor].name} ({getSeatLabel(activeColor)})
            </p>
            <p className="truncate text-[13px] font-bold text-[#5F524C] dark:text-slate-300">
              {animToken ? 'Movendo peça...' : gameState.statusText}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-ludo-roll-btn="true"
          disabled={isBotTurn || gameState.phase !== 'roll' || rollingAnim || Boolean(animToken)}
          onClick={handleRollDice}
          className="flex min-h-[54px] min-w-[144px] items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-4 py-2 text-base font-black text-white shadow-lg active:scale-95 disabled:opacity-45"
        >
          {gameState.dice !== null ? (
            <>
              <LudoDieFace value={rollingAnim ? previewDie : gameState.dice} size="sm" />
              <span>Dado: {gameState.dice}</span>
            </>
          ) : (
            <>
              <Dices className={`h-5 w-5 ${rollingAnim ? 'animate-spin' : ''}`} />
              <span>{rollingAnim ? 'Rolando...' : 'Rolar Dado'}</span>
            </>
          )}
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Ludo"
        onResume={() => setPauseOverlay('none')}
        onRestart={restartMatch}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Fim do Ludo!' : 'Derrota!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[{ label: 'Partida', value: matchSummary }]}
        onNextLevel={hasBots && result?.won ? restartMatch : undefined}
        onRetry={restartMatch}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
