import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Trophy,
  Undo2,
} from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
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
  applyMove2048,
  cloneBoard2048,
  createInitialBoard2048,
  get2048Config,
  getMaxTile2048,
  hasMoves2048,
  type Board2048,
  type Direction2048,
} from './engine';

interface Game2048Props {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedSession2048 {
  level: number;
  board: Board2048;
  score: number;
  moves: number;
  undoSnapshot: { board: Board2048; score: number; moves: number } | null;
}

const TILE_STYLES: Record<number, { bg: string; text: string; ring?: string }> = {
  2: { bg: 'bg-[#EEE4DA] dark:bg-slate-200', text: 'text-[#3B322C]' },
  4: { bg: 'bg-[#EDE0C8] dark:bg-amber-100', text: 'text-[#3B322C]' },
  8: { bg: 'bg-[#F59E0B]', text: 'text-white' },
  16: { bg: 'bg-[#F97316]', text: 'text-white' },
  32: { bg: 'bg-[#EF4444]', text: 'text-white' },
  64: { bg: 'bg-[#DC2626]', text: 'text-white' },
  128: { bg: 'bg-[#EAB308]', text: 'text-slate-950', ring: 'ring-2 ring-yellow-300/80' },
  256: { bg: 'bg-[#CA8A04]', text: 'text-white', ring: 'ring-2 ring-amber-300/90' },
  512: { bg: 'bg-[#10B981]', text: 'text-white', ring: 'ring-2 ring-emerald-300/90' },
  1024: { bg: 'bg-[#0284C7]', text: 'text-white', ring: 'ring-2 ring-sky-300/90' },
  2048: {
    bg: 'bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500',
    text: 'text-white',
    ring: 'ring-2 ring-yellow-200 shadow-lg shadow-amber-500/40',
  },
  4096: {
    bg: 'bg-gradient-to-br from-fuchsia-500 via-violet-600 to-indigo-600',
    text: 'text-white',
    ring: 'ring-2 ring-fuchsia-200 shadow-lg shadow-violet-500/50',
  },
};

function getTileStyle(val: number) {
  return (
    TILE_STYLES[val] ?? {
      bg: 'bg-gradient-to-br from-purple-700 to-slate-950',
      text: 'text-amber-300',
      ring: 'ring-2 ring-amber-300',
    }
  );
}

function getTileFontClass(val: number): string {
  if (val >= 1024) return 'text-xl sm:text-2xl';
  if (val >= 128) return 'text-2xl sm:text-3xl';
  return 'text-3xl sm:text-4xl';
}

export function Game2048({ difficulty, onBack }: Game2048Props) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const diffProgress = progress.game2048[difficulty];
  const initialLevel = diffProgress.level;
  const sessionKey = buildSessionKey('game2048', difficulty);
  const config = get2048Config(difficulty);

  const [initialBoot] = useState<SavedSession2048>(() => {
    const saved = loadGameSession<SavedSession2048>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.board) &&
      saved.board.length === 4 &&
      getMaxTile2048(saved.board) < config.target &&
      hasMoves2048(saved.board)
    ) {
      return saved;
    }
    const fresh = createInitialBoard2048(difficulty, initialLevel);
    return {
      level: initialLevel,
      board: fresh.board,
      score: 0,
      moves: 0,
      undoSnapshot: null,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [board, setBoard] = useState<Board2048>(initialBoot.board);
  const [score, setScore] = useState(initialBoot.score);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [undoSnapshot, setUndoSnapshot] = useState(initialBoot.undoSnapshot);
  const [mergedKeys, setMergedKeys] = useState<Set<string>>(() => new Set());
  const [spawnedKey, setSpawnedKey] = useState<string | null>(null);
  const [animTick, setAnimTick] = useState(0);
  const [showDpad, setShowDpad] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const saltRef = useRef(0);

  const bestScore = Math.max(diffProgress.bestScore, score);
  const maxTile = getMaxTile2048(board);

  useEffect(() => {
    if (result || maxTile >= config.target || !hasMoves2048(board)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedSession2048>(sessionKey, {
        level,
        board,
        score,
        moves,
        undoSnapshot,
      });
    }
  }, [board, config.target, level, maxTile, moves, result, score, sessionKey, undoSnapshot]);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      const fresh = createInitialBoard2048(difficulty, nextLevel, saltRef.current);
      setLevel(nextLevel);
      setBoard(fresh.board);
      setScore(0);
      setMoves(0);
      setUndoSnapshot(null);
      setMergedKeys(new Set());
      setSpawnedKey(null);
      setAnimTick((t) => t + 1);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleMove = useCallback(
    (direction: Direction2048) => {
      if (result || pauseOverlay !== 'none') return;
      const outcome = applyMove2048(board, direction, difficulty);
      if (!outcome.moved) {
        playFeel('error');
        return;
      }

      setUndoSnapshot({ board: cloneBoard2048(board), score, moves });
      const nextScore = score + outcome.scoreGained;
      const nextMoves = moves + 1;

      setBoard(outcome.board);
      setScore(nextScore);
      setMoves(nextMoves);
      setMergedKeys(new Set(outcome.mergedCoords.map((p) => `${p.row},${p.col}`)));
      setSpawnedKey(outcome.spawnedPos ? `${outcome.spawnedPos.row},${outcome.spawnedPos.col}` : null);
      setAnimTick((t) => t + 1);

      if (outcome.mergedCoords.length >= 2 || outcome.scoreGained >= 128) {
        playFeel('combo');
      } else if (outcome.mergedCoords.length > 0) {
        playFeel('drop');
      } else {
        playFeel('tap');
      }

      if (outcome.won) {
        const stars = undoSnapshot ? 2 : 3;
        completeLevel('game2048', difficulty, stars, nextScore);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Você alcançou a peça ${config.target} em ${nextMoves} jogadas!`,
        });
      } else if (outcome.gameOver) {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          subtitle: `Sem movimentos restantes! Maior peça atingida: ${outcome.maxTile}.`,
        });
      }
    },
    [
      board,
      completeLevel,
      config.target,
      difficulty,
      moves,
      pauseOverlay,
      recordDefeat,
      result,
      score,
      undoSnapshot,
    ],
  );

  const handleUndo = useCallback(() => {
    if (!undoSnapshot || result || pauseOverlay !== 'none') return;
    playFeel('tap');
    setBoard(undoSnapshot.board);
    setScore(undoSnapshot.score);
    setMoves(undoSnapshot.moves);
    setUndoSnapshot(null);
    setMergedKeys(new Set());
    setSpawnedKey(null);
  }, [pauseOverlay, result, undoSnapshot]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (result || pauseOverlay !== 'none') return;
      const key = event.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        event.preventDefault();
        handleMove('up');
      } else if (key === 'arrowdown' || key === 's') {
        event.preventDefault();
        handleMove('down');
      } else if (key === 'arrowleft' || key === 'a') {
        event.preventDefault();
        handleMove('left');
      } else if (key === 'arrowright' || key === 'd') {
        event.preventDefault();
        handleMove('right');
      } else if (key === 'z' || key === 'backspace') {
        event.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleUndo, pauseOverlay, result]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (result || pauseOverlay !== 'none') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.hypot(dx, dy) < 26) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleMove(dx > 0 ? 'right' : 'left');
    } else {
      handleMove(dy > 0 ? 'down' : 'up');
    }
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const targetProgressPct = Math.min(100, Math.round((Math.log2(Math.max(2, maxTile)) / Math.log2(config.target)) * 100));

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <GameHud
        title="2048"
        levelLabel={`Nível ${level} • ${config.label}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('game2048', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2.5 px-3 py-3 pb-safe">
        {/* Placar + Recorde + Meta */}
        <section className="grid w-full grid-cols-3 gap-2">
          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase tracking-wide">
              Pontos
            </div>
            <div className="milkfed-text-primary font-mono text-lg font-black">{score}</div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase tracking-wide">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>Recorde</span>
            </div>
            <div className="milkfed-text-primary font-mono text-lg font-black">{bestScore}</div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase tracking-wide">
              Meta
            </div>
            <div className="font-mono text-lg font-black text-[#FF6B00] dark:text-amber-400">
              {config.target}
            </div>
          </div>
        </section>

        {/* Barra de progresso até a peça meta */}
        <div className="w-full px-0.5">
          <div className="milkfed-text-secondary mb-1 flex items-center justify-between text-[13px] font-bold">
            <span>Maior peça: <strong className="milkfed-text-primary font-mono">{maxTile}</strong></span>
            <span>{moves} jogadas</span>
          </div>
          <div className="milkfed-muted h-2 w-full overflow-hidden rounded-full border">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-all duration-300"
              style={{ width: `${targetProgressPct}%` }}
            />
          </div>
        </div>

        {/* Tabuleiro 4×4 com suporte a Swipe */}
        <div
          role="application"
          aria-label="Tabuleiro 2048"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          className="arcade-card-shadow aspect-square w-full max-w-[360px] touch-none rounded-3xl border-2 border-[#B9A899] bg-[#BBADA0] p-2.5 sm:p-3 dark:border-slate-700 dark:bg-slate-800/95"
        >
          <div className="grid h-full w-full grid-cols-4 grid-rows-4 gap-2 sm:gap-2.5">
            {board.map((row, rIdx) =>
              row.map((val, cIdx) => {
                const cellKey = `${rIdx},${cIdx}`;
                const isMerged = mergedKeys.has(cellKey);
                const isSpawned = spawnedKey === cellKey;
                const style = val > 0 ? getTileStyle(val) : null;

                return (
                  <div
                    key={cellKey}
                    className="relative flex items-center justify-center rounded-2xl bg-[#CDC1B4]/85 dark:bg-slate-900/70"
                  >
                    {val > 0 && style && (
                      <motion.div
                        key={`${cellKey}-${val}-${isMerged || isSpawned ? animTick : 's'}`}
                        initial={
                          isSpawned
                            ? { scale: 0.35, opacity: 0 }
                            : isMerged
                              ? { scale: 0.85 }
                              : false
                        }
                        animate={
                          isMerged
                            ? { scale: [1, 1.18, 1], opacity: 1 }
                            : { scale: 1, opacity: 1 }
                        }
                        transition={{
                          type: 'spring',
                          stiffness: 460,
                          damping: 22,
                          duration: 0.18,
                        }}
                        className={`flex h-full w-full items-center justify-center rounded-2xl font-mono font-black shadow-sm select-none ${style.bg} ${style.text} ${style.ring ?? ''} ${getTileFontClass(val)}`}
                      >
                        {val}
                      </motion.div>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {/* Barra de ações: Desfazer 1 jogada + D-pad tátil opcional */}
        <section className="flex w-full max-w-[360px] flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!undoSnapshot}
              onClick={handleUndo}
              className="milkfed-elevated milkfed-text-primary flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-3 py-2 text-sm font-black shadow-xs transition-transform active:translate-y-0.5 disabled:opacity-45"
            >
              <Undo2 className="h-4 w-4" />
              <span>Desfazer (1)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playFeel('tap');
                setShowDpad((v) => !v);
              }}
              className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-3 py-2 text-sm font-black shadow-xs transition-transform active:translate-y-0.5 ${
                showDpad
                  ? 'border-indigo-400 bg-indigo-600 text-white'
                  : 'milkfed-elevated milkfed-text-primary'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
              <span>{showDpad ? 'Ocultar Setas' : 'Botões Direção'}</span>
            </button>
          </div>

          {showDpad ? (
            <div className="mx-auto grid w-44 grid-cols-3 gap-1.5">
              <div />
              <button
                type="button"
                aria-label="Mover para cima"
                onClick={() => handleMove('up')}
                className="milkfed-elevated milkfed-text-primary flex h-11 items-center justify-center rounded-xl border border-b-2 active:scale-95"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Mover para esquerda"
                onClick={() => handleMove('left')}
                className="milkfed-elevated milkfed-text-primary flex h-11 items-center justify-center rounded-xl border border-b-2 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Mover para baixo"
                onClick={() => handleMove('down')}
                className="milkfed-elevated milkfed-text-primary flex h-11 items-center justify-center rounded-xl border border-b-2 active:scale-95"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Mover para direita"
                onClick={() => handleMove('right')}
                className="milkfed-elevated milkfed-text-primary flex h-11 items-center justify-center rounded-xl border border-b-2 active:scale-95"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <p className="milkfed-text-secondary text-center text-[13px] leading-snug font-semibold">
              Deslize no tabuleiro ou use as setas / WASD para fundir números iguais.
            </p>
          )}
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="2048"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? `${config.target} Conquistado!` : 'Fim de Jogo'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Pontuação', value: score },
          { label: 'Maior Peça', value: maxTile },
          { label: 'Jogadas', value: moves },
          { label: 'Recorde', value: bestScore },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level, true)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
