import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Lightbulb, Sparkles } from 'lucide-react';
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
import { inBounds, type GridPos } from '../shared/gridEngine';
import {
  generateWordSearch,
  getLineCells,
  getWordSearchConfig,
  matchWordSelection,
  snapEndToValidLine,
  type PlacedWord,
  type WordSearchPuzzle,
} from './engine';
import { WORDSEARCH_THEMES } from './themesPtBr';

interface WordSearchGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface FoundWordVisual {
  id: string;
  start: GridPos;
  end: GridPos;
  colorIndex: number;
}

interface WordSearchSavedSession {
  level: number;
  puzzle: WordSearchPuzzle;
  foundWords: FoundWordVisual[];
  hintsLeft: number;
  elapsedSec: number;
}

const RIBBON_PALETTE = [
  { stroke: 'rgba(16, 185, 129, 0.42)', chip: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800' },
  { stroke: 'rgba(56, 189, 248, 0.44)', chip: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800' },
  { stroke: 'rgba(251, 146, 60, 0.45)', chip: 'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-800' },
  { stroke: 'rgba(167, 139, 250, 0.45)', chip: 'bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-800' },
  { stroke: 'rgba(244, 114, 182, 0.44)', chip: 'bg-pink-100 text-pink-900 border-pink-300 dark:bg-pink-950/70 dark:text-pink-200 dark:border-pink-800' },
  { stroke: 'rgba(250, 204, 21, 0.48)', chip: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800' },
  { stroke: 'rgba(45, 212, 191, 0.44)', chip: 'bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950/70 dark:text-teal-200 dark:border-teal-800' },
  { stroke: 'rgba(251, 113, 133, 0.44)', chip: 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800' },
];

export function WordSearchGame({ difficulty, onBack }: WordSearchGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.wordsearch?.[difficulty]?.level ?? 1;
  const sessionKey = buildSessionKey('wordsearch', difficulty);
  const config = useMemo(() => getWordSearchConfig(difficulty), [difficulty]);

  const [boot] = useState<WordSearchSavedSession>(() => {
    const saved = loadGameSession<WordSearchSavedSession>(sessionKey);
    if (
      saved &&
      saved.puzzle &&
      Array.isArray(saved.puzzle.grid) &&
      Array.isArray(saved.foundWords) &&
      saved.foundWords.length < saved.puzzle.words.length
    ) {
      return saved;
    }
    const generated = generateWordSearch(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzle: generated,
      foundWords: [],
      hintsLeft: config.hints,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [puzzle, setPuzzle] = useState<WordSearchPuzzle>(boot.puzzle);
  const [foundWords, setFoundWords] = useState<FoundWordVisual[]>(boot.foundWords);
  const [hintsLeft, setHintsLeft] = useState(boot.hintsLeft);
  const [hintCell, setHintCell] = useState<GridPos | null>(null);
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  // Estado de seleção: arrasto contínuo OU 2 toques (anchorTap -> segundo toque)
  const [dragStart, setDragStart] = useState<GridPos | null>(null);
  const [dragEnd, setDragEnd] = useState<GridPos | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [tapAnchor, setTapAnchor] = useState<GridPos | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const foundIdSet = useMemo(() => new Set(foundWords.map((w) => w.id)), [foundWords]);
  const themeMeta = useMemo(
    () => WORDSEARCH_THEMES.find((t) => t.id === puzzle.themeId) ?? WORDSEARCH_THEMES[0],
    [puzzle.themeId],
  );

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || foundWords.length >= puzzle.words.length) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<WordSearchSavedSession>(sessionKey, {
        level,
        puzzle,
        foundWords,
        hintsLeft,
        elapsedSec,
      });
    }
  }, [elapsedSec, foundWords, hintsLeft, level, puzzle, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateWordSearch(difficulty, nextLevel);
      setLevel(nextLevel);
      setPuzzle(gen);
      setFoundWords([]);
      setHintsLeft(config.hints);
      setHintCell(null);
      setDragStart(null);
      setDragEnd(null);
      setIsDragging(false);
      setTapAnchor(null);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [config.hints, difficulty, sessionKey],
  );

  const getCellFromPoint = useCallback(
    (clientX: number, clientY: number): GridPos | null => {
      const el = gridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const col = Math.floor(((clientX - rect.left) / rect.width) * puzzle.cols);
      const row = Math.floor(((clientY - rect.top) / rect.height) * puzzle.rows);
      if (!inBounds(row, col, puzzle.rows, puzzle.cols)) return null;
      return { row, col };
    },
    [puzzle.cols, puzzle.rows],
  );

  const tryCommitSelection = useCallback(
    (start: GridPos, end: GridPos): boolean => {
      const matched: PlacedWord | null = matchWordSelection(
        puzzle,
        start,
        end,
        foundWords.map((w) => w.id),
      );
      if (!matched) return false;

      const nextFound: FoundWordVisual[] = [
        ...foundWords,
        {
          id: matched.id,
          start: matched.start,
          end: matched.end,
          colorIndex: matched.colorIndex,
        },
      ];
      setFoundWords(nextFound);
      setHintCell(null);

      if (nextFound.length >= puzzle.words.length) {
        const usedHints = config.hints - hintsLeft;
        const stars = usedHints === 0 ? 3 : usedHints === 1 ? 2 : 1;
        const score = Math.max(250, puzzle.words.length * 140 - elapsedSec);
        completeLevel('wordsearch', difficulty, stars, score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Todas as ${puzzle.words.length} palavras de ${puzzle.themeName} encontradas!`,
        });
      } else {
        playFeel('combo');
      }
      return true;
    },
    [
      completeLevel,
      config.hints,
      difficulty,
      elapsedSec,
      foundWords,
      hintsLeft,
      puzzle,
    ],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (result || pauseOverlay !== 'none') return;
    const cell = getCellFromPoint(event.clientX, event.clientY);
    if (!cell) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    setDragStart(cell);
    setDragEnd(cell);
    playFeel('tap');
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStart) return;
    const raw = getCellFromPoint(event.clientX, event.clientY);
    if (!raw) return;
    const snapped = snapEndToValidLine(dragStart, raw, puzzle.rows, puzzle.cols);
    setDragEnd((prev) =>
      prev && prev.row === snapped.row && prev.col === snapped.col ? prev : snapped,
    );
  };

  const handlePointerUp = () => {
    if (!isDragging || !dragStart || !dragEnd) {
      setIsDragging(false);
      return;
    }

    const sameCell = dragStart.row === dragEnd.row && dragStart.col === dragEnd.col;
    setIsDragging(false);

    if (!sameCell) {
      // Arrasto contínuo concluído
      const ok = tryCommitSelection(dragStart, dragEnd);
      if (!ok) {
        playFeel('error');
      }
      setDragStart(null);
      setDragEnd(null);
      setTapAnchor(null);
      return;
    }

    // Toque simples em 1 célula → suporta seleção por 2 toques!
    setDragStart(null);
    setDragEnd(null);

    if (!tapAnchor) {
      setTapAnchor(dragStart);
      return;
    }

    if (tapAnchor.row === dragStart.row && tapAnchor.col === dragStart.col) {
      setTapAnchor(null);
      return;
    }

    const line = getLineCells(tapAnchor, dragStart);
    if (line && tryCommitSelection(tapAnchor, dragStart)) {
      setTapAnchor(null);
    } else {
      // Se não formou palavra, reposiciona o primeiro toque para a nova célula
      playFeel('tap');
      setTapAnchor(dragStart);
    }
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || result || pauseOverlay !== 'none') return;
    const remaining = puzzle.words.find((w) => !foundIdSet.has(w.id));
    if (!remaining) return;
    audioEngine.playHint();
    setHintsLeft((h) => h - 1);
    setHintCell(remaining.start);
    setTapAnchor(remaining.start);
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
      subtitle: 'Você encerrou esta grade de Caça-Palavras.',
    });
  };

  const activeCells = useMemo(() => {
    if (!dragStart || !dragEnd) return new Set<string>();
    const line = getLineCells(dragStart, dragEnd) ?? [];
    return new Set(line.map((p) => `${p.row},${p.col}`));
  }, [dragStart, dragEnd]);

  const activeWordPreview = useMemo(() => {
    if (!dragStart || !dragEnd) return '';
    const line = getLineCells(dragStart, dragEnd);
    if (!line || line.length < 2) return '';
    return line.map((p) => puzzle.grid[p.row]?.[p.col] ?? '').join('');
  }, [dragEnd, dragStart, puzzle.grid]);

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const fontSizeClass =
    puzzle.cols >= 12
      ? 'text-[13px] sm:text-[15px]'
      : puzzle.cols >= 10
        ? 'text-[15px] sm:text-base'
        : 'text-base sm:text-lg';

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(20,184,166,0.12),_transparent_55%)] dark:bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.12),_transparent_55%)]" />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <GameHud
          title="Caça-Palavras"
          levelLabel={`Nível ${level} • ${foundWords.length}/${puzzle.words.length} palavras • ${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('wordsearch', difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={
            !result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined
          }
          onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
          onRestart={() => startLevel(level)}
        />

        {/* Tema + Prévia da seleção + Botão Dica */}
        <div className="mx-auto flex w-full max-w-md min-w-0 shrink-0 items-center justify-between gap-2 px-3 pt-2">
          <span
            className={`inline-flex min-w-0 items-center gap-1.5 truncate rounded-2xl px-3 py-2 text-[13px] font-black sm:text-sm ${themeMeta.accentBg} ${themeMeta.accentText}`}
          >
            <span className="shrink-0">{puzzle.themeEmoji}</span>
            <span className="truncate">Tema: {puzzle.themeName}</span>
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeWordPreview && (
              <span className="rounded-xl bg-indigo-600 px-2.5 py-1.5 font-mono text-sm font-black text-white shadow-xs">
                {activeWordPreview}
              </span>
            )}
            <button
              type="button"
              data-wordsearch-hint-btn="true"
              onClick={handleHint}
              disabled={hintsLeft <= 0 || Boolean(result)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-400 px-3.5 py-2 text-sm font-black text-slate-950 shadow-xs active:scale-95 disabled:opacity-40"
            >
              <Lightbulb className="h-4 w-4 shrink-0" />
              <span>Dica ({hintsLeft})</span>
            </button>
          </div>
        </div>

        {/* Grade interativa com faixas SVG translúcidas */}
        <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-2">
          <div className="milkfed-card arcade-card-shadow aspect-square w-full max-w-[390px] rounded-2xl border-2 p-1.5">
            <div
              ref={gridRef}
              data-wordsearch-board="true"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${puzzle.rows}, minmax(0, 1fr))`,
                touchAction: 'none',
              }}
              className="relative grid h-full w-full overflow-hidden rounded-xl select-none"
            >
              {/* Camada SVG das faixas coloridas encontradas + seleção ativa */}
              <svg
                viewBox={`0 0 ${puzzle.cols * 100} ${puzzle.rows * 100}`}
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
              {foundWords.map((fw) => {
                const palette = RIBBON_PALETTE[fw.colorIndex % RIBBON_PALETTE.length];
                return (
                  <line
                    key={fw.id}
                    x1={fw.start.col * 100 + 50}
                    y1={fw.start.row * 100 + 50}
                    x2={fw.end.col * 100 + 50}
                    y2={fw.end.row * 100 + 50}
                    stroke={palette.stroke}
                    strokeWidth="74"
                    strokeLinecap="round"
                  />
                );
              })}

              {dragStart && dragEnd && (
                <line
                  x1={dragStart.col * 100 + 50}
                  y1={dragStart.row * 100 + 50}
                  x2={dragEnd.col * 100 + 50}
                  y2={dragEnd.row * 100 + 50}
                  stroke="rgba(99, 102, 241, 0.42)"
                  strokeWidth="74"
                  strokeLinecap="round"
                />
              )}
            </svg>

            {puzzle.grid.map((rowArr, r) =>
              rowArr.map((letter, c) => {
                const key = `${r},${c}`;
                const isSelected = activeCells.has(key);
                const isAnchor = tapAnchor?.row === r && tapAnchor?.col === c;
                const isHint = hintCell?.row === r && hintCell?.col === c;

                return (
                  <div
                    key={key}
                    data-ws-cell={`${r}-${c}`}
                    className={`relative z-10 flex items-center justify-center rounded-lg font-black transition-transform ${fontSizeClass} ${
                      isSelected
                        ? 'scale-110 text-indigo-950 dark:text-white'
                        : 'milkfed-text-primary'
                    }`}
                  >
                    {isAnchor && (
                      <span className="pointer-events-none absolute inset-0.5 rounded-lg border-2 border-indigo-500 bg-indigo-500/20" />
                    )}
                    {isHint && (
                      <motion.span
                        animate={{ scale: [0.92, 1.08, 0.92] }}
                        transition={{ duration: 1.1, repeat: Infinity }}
                        className="pointer-events-none absolute inset-0.5 rounded-lg border-2 border-amber-500 bg-amber-400/35"
                      />
                    )}
                    <span className="relative">{letter}</span>
                  </div>
                );
              }),
            )}
            </div>
          </div>
        </main>

        {/* Lista de palavras do tema */}
        <footer className="pb-safe mx-auto w-full max-w-md shrink-0 px-3 pt-1">
          <div className="milkfed-card rounded-2xl border border-l-4 border-l-[#FF6B00] p-2.5 shadow-xs">
            <div className="mb-2 flex items-center justify-between gap-2 text-[13px] font-bold">
              <span className="milkfed-text-secondary flex min-w-0 items-center gap-1.5">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
                <span className="leading-tight">Arraste ou toque na 1ª e última letra</span>
              </span>
              <span className="milkfed-text-primary shrink-0 font-mono text-sm font-black">
                {foundWords.length}/{puzzle.words.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {puzzle.words.map((word) => {
                const found = foundIdSet.has(word.id);
                const palette = RIBBON_PALETTE[word.colorIndex % RIBBON_PALETTE.length];
                return (
                  <span
                    key={word.id}
                    data-ws-word={word.normalized}
                    data-ws-found={found ? 'true' : 'false'}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-sm font-extrabold transition-all ${
                      found
                        ? `${palette.chip} line-through opacity-85`
                        : 'milkfed-elevated milkfed-text-primary'
                    }`}
                  >
                    {found && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span>{word.display}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </footer>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Caça-Palavras"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Tema Completo!' : 'Partida Encerrada'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Tema', value: `${puzzle.themeEmoji} ${puzzle.themeName}` },
          { label: 'Palavras', value: `${foundWords.length}/${puzzle.words.length}` },
          {
            label: 'Tempo',
            value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`,
          },
          { label: 'Grade', value: `${puzzle.cols}×${puzzle.rows}` },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
