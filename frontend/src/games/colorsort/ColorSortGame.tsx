import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, Plus, RotateCcw } from 'lucide-react';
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
  applyPour,
  canPour,
  findNextColorSortMove,
  generateColorSortLevel,
  isColorSortSolved,
  isTubeComplete,
  SORT_COLORS,
  TUBE_CAPACITY,
  type Tube,
} from './engine';

interface ColorSortGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface ColorSortSavedSession {
  level: number;
  tubes: Tube[];
  extraTubeUsed: boolean;
  moves: number;
}

export function ColorSortGame({ difficulty, onBack }: ColorSortGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.colorsort[difficulty].level;
  const sessionKey = buildSessionKey('colorsort', difficulty);

  const [initialBoot] = useState<ColorSortSavedSession>(() => {
    const saved = loadGameSession<ColorSortSavedSession>(sessionKey);
    if (saved && Array.isArray(saved.tubes) && !isColorSortSolved(saved.tubes)) {
      return saved;
    }
    const gen = generateColorSortLevel(difficulty, initialLevel);
    return {
      level: initialLevel,
      tubes: gen.tubes,
      extraTubeUsed: false,
      moves: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [tubes, setTubes] = useState<Tube[]>(initialBoot.tubes);
  const [undoStack, setUndoStack] = useState<Tube[][]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [extraTubeUsed, setExtraTubeUsed] = useState(initialBoot.extraTubeUsed);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    if (result || isColorSortSolved(tubes)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<ColorSortSavedSession>(sessionKey, {
        level,
        tubes,
        extraTubeUsed,
        moves,
      });
    }
  }, [extraTubeUsed, level, moves, result, sessionKey, tubes]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateColorSortLevel(difficulty, nextLevel);
      setLevel(nextLevel);
      setTubes(gen.tubes);
      setUndoStack([]);
      setSelectedIdx(null);
      setHintMove(null);
      setExtraTubeUsed(false);
      setMoves(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleTubeClick = (idx: number) => {
    if (result || pauseOverlay !== 'none') return;

    if (selectedIdx === null) {
      if (tubes[idx].length === 0) return;
      audioEngine.playTap();
      setSelectedIdx(idx);
      setHintMove(null);
      return;
    }

    if (selectedIdx === idx) {
      audioEngine.playTap();
      setSelectedIdx(null);
      return;
    }

    const poured = applyPour(tubes, selectedIdx, idx);
    if (!poured) {
      if (tubes[idx].length > 0) {
        audioEngine.playTap();
        setSelectedIdx(idx);
      } else {
        audioEngine.playError();
        setSelectedIdx(null);
      }
      return;
    }

    audioEngine.playPour();
    triggerHaptic(14);
    setUndoStack((prev) => [...prev.slice(-39), tubes.map((t) => [...t])]);
    setTubes(poured.tubes);
    setMoves((m) => m + 1);
    setSelectedIdx(null);
    setHintMove(null);

    if (isColorSortSolved(poured.tubes)) {
      const stars = extraTubeUsed ? 2 : 3;
      completeLevel('colorsort', difficulty, stars, Math.max(100, 900 - moves * 10));
      audioEngine.playVictory();
      triggerHaptic([20, 40, 25]);
      setResult({
        won: true,
        stars,
        subtitle: `Todos os tubos foram separados em ${moves + 1} jogadas!`,
      });
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || result) return;
    audioEngine.playTap();
    setTubes(undoStack[undoStack.length - 1]);
    setUndoStack((prev) => prev.slice(0, -1));
    setSelectedIdx(null);
  };

  const handleAddTube = () => {
    if (extraTubeUsed || result) return;
    audioEngine.playHint();
    setUndoStack((prev) => [...prev.slice(-39), tubes.map((t) => [...t])]);
    setTubes((prev) => [...prev, []]);
    setExtraTubeUsed(true);
    setSelectedIdx(null);
  };

  const handleHint = () => {
    if (result) return;
    const suggestion = findNextColorSortMove(tubes);
    if (!suggestion) {
      audioEngine.playError();
      return;
    }
    audioEngine.playHint();
    setHintMove(suggestion);
    setSelectedIdx(suggestion.from);
  };

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou o laboratório — contou como derrota.',
    });
  };

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/colorsort-bg.webp"
      overlayClassName="bg-[#F5EFEB]/55 dark:bg-slate-950/70"
    >
      <GameHud
        title="Ordene as Cores"
        levelLabel={`Nível ${level} • ${moves} jogadas`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('colorsort', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => startLevel(level)}
      />

      {/* Área dos vidrinhos de tubo de ensaio */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-3">
        <div
          data-colorsort-tubes="true"
          className="flex flex-wrap items-end justify-center gap-x-3.5 gap-y-5"
        >
          {tubes.map((tube, idx) => {
            const selected = selectedIdx === idx;
            const isValidDest =
              selectedIdx !== null && selectedIdx !== idx && canPour(tubes[selectedIdx], tube);
            const complete = isTubeComplete(tube);
            const isHintTarget = hintMove?.from === idx || hintMove?.to === idx;

            return (
              <motion.button
                key={idx}
                type="button"
                data-colorsort-tube={idx}
                onClick={() => handleTubeClick(idx)}
                animate={{ y: selected ? -16 : 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                className={`relative flex h-40 w-13 flex-col-reverse overflow-hidden rounded-b-full border-4 p-1 backdrop-blur-xs transition-shadow sm:h-44 sm:w-14 ${
                  selected
                    ? 'border-[#FF6B00] bg-white/80 shadow-[0_12px_25px_rgba(255,107,0,0.35)] dark:bg-slate-800/80'
                    : isHintTarget
                      ? 'border-amber-400 bg-white/75 ring-4 ring-amber-300/60 dark:bg-slate-800/75'
                      : isValidDest
                        ? 'border-emerald-500 bg-white/75 ring-2 ring-emerald-400/50 dark:bg-slate-800/75'
                        : complete
                          ? 'border-emerald-400 bg-white/75 dark:bg-slate-800/75'
                          : 'border-slate-300/90 bg-white/65 dark:border-slate-600 dark:bg-slate-800/65'
                }`}
              >
                {/* Reflexo de vidro */}
                <div className="pointer-events-none absolute top-2 bottom-3 left-1.5 z-10 w-1 rounded-full bg-white/45" />

                {Array.from({ length: TUBE_CAPACITY }).map((_, slotIdx) => {
                  const colorId = tube[slotIdx];
                  if (colorId === undefined) {
                    return <div key={slotIdx} className="h-1/4 w-full" />;
                  }
                  const meta = SORT_COLORS[colorId] ?? SORT_COLORS[0];
                  return (
                    <div
                      key={slotIdx}
                      style={{ backgroundColor: meta.hex }}
                      className={`h-1/4 w-full border-t border-white/25 ${
                        slotIdx === 0 ? 'rounded-b-full' : ''
                      } ${slotIdx === tube.length - 1 ? 'rounded-t-md' : ''}`}
                    >
                      <div
                        style={{ backgroundColor: meta.highlight }}
                        className="h-1.5 w-full opacity-45"
                      />
                    </div>
                  );
                })}
              </motion.button>
            );
          })}
        </div>
      </main>

      {/* Controles inferiores */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 gap-2 px-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoStack.length === 0}
          className="milkfed-elevated flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleAddTube}
          disabled={extraTubeUsed}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-2 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-40"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>+1 Tubo</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-violet-600 px-3 py-2 text-sm font-extrabold text-white shadow-md active:scale-95"
        >
          <Lightbulb className="h-4.5 w-4.5" />
          <span>Dica</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Ordene as Cores"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Cores Ordenadas!' : 'Partida Encerrada'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[{ label: 'Jogadas', value: moves + (result?.won ? 1 : 0) }]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
