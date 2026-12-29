import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Bell,
  Camera,
  Compass,
  Crown,
  Diamond,
  Feather,
  Flame,
  Flower2,
  Gem,
  Heart,
  KeyRound,
  Leaf,
  Moon,
  Music,
  Rocket,
  RotateCcw,
  Star,
  Sun,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty, type GameId } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import { audioEngine } from '../../utils/audio';
import { playFeel } from '../shared/gameFeel';
import {
  computeMemoryStars,
  createMemoryGame,
  flipMemoryCard,
  getMemoryComboMultiplier,
  getMemoryWinner,
  isMemoryWon,
  resolveMemoryMismatch,
  type MemoryMode,
  type MemoryState,
} from './engine';

interface MemoryGameProps {
  difficulty: Difficulty;
  mode: MemoryMode;
  onBack: () => void;
}

interface MemoryIconDef {
  name: string;
  Icon: LucideIcon;
  bgClass: string;
  borderClass: string;
  iconClass: string;
}

// 18 ícones vetoriais distintos de alto contraste para até 6×6 (18 pares)
const MEMORY_ICONS: readonly MemoryIconDef[] = [
  { name: 'Coração', Icon: Heart, bgClass: 'bg-rose-100 dark:bg-rose-950/80', borderClass: 'border-rose-400', iconClass: 'text-rose-600 dark:text-rose-300' },
  { name: 'Estrela', Icon: Star, bgClass: 'bg-amber-100 dark:bg-amber-950/80', borderClass: 'border-amber-400', iconClass: 'text-amber-600 dark:text-amber-300' },
  { name: 'Foguete', Icon: Rocket, bgClass: 'bg-sky-100 dark:bg-sky-950/80', borderClass: 'border-sky-400', iconClass: 'text-sky-600 dark:text-sky-300' },
  { name: 'Coroa', Icon: Crown, bgClass: 'bg-yellow-100 dark:bg-yellow-950/80', borderClass: 'border-yellow-500', iconClass: 'text-yellow-700 dark:text-yellow-300' },
  { name: 'Chama', Icon: Flame, bgClass: 'bg-orange-100 dark:bg-orange-950/80', borderClass: 'border-orange-400', iconClass: 'text-orange-600 dark:text-orange-300' },
  { name: 'Folha', Icon: Leaf, bgClass: 'bg-emerald-100 dark:bg-emerald-950/80', borderClass: 'border-emerald-400', iconClass: 'text-emerald-600 dark:text-emerald-300' },
  { name: 'Lua', Icon: Moon, bgClass: 'bg-indigo-100 dark:bg-indigo-950/80', borderClass: 'border-indigo-400', iconClass: 'text-indigo-600 dark:text-indigo-300' },
  { name: 'Sol', Icon: Sun, bgClass: 'bg-amber-50 dark:bg-amber-900/70', borderClass: 'border-amber-500', iconClass: 'text-amber-600 dark:text-yellow-300' },
  { name: 'Música', Icon: Music, bgClass: 'bg-fuchsia-100 dark:bg-fuchsia-950/80', borderClass: 'border-fuchsia-400', iconClass: 'text-fuchsia-600 dark:text-fuchsia-300' },
  { name: 'Gema', Icon: Gem, bgClass: 'bg-cyan-100 dark:bg-cyan-950/80', borderClass: 'border-cyan-400', iconClass: 'text-cyan-700 dark:text-cyan-300' },
  { name: 'Âncora', Icon: Anchor, bgClass: 'bg-slate-200 dark:bg-slate-800', borderClass: 'border-slate-500', iconClass: 'text-slate-700 dark:text-slate-200' },
  { name: 'Sino', Icon: Bell, bgClass: 'bg-lime-100 dark:bg-lime-950/80', borderClass: 'border-lime-500', iconClass: 'text-lime-700 dark:text-lime-300' },
  { name: 'Câmera', Icon: Camera, bgClass: 'bg-teal-100 dark:bg-teal-950/80', borderClass: 'border-teal-400', iconClass: 'text-teal-700 dark:text-teal-300' },
  { name: 'Bússola', Icon: Compass, bgClass: 'bg-blue-100 dark:bg-blue-950/80', borderClass: 'border-blue-400', iconClass: 'text-blue-700 dark:text-blue-300' },
  { name: 'Diamante', Icon: Diamond, bgClass: 'bg-violet-100 dark:bg-violet-950/80', borderClass: 'border-violet-400', iconClass: 'text-violet-700 dark:text-violet-300' },
  { name: 'Pena', Icon: Feather, bgClass: 'bg-pink-100 dark:bg-pink-950/80', borderClass: 'border-pink-400', iconClass: 'text-pink-600 dark:text-pink-300' },
  { name: 'Flor', Icon: Flower2, bgClass: 'bg-purple-100 dark:bg-purple-950/80', borderClass: 'border-purple-400', iconClass: 'text-purple-600 dark:text-purple-300' },
  { name: 'Chave', Icon: KeyRound, bgClass: 'bg-stone-200 dark:bg-stone-800', borderClass: 'border-stone-500', iconClass: 'text-stone-700 dark:text-stone-200' },
] as const;

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

export function MemoryGame({ difficulty, mode, onBack }: MemoryGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'memory', difficulty);
  const sessionKey = buildSessionKey('memory' as GameId, mode === '2p' ? '2p' : difficulty);

  const [gameState, setGameState] = useState<MemoryState>(() => {
    const saved = loadGameSession<MemoryState>(sessionKey);
    if (
      saved &&
      saved.mode === mode &&
      saved.difficulty === difficulty &&
      Array.isArray(saved.cards) &&
      saved.cards.length === saved.cols * saved.rows &&
      !isMemoryWon(saved)
    ) {
      return {
        ...saved,
        flippedIndices: [],
        phase: 'playing',
      };
    }
    return createMemoryGame(difficulty, mode, initialLevel);
  });

  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);
  const [boardBounds, setBoardBounds] = useState({ width: 356, height: 460 });

  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const mismatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  useEffect(() => {
    const el = boardWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setBoardBounds({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Cronômetro simples em segundos apenas enquanto a partida está ativa
  useEffect(() => {
    if (result || pauseOverlay !== 'none' || isMemoryWon(gameState)) return;
    const id = window.setInterval(() => {
      setGameState((curr) => (curr.phase === 'won' ? curr : { ...curr, elapsedSec: curr.elapsedSec + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState.phase, pauseOverlay, result]);

  useEffect(() => {
    if (result || isMemoryWon(gameState)) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<MemoryState>(sessionKey, gameState);
  }, [gameState, result, sessionKey]);

  // Fecha automaticamente pares errados após pequeno delay
  useEffect(() => {
    if (gameState.phase !== 'mismatch' || pauseOverlay !== 'none') return;
    mismatchTimerRef.current = window.setTimeout(() => {
      setGameState((curr) => resolveMemoryMismatch(curr));
    }, 760);
    return () => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = null;
      }
    };
  }, [gameState.phase, pauseOverlay]);

  const finishVictory = useCallback(
    (finalState: MemoryState) => {
      clearGameSession(sessionKey);
      if (finalState.mode === '2p') {
        const winner = getMemoryWinner(finalState);
        playFeel('victory');
        setResult({
          won: true,
          stars: 2,
          title: winner === 'draw' ? 'Empate Épico!' : `Jogador ${winner} Venceu!`,
          subtitle: `Placar final: J1 ${finalState.scores2p[0]} × ${finalState.scores2p[1]} J2 em ${finalState.moves} jogadas.`,
        });
        return;
      }

      const stars = computeMemoryStars(finalState);
      completeLevel('memory' as GameId, difficulty, stars, finalState.score);
      playFeel('victory');
      setResult({
        won: true,
        stars,
        title: 'Memória Afiada!',
        subtitle: `Todos os ${finalState.totalPairs} pares encontrados em ${finalState.moves} jogadas.`,
      });
    },
    [completeLevel, difficulty, sessionKey],
  );

  const handleCardPress = useCallback(
    (index: number) => {
      if (result || pauseOverlay !== 'none' || gameState.phase !== 'playing') return;
      const outcome = flipMemoryCard(gameState, index);
      if (outcome.result === 'ignored') return;

      setGameState(outcome.state);

      if (outcome.result === 'flipped') {
        audioEngine.playCardFlip();
      } else if (outcome.result === 'match') {
        playFeel('combo');
      } else if (outcome.result === 'mismatch') {
        playFeel('error');
      } else if (outcome.result === 'won') {
        finishVictory(outcome.state);
      }
    },
    [finishVictory, gameState, pauseOverlay, result],
  );

  const resetGame = useCallback(
    (nextLevel: number) => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = null;
      }
      clearGameSession(sessionKey);
      setGameState(createMemoryGame(difficulty, mode, nextLevel));
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, mode, sessionKey],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      title: 'Partida Encerrada',
      subtitle: 'Você pode tentar novamente quando quiser!',
    });
  }, [recordDefeat, sessionKey]);

  const gapPx = gameState.cols >= 6 ? 5 : 8;
  const maxCardW = Math.floor((boardBounds.width - gapPx * (gameState.cols - 1) - 8) / gameState.cols);
  const maxCardH = Math.floor((boardBounds.height - gapPx * (gameState.rows - 1) - 8) / gameState.rows);
  const cardSize = Math.max(44, Math.min(112, maxCardW, maxCardH));
  const boardWidth = cardSize * gameState.cols + gapPx * (gameState.cols - 1);

  const multiplier = useMemo(() => getMemoryComboMultiplier(gameState.combo), [gameState.combo]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/colorsort-bg.webp"
      overlayClassName="bg-slate-950/25 dark:bg-slate-950/55"
    >
      <GameHud
        title="Jogo da Memória"
        levelLabel={
          mode === '2p'
            ? `2P Local • ${gameState.cols}×${gameState.rows} (${gameState.totalPairs} pares)`
            : `Nível ${gameState.level} • ${gameState.cols}×${gameState.rows} (${gameState.totalPairs} pares)`
        }
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('memory' as GameId, difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetGame(gameState.level)}
      />

      {/* Painel compacto de placar/turno */}
      <section className="mx-auto w-full max-w-2xl shrink-0 overflow-x-hidden px-3 pt-2">
        {mode === '2p' ? (
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`milkfed-card flex min-w-0 items-center justify-between rounded-2xl border px-3 py-2 transition-all ${
                gameState.currentPlayer === 1
                  ? 'border-emerald-500 ring-2 ring-emerald-400/70'
                  : 'opacity-75'
              }`}
            >
              <div className="min-w-0">
                <p className="milkfed-text-secondary text-[13px] font-bold">Jogador 1</p>
                <p className="milkfed-text-primary font-mono text-xl font-black tabular-nums">{gameState.scores2p[0]}</p>
              </div>
              {gameState.currentPlayer === 1 && (
                <span className="shrink-0 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[13px] font-black text-white">
                  Sua vez
                </span>
              )}
            </div>
            <div
              className={`milkfed-card flex min-w-0 items-center justify-between rounded-2xl border px-3 py-2 transition-all ${
                gameState.currentPlayer === 2
                  ? 'border-sky-500 ring-2 ring-sky-400/70'
                  : 'opacity-75'
              }`}
            >
              <div className="min-w-0">
                <p className="milkfed-text-secondary text-[13px] font-bold">Jogador 2</p>
                <p className="milkfed-text-primary font-mono text-xl font-black tabular-nums">{gameState.scores2p[1]}</p>
              </div>
              {gameState.currentPlayer === 2 && (
                <span className="shrink-0 rounded-full bg-sky-500 px-2.5 py-0.5 text-[13px] font-black text-white">
                  Sua vez
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="milkfed-card flex min-w-0 items-center justify-between gap-2 rounded-2xl border px-3 py-2">
            <div className="flex min-w-0 items-center gap-3 text-sm font-extrabold">
              <span className="milkfed-text-primary whitespace-nowrap">
                Pares: <strong className="font-mono font-black tabular-nums">{gameState.matches}/{gameState.totalPairs}</strong>
              </span>
              <span className="milkfed-text-secondary whitespace-nowrap">
                Jog.: <strong className="milkfed-text-primary font-mono font-black tabular-nums">{gameState.moves}</strong>
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {gameState.combo >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 font-mono text-sm font-black tabular-nums text-slate-950">
                  <Zap className="h-3.5 w-3.5" />
                  <span>×{multiplier}</span>
                </span>
              )}
              <span className="rounded-xl bg-indigo-600 px-2.5 py-0.5 font-mono text-sm font-black tabular-nums text-white sm:text-base">
                {gameState.score} pts
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Grade central responsiva com flip 3D */}
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 items-center justify-center overflow-x-hidden px-2 py-2 sm:px-4">
        <div
          ref={boardWrapRef}
          className="flex h-full w-full items-center justify-center"
        >
          <div
            style={{
              width: `${boardWidth}px`,
              gridTemplateColumns: `repeat(${gameState.cols}, minmax(0, 1fr))`,
              gap: `${gapPx}px`,
            }}
            className="grid max-w-full"
          >
            {gameState.cards.map((card, index) => {
              const isFlipped = card.matched || gameState.flippedIndices.includes(index);
              const isMismatch =
                gameState.phase === 'mismatch' && gameState.flippedIndices.includes(index);
              const iconDef = MEMORY_ICONS[card.iconId % MEMORY_ICONS.length];
              const CardIcon = iconDef.Icon;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleCardPress(index)}
                  disabled={card.matched || pauseOverlay !== 'none' || Boolean(result)}
                  aria-label={isFlipped ? `Carta ${iconDef.name}` : `Carta virada ${index + 1}`}
                  style={{
                    height: `${cardSize}px`,
                    perspective: '700px',
                  }}
                  className="group relative min-w-0 cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.97] disabled:cursor-default sm:rounded-2xl"
                >
                  <div
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className="relative h-full w-full"
                  >
                    {/* Verso da carta */}
                    <div
                      style={{ backfaceVisibility: 'hidden' }}
                      className="absolute inset-0 flex items-center justify-center rounded-xl border-2 border-indigo-300/80 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 shadow-md sm:rounded-2xl"
                    >
                      <div className="flex h-[70%] w-[70%] items-center justify-center rounded-lg border border-white/30 bg-white/10">
                        <span className="h-3 w-3 rounded-full bg-amber-300/90 shadow-xs sm:h-4 sm:w-4" />
                      </div>
                    </div>

                    {/* Frente da carta */}
                    <div
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                      }}
                      className={`absolute inset-0 flex items-center justify-center rounded-xl border-2 shadow-md transition-all sm:rounded-2xl ${iconDef.bgClass} ${
                        isMismatch
                          ? 'border-rose-500 ring-2 ring-rose-400'
                          : card.matched
                            ? 'border-emerald-500 opacity-90 ring-2 ring-emerald-400/60'
                            : iconDef.borderClass
                      }`}
                    >
                      <CardIcon
                        className={`${iconDef.iconClass} ${
                          gameState.cols >= 6 ? 'h-6 w-6 sm:h-8 sm:w-8' : 'h-7 w-7 sm:h-10 sm:w-10'
                        }`}
                        strokeWidth={2.4}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Rodapé compacto */}
      <footer className="pb-safe mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-2 overflow-x-hidden px-3 pt-1">
        <div className="milkfed-card milkfed-text-secondary flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-2xl border px-3 text-[13px] font-extrabold sm:text-sm">
          <span className="truncate font-mono tabular-nums">
            {mode === '2p'
              ? 'Acerte um par para ganhar turno extra'
              : `Tempo: ${gameState.elapsedSec}s • Melhor: ×${getMemoryComboMultiplier(gameState.bestCombo)}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => resetGame(gameState.level)}
          className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-4 text-sm font-black shadow-xs active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Novo Jogo</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Jogo da Memória"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(gameState.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={
          mode === '2p'
            ? [
                { label: 'Jogador 1', value: `${gameState.scores2p[0]} pares` },
                { label: 'Jogador 2', value: `${gameState.scores2p[1]} pares` },
              ]
            : [
                { label: 'Jogadas', value: gameState.moves },
                { label: 'Pontuação', value: gameState.score },
              ]
        }
        onNextLevel={mode === '1p' ? () => resetGame(gameState.level + 1) : undefined}
        onRetry={() => resetGame(gameState.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
