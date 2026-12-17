import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Star } from 'lucide-react';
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
  createCustomLudoState,
  getMovableTokenIndices,
  getTokenBoardCoord,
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
  onBack: () => void;
}

interface LudoMoveAnimState {
  color: LudoColor;
  tokenIdx: number;
  step: number;
}

const COLOR_INFO: Record<
  LudoColor,
  { name: string; fill: string; ring: string; light: string; text: string }
> = {
  red: {
    name: 'Vermelho',
    fill: '#EF4444',
    ring: '#991B1B',
    light: '#FEE2E2',
    text: 'text-rose-700 dark:text-rose-400',
  },
  green: {
    name: 'Verde',
    fill: '#10B981',
    ring: '#065F46',
    light: '#D1FAE5',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  yellow: {
    name: 'Amarelo',
    fill: '#F59E0B',
    ring: '#92400E',
    light: '#FEF3C7',
    text: 'text-amber-700 dark:text-amber-400',
  },
  blue: {
    name: 'Azul',
    fill: '#3B82F6',
    ring: '#1E40AF',
    light: '#DBEAFE',
    text: 'text-sky-700 dark:text-sky-400',
  },
};

const ROLL_ANIM_MS = 500;
const ROLL_HOLD_MS = 420;
const HOP_STEP_MS = 125;

export function LudoGame({
  difficulty,
  humans = 1,
  bots = 3,
  onBack,
}: LudoGameProps) {
  const { progress, ludoPieceStyle, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.ludo[difficulty].level;
  const hasBots = bots > 0;
  const sessionKey = buildSessionKey(
    'ludo',
    `h${humans}-b${bots}-${hasBots ? difficulty : 'local'}`,
  );

  const [initialBoot] = useState<LudoState>(() => {
    const saved = loadGameSession<LudoState>(sessionKey);
    if (saved && saved.phase !== 'finished' && Array.isArray(saved.activePlayers)) {
      return saved;
    }
    return createCustomLudoState(humans, bots);
  });

  const [gameState, setGameState] = useState<LudoState>(initialBoot);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [showDiceOverlay, setShowDiceOverlay] = useState(false);
  const [previewDie, setPreviewDie] = useState(6);
  const [animToken, setAnimToken] = useState<LudoMoveAnimState | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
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
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const activeColor = gameState.activePlayers[gameState.turnIdx];
  const isBotTurn = gameState.bots[activeColor];
  const movableTokens = useMemo(
    () =>
      gameState.phase === 'move' && gameState.dice !== null && !animToken
        ? getMovableTokenIndices(gameState, activeColor, gameState.dice)
        : [],
    [activeColor, animToken, gameState],
  );

  useEffect(() => {
    if (result || gameState.phase === 'finished') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<LudoState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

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
    }, 70);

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
      }, ROLL_HOLD_MS);
    }, ROLL_ANIM_MS);
  }, [animToken, gameState.phase, pauseOverlay, result, rollingAnim]);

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
      const pathSteps: number[] =
        startSteps === -1
          ? [0]
          : Array.from({ length: gameState.dice }, (_, i) => startSteps + i + 1);

      let hopIndex = 0;
      const advanceHop = () => {
        if (hopIndex < pathSteps.length) {
          const stepNow = pathSteps[hopIndex];
          setAnimToken({ color, tokenIdx, step: stepNow });
          audioEngine.playTap();
          hopIndex += 1;
          moveStepRef.current = window.setTimeout(
            advanceHop,
            startSteps === -1 ? 200 : HOP_STEP_MS,
          );
          return;
        }

        moveStepRef.current = null;
        setAnimToken(null);
        if (moved.captured) audioEngine.playCapture();
        else if (moved.finishedHome) audioEngine.playGoal();
        else audioEngine.playPieceMove(false);
        triggerHaptic(moved.captured ? 25 : 14);
        setGameState(moved.state);
      };

      advanceHop();
    },
    [activeColor, animToken, gameState, movableTokens, pauseOverlay, result, rollingAnim],
  );

  // Turno automático dos Bots (aguarda rolagem e movimento passo a passo encerrarem)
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
      const t = window.setTimeout(() => handleRollDice(), 360);
      return () => window.clearTimeout(t);
    }

    if (gameState.phase === 'move') {
      const t = window.setTimeout(() => {
        const chosen = chooseLudoAiToken(gameState, difficulty);
        if (chosen !== null) {
          handleTokenTap(activeColor, chosen);
        }
      }, 360);
      return () => window.clearTimeout(t);
    }
  }, [
    activeColor,
    animToken,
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

  const restartMatch = useCallback(() => {
    clearAllTimers();
    clearGameSession(sessionKey);
    setGameState(createCustomLudoState(humans, bots));
    setRollingAnim(false);
    setShowDiceOverlay(false);
    setAnimToken(null);
    setPauseOverlay('none');
    setResult(null);
  }, [bots, clearAllTimers, humans, sessionKey]);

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
      ? `${humans} Amigos Locais`
      : humans === 1
        ? `Você vs. ${bots} ${bots === 1 ? 'Robô' : 'Robôs'}`
        : `${humans} Amigos + ${bots} ${bots === 1 ? 'Robô' : 'Robôs'}`;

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

      {/* Barra dos jogadores */}
      <div className="mx-auto grid w-full max-w-md shrink-0 grid-cols-4 gap-1.5 px-3 pt-1.5">
        {gameState.activePlayers.map((c) => {
          const info = COLOR_INFO[c];
          const isTurn = c === activeColor;
          const homeCount = gameState.tokens[c].filter((s) => s === 56).length;
          return (
            <div
              key={c}
              className={`flex items-center justify-between gap-1 rounded-xl border px-1.5 py-1 text-[11px] font-black transition-all ${
                isTurn
                  ? 'border-[#FF6B00] bg-white shadow-sm ring-2 ring-[#FF6B00]/40 dark:bg-slate-900'
                  : 'border-slate-200 bg-white/75 opacity-75 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: info.fill }} />
              <span className="truncate">{getSeatLabel(c)}</span>
              <span className="shrink-0">{homeCount}/4</span>
            </div>
          );
        })}
      </div>

      {/* Tabuleiro SVG 15×15 com Vermelho (Você) SEMPRE no inferior esquerdo */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-1.5">
        <div className="arcade-card-shadow relative aspect-square w-full max-w-[390px] overflow-hidden rounded-3xl border-4 border-[#2C2420] bg-white p-1 dark:border-slate-700">
          <svg viewBox="0 0 15 15" className="h-full w-full" data-ludo-board="true">
            {/* Casas de Base (Vermelho inferior esquerdo, Verde sup. esq., Amarelo sup. dir., Azul inf. dir.) */}
            <rect x="0" y="9" width="6" height="6" fill="#EF4444" rx="0.4" />
            <rect x="0.7" y="9.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />
            <text
              x="3"
              y="14.78"
              textAnchor="middle"
              fontSize="0.52"
              fontWeight="900"
              fill="#FFFFFF"
              letterSpacing="0.06"
            >
              VOCÊ
            </text>

            <rect x="0" y="0" width="6" height="6" fill="#10B981" rx="0.4" />
            <rect x="0.7" y="0.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            <rect x="9" y="0" width="6" height="6" fill="#F59E0B" rx="0.4" />
            <rect x="9.7" y="0.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            <rect x="9" y="9" width="6" height="6" fill="#3B82F6" rx="0.4" />
            <rect x="9.7" y="9.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            {/* Retas finais coloridas rotacionadas para cada quadrante */}
            {/* Vermelho: sobe coluna 7 de y=13 até y=9 */}
            {[9, 10, 11, 12, 13].map((y) => (
              <rect key={`hr-${y}`} x={7} y={y} width="1" height="1" fill="#FCA5A5" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Verde: direita linha 7 de x=1 até x=5 */}
            {[1, 2, 3, 4, 5].map((x) => (
              <rect key={`hg-${x}`} x={x} y={7} width="1" height="1" fill="#6EE7B7" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Amarelo: desce coluna 7 de y=1 até y=5 */}
            {[1, 2, 3, 4, 5].map((y) => (
              <rect key={`hy-${y}`} x={7} y={y} width="1" height="1" fill="#FDE68A" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {/* Azul: esquerda linha 7 de x=13 até x=9 */}
            {[9, 10, 11, 12, 13].map((x) => (
              <rect key={`hb-${x}`} x={x} y={7} width="1" height="1" fill="#93C5FD" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}

            {/* Trilha Principal */}
            {MAIN_TRACK_COORDS.map(([col, row], idx) => {
              let fill = '#FFFFFF';
              if (idx === 0) fill = '#EF4444';
              else if (idx === 13) fill = '#10B981';
              else if (idx === 26) fill = '#F59E0B';
              else if (idx === 39) fill = '#3B82F6';
              else if (SAFE_TRACK_INDICES.has(idx)) fill = '#E2E8F0';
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
                  {SAFE_TRACK_INDICES.has(idx) && idx !== 0 && idx !== 13 && idx !== 26 && idx !== 39 && (
                    <circle cx={col + 0.5} cy={row + 0.5} r="0.22" fill="#94A3B8" />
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

            {/* Peças temáticas (Humano, Carro, Avião, Bicicleta) com animação passo a passo */}
            {gameState.activePlayers.map((color) =>
              gameState.tokens[color].map((steps, idx) => {
                const isMovingNow =
                  animToken?.color === color && animToken.tokenIdx === idx;
                const displaySteps = isMovingNow ? animToken.step : steps;
                const [cx, cy] = getTokenBoardCoord(color, idx, displaySteps);
                const info = COLOR_INFO[color];
                const canClick =
                  !isBotTurn &&
                  !rollingAnim &&
                  !animToken &&
                  gameState.phase === 'move' &&
                  color === activeColor &&
                  movableTokens.includes(idx);

                const offset = (idx - 1.5) * 0.08;
                const px =
                  displaySteps >= 0 && displaySteps < 56 ? cx + 0.5 + offset : cx + 0.5;
                const py =
                  displaySteps >= 0 && displaySteps < 56 ? cy + 0.5 + offset : cy + 0.5;

                return (
                  <g
                    key={`${color}-${idx}`}
                    data-ludo-token={`${color}-${idx}`}
                    onClick={() => handleTokenTap(color, idx)}
                    style={{ cursor: canClick ? 'pointer' : 'default' }}
                  >
                    {/* Área de toque generosa invisível para facilitar clique no celular */}
                    <circle cx={px} cy={py} r="0.62" fill="transparent" />
                    {canClick && (
                      <circle
                        cx={px}
                        cy={py}
                        r="0.54"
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
                      isAnimating={isMovingNow}
                      canClick={canClick}
                    />
                  </g>
                );
              }),
            )}
          </svg>

          {/* Dado animado rolando sobre o centro do tabuleiro */}
          <LudoDiceOverlay
            visible={showDiceOverlay}
            rolling={rollingAnim}
            value={rollingAnim ? previewDie : gameState.dice ?? previewDie}
            activeColor={activeColor}
          />
        </div>
      </main>

      {/* Dado Tátil 3D e Status */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center gap-3 px-3">
        <div className="milkfed-card flex min-h-[54px] flex-1 items-center gap-2 rounded-2xl border px-3.5 py-2">
          <Star className="h-4.5 w-4.5 shrink-0 fill-amber-400 text-amber-500" />
          <div className="min-w-0">
            <p className={`text-xs font-black uppercase ${COLOR_INFO[activeColor].text}`}>
              Vez: {COLOR_INFO[activeColor].name} ({getSeatLabel(activeColor)})
            </p>
            <p className="truncate text-xs font-bold text-[#5F524C] dark:text-slate-300">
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
