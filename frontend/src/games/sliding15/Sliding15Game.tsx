import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Footprints, RotateCcw, Trophy } from 'lucide-react';
import { DIFFICULTY_LABELS, type Difficulty, type DifficultyProgress } from '../../types/game';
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
  getSlideIndices,
  getSlidingMoveTarget,
  getSlidingSize,
  getSlidingStars,
  getTileRowGroup,
  isSolvableBoard,
  isSolvedBoard,
  shuffleBoard,
  slideTiles,
} from './engine';

interface Sliding15GameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedSlidingSession {
  level: number;
  tiles: number[];
  moves: number;
  elapsedSec: number;
}

const ROW_GRADIENTS = [
  'from-rose-500 to-orange-500 border-rose-200/70 text-white shadow-rose-900/25',
  'from-amber-400 to-yellow-500 border-amber-100/80 text-slate-950 shadow-amber-900/25',
  'from-emerald-500 to-teal-500 border-emerald-200/70 text-white shadow-emerald-900/25',
  'from-sky-500 to-indigo-500 border-sky-200/70 text-white shadow-sky-900/25',
  'from-violet-500 to-fuchsia-500 border-violet-200/70 text-white shadow-violet-900/25',
] as const;

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Sliding15Game({ difficulty, onBack }: Sliding15GameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const gameProgressMap = (
    progress as unknown as Record<string, Record<Difficulty, DifficultyProgress> | undefined>
  ).sliding15;
  const diffProgress = gameProgressMap?.[difficulty];
  const initialLevel = diffProgress?.level ?? 1;

  const size = getSlidingSize(difficulty);
  const target = getSlidingMoveTarget(difficulty);
  const sessionKey = buildSessionKey('sliding15' as never, difficulty);

  const [initialBoot] = useState<SavedSlidingSession>(() => {
    const saved = loadGameSession<SavedSlidingSession>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.tiles) &&
      saved.tiles.length === size * size &&
      isSolvableBoard(saved.tiles, size) &&
      !isSolvedBoard(saved.tiles, size)
    ) {
      return saved;
    }
    return {
      level: initialLevel,
      tiles: shuffleBoard(difficulty, initialLevel, 0),
      moves: 0,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [tiles, setTiles] = useState<number[]>(initialBoot.tiles);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [elapsedSec, setElapsedSec] = useState(initialBoot.elapsedSec);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; subtitle: string } | null>(null);

  const saltRef = useRef(0);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const isRunning = moves > 0 && pauseOverlay === 'none' && !result;

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  useEffect(() => {
    if (result || isSolvedBoard(tiles, size)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedSlidingSession>(sessionKey, {
        level,
        tiles,
        moves,
        elapsedSec,
      });
    }
  }, [elapsedSec, level, moves, result, sessionKey, size, tiles]);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      setLevel(nextLevel);
      setTiles(shuffleBoard(difficulty, nextLevel, saltRef.current));
      setMoves(0);
      setElapsedSec(0);
      setHoverIdx(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const correctCount = useMemo(() => {
    let ok = 0;
    for (let i = 0; i < tiles.length - 1; i += 1) {
      if (tiles[i] === i + 1) ok += 1;
    }
    return ok;
  }, [tiles]);

  const hoverSlideSet = useMemo(() => {
    if (hoverIdx === null || result || pauseOverlay !== 'none') return new Set<number>();
    const idxs = getSlideIndices(tiles, size, hoverIdx);
    return new Set<number>(idxs ?? []);
  }, [hoverIdx, pauseOverlay, result, size, tiles]);

  const handleTileClick = useCallback(
    (idx: number) => {
      if (result || pauseOverlay !== 'none') return;
      const res = slideTiles(tiles, size, idx);
      if (!res) {
        playFeel('error');
        return;
      }

      const nextMoves = moves + 1;
      setTiles(res.tiles);
      setMoves(nextMoves);
      setHoverIdx(null);

      if (res.solved) {
        const stars = getSlidingStars(nextMoves, difficulty);
        const score = Math.max(150, 1200 - nextMoves * 8 - elapsedSec * 2);
        completeLevel('sliding15' as never, difficulty, stars, score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Grade ${size}×${size} organizada em ${nextMoves} movimentos e ${formatClock(elapsedSec)}!`,
        });
      } else {
        try {
          audioEngine.playSlide();
        } catch {
          // Audio unavailable
        }
        playFeel(res.movedCount > 1 ? 'drop' : 'tap');
      }
    },
    [completeLevel, difficulty, elapsedSec, moves, pauseOverlay, result, size, tiles],
  );

  // Keyboard support (arrow keys / WASD slide the adjacent tile into the empty slot)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (result || pauseOverlay !== 'none') return;
      const blank = tiles.indexOf(0);
      const bRow = Math.floor(blank / size);
      const bCol = blank % size;
      let targetIdx = -1;
      if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && bRow < size - 1) {
        targetIdx = blank + size;
      } else if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && bRow > 0) {
        targetIdx = blank - size;
      } else if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && bCol < size - 1) {
        targetIdx = blank + 1;
      } else if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && bCol > 0) {
        targetIdx = blank - 1;
      }
      if (targetIdx !== -1) {
        e.preventDefault();
        handleTileClick(targetIdx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTileClick, pauseOverlay, result, size, tiles]);

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const progressPct = Math.round((correctCount / (size * size - 1)) * 100);
  const scorePreview = Math.max(0, 1200 - moves * 8 - elapsedSec * 2);

  return (
    <GameBackdrop backgroundUrl="/backgrounds/arrows-bg.webp">
      <GameHud
        title="Quebra-Cabeça 15"
        levelLabel={`Nível ${level} • ${size}×${size} • Meta ${target.par} mov`}
        difficulty={difficulty}
        difficultyLabelOverride={DIFFICULTY_LABELS[difficulty]}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2.5 overflow-x-hidden px-3 py-3 pb-safe">
        <section className="flex w-full min-w-0 flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Footprints className="h-3.5 w-3.5 shrink-0" />
                <span>Movs</span>
              </div>
              <div
                className={`font-mono text-base font-black ${
                  moves <= target.gold
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : moves <= target.par
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'milkfed-text-primary'
                }`}
              >
                {moves}
              </div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Tempo</span>
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">
                {formatClock(elapsedSec)}
              </div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>Meta</span>
              </div>
              <div className="font-mono text-base font-black text-[#FF6B00] dark:text-amber-400">
                {target.gold}/{target.par}
              </div>
            </div>
          </div>

          <div className="milkfed-muted h-2 w-full overflow-hidden rounded-full border">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        {/* Grade deslizável N×N */}
        <section className="flex min-h-0 w-full flex-1 items-center justify-center">
          <div
            ref={boardRef}
            onPointerLeave={() => setHoverIdx(null)}
            className="arcade-card-shadow aspect-square w-full max-w-[366px] rounded-3xl border-2 border-slate-700/80 bg-slate-900/95 p-2.5 shadow-2xl"
          >
            <div
              className="grid h-full w-full gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
              }}
            >
              {tiles.map((value, idx) => {
                if (value === 0) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      aria-hidden="true"
                      className="rounded-2xl border border-dashed border-slate-700/70 bg-slate-950/60"
                    />
                  );
                }
                const rowGroup = getTileRowGroup(value, size);
                const colorClass = ROW_GRADIENTS[rowGroup % ROW_GRADIENTS.length];
                const isInPlace = value === idx + 1;
                const isPreview = hoverSlideSet.has(idx);

                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Peça ${value}`}
                    onClick={() => handleTileClick(idx)}
                    onPointerEnter={() => setHoverIdx(idx)}
                    className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl border-2 border-b-4 bg-gradient-to-br font-mono font-black shadow-md transition-transform duration-100 select-none active:scale-95 ${colorClass} ${
                      size === 5 ? 'text-xl sm:text-2xl' : size === 4 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
                    } ${isPreview ? 'scale-[0.97] brightness-110' : ''} ${
                      isInPlace ? 'ring-2 ring-white/80' : ''
                    }`}
                  >
                    <span>{value}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="flex w-full max-w-[366px] flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="milkfed-card flex flex-1 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-[13px] font-bold">
              <span className="milkfed-text-secondary">No lugar:</span>
              <span className="milkfed-text-primary font-mono text-sm font-black">
                {correctCount}/{size * size - 1}
              </span>
            </div>

            <button
              type="button"
              onClick={() => startLevel(level, true)}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2 text-sm font-black shadow-xs transition-transform active:translate-y-0.5"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Embaralhar</span>
            </button>
          </div>
          <p className="milkfed-text-secondary text-center text-[13px] leading-snug font-semibold">
            Toque em qualquer peça da linha ou coluna do espaço vazio para deslizar em bloco
          </p>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Quebra-Cabeça 15"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title="Ordem Perfeita!"
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Movimentos', value: moves },
          { label: 'Meta 3★', value: target.gold },
          { label: 'Tempo', value: formatClock(elapsedSec) },
          { label: 'Pontuação', value: scorePreview },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level, true)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
