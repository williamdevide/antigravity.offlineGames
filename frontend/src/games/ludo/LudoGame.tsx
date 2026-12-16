import { useCallback, useEffect, useMemo, useState } from 'react';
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
  createInitialLudoState,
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

interface LudoGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  localPlayers?: 2 | 3 | 4;
  onBack: () => void;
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
    text: 'text-rose-700',
  },
  green: {
    name: 'Verde',
    fill: '#10B981',
    ring: '#065F46',
    light: '#D1FAE5',
    text: 'text-emerald-700',
  },
  yellow: {
    name: 'Amarelo',
    fill: '#F59E0B',
    ring: '#92400E',
    light: '#FEF3C7',
    text: 'text-amber-700',
  },
  blue: {
    name: 'Azul',
    fill: '#3B82F6',
    ring: '#1E40AF',
    light: '#DBEAFE',
    text: 'text-sky-700',
  },
};

export function LudoGame({ difficulty, mode, localPlayers = 4, onBack }: LudoGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.ludo[difficulty].level;
  const sessionKey = buildSessionKey('ludo', mode === '2p' ? `2p-${localPlayers}` : difficulty);

  const [initialBoot] = useState<LudoState>(() => {
    const saved = loadGameSession<LudoState>(sessionKey);
    if (saved && saved.phase !== 'finished' && Array.isArray(saved.activePlayers)) {
      return saved;
    }
    return createInitialLudoState(mode, localPlayers);
  });

  const [gameState, setGameState] = useState<LudoState>(initialBoot);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const activeColor = gameState.activePlayers[gameState.turnIdx];
  const isBotTurn = gameState.bots[activeColor];
  const movableTokens = useMemo(
    () =>
      gameState.phase === 'move' && gameState.dice !== null
        ? getMovableTokenIndices(gameState, activeColor, gameState.dice)
        : [],
    [activeColor, gameState],
  );

  useEffect(() => {
    if (result || gameState.phase === 'finished') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<LudoState>(sessionKey, gameState);
    }
  }, [gameState, result, sessionKey]);

  useEffect(() => {
    if (result || gameState.phase !== 'finished' || !gameState.winner) return;
    if (mode === '1p') {
      if (gameState.winner === 'red') {
        const stars = difficulty === 'extraHard' || difficulty === 'hard' ? 3 : 2;
        completeLevel('ludo', difficulty, stars, 500);
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle: 'Todos os seus 4 peões chegaram ao centro primeiro!',
        });
      } else {
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          lostStars: lost,
          subtitle: `O bot ${COLOR_INFO[gameState.winner].name} completou o percurso antes.`,
        });
      }
    } else {
      audioEngine.playVictory();
      setResult({
        won: true,
        stars: 3,
        subtitle: `Jogador ${COLOR_INFO[gameState.winner].name} venceu a partida!`,
      });
    }
  }, [completeLevel, difficulty, gameState.phase, gameState.winner, mode, recordDefeat, result]);

  const handleRollDice = useCallback(() => {
    if (gameState.phase !== 'roll' || rollingAnim || pauseOverlay !== 'none' || result) return;
    audioEngine.playDice();
    triggerHaptic(15);
    setRollingAnim(true);
    window.setTimeout(() => {
      const value = Math.floor(Math.random() * 6) + 1;
      setRollingAnim(false);
      setGameState((prev) => rollLudoDiceState(prev, value));
    }, 220);
  }, [gameState.phase, pauseOverlay, result, rollingAnim]);

  const handleTokenTap = useCallback(
    (color: LudoColor, tokenIdx: number) => {
      if (gameState.phase !== 'move' || color !== activeColor || pauseOverlay !== 'none' || result) {
        return;
      }
      if (!movableTokens.includes(tokenIdx)) return;
      const moved = moveLudoToken(gameState, tokenIdx);
      if (moved.captured) audioEngine.playCapture();
      else if (moved.finishedHome) audioEngine.playGoal();
      else audioEngine.playCardPlace();
      triggerHaptic(moved.captured ? 25 : 14);
      setGameState(moved.state);
    },
    [activeColor, gameState, movableTokens, pauseOverlay, result],
  );

  // Turno automático dos Bots no 1P
  useEffect(() => {
    if (!isBotTurn || gameState.phase === 'finished' || pauseOverlay !== 'none' || result) return;

    if (gameState.phase === 'roll' && !rollingAnim) {
      const t = window.setTimeout(() => handleRollDice(), 360);
      return () => window.clearTimeout(t);
    }

    if (gameState.phase === 'move') {
      const t = window.setTimeout(() => {
        const chosen = chooseLudoAiToken(gameState, difficulty);
        if (chosen !== null) {
          handleTokenTap(activeColor, chosen);
        }
      }, 420);
      return () => window.clearTimeout(t);
    }
  }, [
    activeColor,
    difficulty,
    gameState,
    handleRollDice,
    handleTokenTap,
    isBotTurn,
    pauseOverlay,
    result,
    rollingAnim,
  ]);

  const restartMatch = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialLudoState(mode, localPlayers));
    setPauseOverlay('none');
    setResult(null);
  }, [localPlayers, mode, sessionKey]);

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = mode === '1p' ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou a partida — contou como derrota.',
    });
  };

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/ludo-bg.webp"
      overlayClassName="bg-[#F5EFEB]/55 dark:bg-slate-950/70"
    >
      <GameHud
        title="Ludo"
        levelLabel={
          mode === '2p' ? `${localPlayers} Amigos Locais` : `Nível ${initialLevel} • 1P vs 3 Bots`
        }
        difficulty={mode === '2p' ? undefined : difficulty}
        difficultyLabelOverride={mode === '2p' ? undefined : getDifficultyLabelForGame('ludo', difficulty)}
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
              className={`flex items-center justify-between rounded-xl border px-2 py-1 text-xs font-black transition-all ${
                isTurn
                  ? 'border-[#FF6B00] bg-white shadow-sm ring-2 ring-[#FF6B00]/40 dark:bg-slate-900'
                  : 'border-slate-200 bg-white/75 opacity-75 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: info.fill }} />
              <span className="truncate">{gameState.bots[c] ? 'Bot' : info.name.slice(0, 4)}</span>
              <span>{homeCount}/4</span>
            </div>
          );
        })}
      </div>

      {/* Tabuleiro SVG 15×15 */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-1.5">
        <div className="arcade-card-shadow aspect-square w-full max-w-[390px] overflow-hidden rounded-3xl border-4 border-[#2C2420] bg-white p-1 dark:border-slate-700">
          <svg viewBox="0 0 15 15" className="h-full w-full" data-ludo-board="true">
            {/* Casas de Base (4 cantos 6x6) */}
            <rect x="0" y="0" width="6" height="6" fill="#EF4444" rx="0.4" />
            <rect x="0.7" y="0.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            <rect x="9" y="0" width="6" height="6" fill="#10B981" rx="0.4" />
            <rect x="9.7" y="0.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            <rect x="9" y="9" width="6" height="6" fill="#F59E0B" rx="0.4" />
            <rect x="9.7" y="9.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            <rect x="0" y="9" width="6" height="6" fill="#3B82F6" rx="0.4" />
            <rect x="0.7" y="9.7" width="4.6" height="4.6" fill="#FFFFFF" rx="0.4" />

            {/* Reta final colorida */}
            {[1, 2, 3, 4, 5].map((x) => (
              <rect key={`hr-${x}`} x={x} y={7} width="1" height="1" fill="#FCA5A5" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {[1, 2, 3, 4, 5].map((y) => (
              <rect key={`hg-${y}`} x={7} y={y} width="1" height="1" fill="#6EE7B7" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {[9, 10, 11, 12, 13].map((x) => (
              <rect key={`hy-${x}`} x={x} y={7} width="1" height="1" fill="#FDE68A" stroke="#CBD5E1" strokeWidth="0.05" />
            ))}
            {[9, 10, 11, 12, 13].map((y) => (
              <rect key={`hb-${y}`} x={7} y={y} width="1" height="1" fill="#93C5FD" stroke="#CBD5E1" strokeWidth="0.05" />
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

            {/* Centro 3x3 */}
            <polygon points="6,6 9,6 7.5,7.5" fill="#10B981" />
            <polygon points="9,6 9,9 7.5,7.5" fill="#F59E0B" />
            <polygon points="9,9 6,9 7.5,7.5" fill="#3B82F6" />
            <polygon points="6,9 6,6 7.5,7.5" fill="#EF4444" />
            <rect x="6" y="6" width="3" height="3" fill="none" stroke="#1E293B" strokeWidth="0.08" />

            {/* Peões */}
            {gameState.activePlayers.map((color) =>
              gameState.tokens[color].map((steps, idx) => {
                const [cx, cy] = getTokenBoardCoord(color, idx, steps);
                const info = COLOR_INFO[color];
                const canClick =
                  !isBotTurn &&
                  gameState.phase === 'move' &&
                  color === activeColor &&
                  movableTokens.includes(idx);

                const offset = (idx - 1.5) * 0.08;
                const px = steps >= 0 && steps < 56 ? cx + 0.5 + offset : cx + 0.5;
                const py = steps >= 0 && steps < 56 ? cy + 0.5 + offset : cy + 0.5;

                return (
                  <g
                    key={`${color}-${idx}`}
                    onClick={() => handleTokenTap(color, idx)}
                    style={{ cursor: canClick ? 'pointer' : 'default' }}
                  >
                    {canClick && (
                      <circle
                        cx={px}
                        cy={py}
                        r="0.52"
                        fill="none"
                        stroke="#0F172A"
                        strokeWidth="0.1"
                        strokeDasharray="0.18 0.12"
                      />
                    )}
                    <circle
                      cx={px}
                      cy={py}
                      r="0.34"
                      fill={info.fill}
                      stroke="#FFFFFF"
                      strokeWidth="0.1"
                    />
                    <circle cx={px} cy={py} r="0.14" fill={info.ring} />
                  </g>
                );
              }),
            )}
          </svg>
        </div>
      </main>

      {/* Dado Tátil e Status */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center gap-3 px-3">
        <div className="milkfed-card flex min-h-[54px] flex-1 items-center gap-2 rounded-2xl border px-3.5 py-2">
          <Star className="h-4.5 w-4.5 shrink-0 fill-amber-400 text-amber-500" />
          <div className="min-w-0">
            <p className={`text-xs font-black uppercase ${COLOR_INFO[activeColor].text}`}>
              Vez: {COLOR_INFO[activeColor].name} {isBotTurn ? '(Bot)' : ''}
            </p>
            <p className="truncate text-xs font-bold text-[#5F524C] dark:text-slate-300">
              {gameState.statusText}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-ludo-roll-btn="true"
          disabled={isBotTurn || gameState.phase !== 'roll' || rollingAnim}
          onClick={handleRollDice}
          className="flex min-h-[54px] min-w-[130px] items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-4 py-2 text-base font-black text-white shadow-lg active:scale-95 disabled:opacity-45"
        >
          <Dices className={`h-5 w-5 ${rollingAnim ? 'animate-spin' : ''}`} />
          <span>{gameState.dice !== null ? `Dado: ${gameState.dice}` : 'Rolar Dado'}</span>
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
        stats={[{ label: 'Modo', value: mode === '2p' ? `${localPlayers} Jogadores` : '1P vs Bots' }]}
        onNextLevel={mode === '1p' && result?.won ? restartMatch : undefined}
        onRetry={restartMatch}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
