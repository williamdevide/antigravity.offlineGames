import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Lightbulb, Sparkles } from 'lucide-react';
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
  applyFlowHint,
  createEmptyFlowPaths,
  generateFlowPuzzle,
  getFlowCoverage,
  isColorConnected,
  isFlowSolved,
  posKey,
  startFlowDrag,
  stepFlowDrag,
  type FlowPathsMap,
  type FlowPuzzle,
} from './engine';

interface FlowGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedFlowSession {
  level: number;
  puzzle: FlowPuzzle;
  paths: FlowPathsMap;
  moves: number;
  hintsLeft: number;
}

const FLOW_PALETTE = [
  { hex: '#F43F5E', soft: 'rgba(244, 63, 94, 0.22)', glow: '#FDA4AF' }, // Coral Rose
  { hex: '#06B6D4', soft: 'rgba(6, 182, 212, 0.22)', glow: '#67E8F9' }, // Cyan
  { hex: '#22C55E', soft: 'rgba(34, 197, 94, 0.22)', glow: '#86EFAC' }, // Emerald
  { hex: '#F59E0B', soft: 'rgba(245, 158, 11, 0.24)', glow: '#FDE68A' }, // Amber Gold
  { hex: '#A855F7', soft: 'rgba(168, 85, 247, 0.24)', glow: '#D8B4FE' }, // Violet
  { hex: '#F97316', soft: 'rgba(249, 115, 22, 0.24)', glow: '#FDBA74' }, // Orange
  { hex: '#EC4899', soft: 'rgba(236, 72, 153, 0.24)', glow: '#F9A8D4' }, // Hot Pink
  { hex: '#84CC16', soft: 'rgba(132, 204, 22, 0.24)', glow: '#BEF264' }, // Lime
] as const;

const MAX_HINTS = 3;

export function FlowGame({ difficulty, onBack }: FlowGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.flow[difficulty].level;
  const sessionKey = buildSessionKey('flow', difficulty);

  const [initialBoot] = useState<SavedFlowSession>(() => {
    const saved = loadGameSession<SavedFlowSession>(sessionKey);
    if (
      saved &&
      saved.puzzle &&
      Array.isArray(saved.puzzle.pairs) &&
      saved.paths &&
      !isFlowSolved(saved.puzzle, saved.paths)
    ) {
      return saved;
    }
    const puzzle = generateFlowPuzzle(difficulty, initialLevel);
    return {
      level: initialLevel,
      puzzle,
      paths: createEmptyFlowPaths(puzzle.colorCount),
      moves: 0,
      hintsLeft: MAX_HINTS,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [puzzle, setPuzzle] = useState<FlowPuzzle>(initialBoot.puzzle);
  const [paths, setPaths] = useState<FlowPathsMap>(initialBoot.paths);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [hintsLeft, setHintsLeft] = useState(initialBoot.hintsLeft);
  const [activeColor, setActiveColor] = useState<number | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const pathsRef = useRef(paths);
  const activeColorRef = useRef<number | null>(activeColor);
  const saltRef = useRef(0);

  pathsRef.current = paths;
  activeColorRef.current = activeColor;

  const coverage = useMemo(() => getFlowCoverage(puzzle, paths), [paths, puzzle]);
  const coveragePct = Math.round((coverage.filledCells / coverage.totalCells) * 100);

  useEffect(() => {
    if (result || isFlowSolved(puzzle, paths)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedFlowSession>(sessionKey, {
        level,
        puzzle,
        paths,
        moves,
        hintsLeft,
      });
    }
  }, [hintsLeft, level, moves, paths, puzzle, result, sessionKey]);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      const gen = generateFlowPuzzle(difficulty, nextLevel, saltRef.current);
      setLevel(nextLevel);
      setPuzzle(gen);
      setPaths(createEmptyFlowPaths(gen.colorCount));
      setMoves(0);
      setHintsLeft(MAX_HINTS);
      setActiveColor(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const checkVictory = useCallback(
    (nextPaths: FlowPathsMap, nextMoves: number, nextHintsLeft: number) => {
      if (!isFlowSolved(puzzle, nextPaths)) return;
      const hintsUsed = MAX_HINTS - nextHintsLeft;
      const stars = hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
      const score = Math.max(200, puzzle.size * 140 - nextMoves * 6 - hintsUsed * 80);
      completeLevel('flow', difficulty, stars, score);
      playFeel('victory');
      setActiveColor(null);
      setResult({
        won: true,
        stars,
        subtitle: `Todos os ${puzzle.colorCount} pares conectados com 100% da grade preenchida!`,
      });
    },
    [completeLevel, difficulty, puzzle],
  );

  const getCellFromPointer = (clientX: number, clientY: number) => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const col = Math.min(puzzle.size - 1, Math.max(0, Math.floor((x / rect.width) * puzzle.size)));
    const row = Math.min(puzzle.size - 1, Math.max(0, Math.floor((y / rect.height) * puzzle.size)));
    return { row, col };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (result || pauseOverlay !== 'none') return;
    const pos = getCellFromPointer(e.clientX, e.clientY);
    if (!pos) return;
    const started = startFlowDrag(puzzle, pathsRef.current, pos);
    if (started.activeColor === null) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    playFeel('select');
    setActiveColor(started.activeColor);
    setPaths(started.paths);
    setMoves((m) => m + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const color = activeColorRef.current;
    if (color === null || result || pauseOverlay !== 'none') return;
    const pos = getCellFromPointer(e.clientX, e.clientY);
    if (!pos) return;

    const wasConnected = isColorConnected(puzzle, pathsRef.current, color);
    const stepped = stepFlowDrag(puzzle, pathsRef.current, color, pos);
    if (!stepped.changed) return;

    setPaths(stepped.paths);
    const nowConnected = isColorConnected(puzzle, stepped.paths, color);
    if (!wasConnected && nowConnected) {
      playFeel('combo');
    } else if (stepped.cutOther) {
      playFeel('tap');
    }

    checkVictory(stepped.paths, moves, hintsLeft);
  };

  const handlePointerUp = () => {
    setActiveColor(null);
  };

  const handleHint = () => {
    if (hintsLeft <= 0 || result || pauseOverlay !== 'none') return;
    const res = applyFlowHint(puzzle, paths);
    if (res.hintedColor === null) return;
    audioEngine.playHint();
    const nextHints = hintsLeft - 1;
    setHintsLeft(nextHints);
    setPaths(res.paths);
    checkVictory(res.paths, moves + 1, nextHints);
  };

  const handleClearAll = () => {
    if (result || pauseOverlay !== 'none') return;
    playFeel('tap');
    setPaths(createEmptyFlowPaths(puzzle.colorCount));
    setActiveColor(null);
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  // Mapa de cor ocupando cada célula para fundo suave translúcido
  const cellTintMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let c = 0; c < puzzle.colorCount; c += 1) {
      for (const p of paths[c] ?? []) {
        map.set(posKey(p), c);
      }
    }
    return map;
  }, [paths, puzzle.colorCount]);

  const cellUnit = 100 / puzzle.size;
  const strokeWidth = Math.max(4.4, cellUnit * 0.36);

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <GameHud
        title="Flow"
        levelLabel={`Nível ${level} • ${puzzle.size}×${puzzle.size}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('flow', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2.5 px-3 py-3 pb-safe">
        {/* Status de Tubos & Cobertura */}
        <section className="grid w-full grid-cols-3 gap-2">
          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
              Tubos
            </div>
            <div className="milkfed-text-primary font-mono text-base font-black">
              {coverage.connectedColors}/{puzzle.colorCount}
            </div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
              Grade
            </div>
            <div className="font-mono text-base font-black text-emerald-600 dark:text-emerald-400">
              {coveragePct}%
            </div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-2 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
              Jogadas
            </div>
            <div className="milkfed-text-primary font-mono text-base font-black">{moves}</div>
          </div>
        </section>

        {/* Tabuleiro Interativo SVG + Grid */}
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <div
            ref={boardRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="arcade-card-shadow relative aspect-square w-full max-w-[366px] touch-none overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-950 shadow-2xl select-none"
          >
            {/* Grade de fundo */}
            <div
              className="grid h-full w-full"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, 1fr)`,
                gridTemplateRows: `repeat(${puzzle.size}, 1fr)`,
              }}
            >
              {Array.from({ length: puzzle.size * puzzle.size }, (_, idx) => {
                const r = Math.floor(idx / puzzle.size);
                const c = idx % puzzle.size;
                const tintColorIdx = cellTintMap.get(`${r},${c}`);
                const bg =
                  tintColorIdx !== undefined
                    ? FLOW_PALETTE[tintColorIdx % FLOW_PALETTE.length].soft
                    : undefined;
                return (
                  <div
                    key={idx}
                    style={bg ? { backgroundColor: bg } : undefined}
                    className="border border-slate-800/80 transition-colors duration-100"
                  />
                );
              })}
            </div>

            {/* Camada SVG de tubos neon suaves + pontos finais 3D */}
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Tubos conectados */}
              {puzzle.pairs.map((pair) => {
                const path = paths[pair.colorId] ?? [];
                if (path.length < 2) return null;
                const palette = FLOW_PALETTE[pair.colorId % FLOW_PALETTE.length];
                const points = path
                  .map((p) => `${(p.col + 0.5) * cellUnit},${(p.row + 0.5) * cellUnit}`)
                  .join(' ');
                return (
                  <g key={`pipe-${pair.colorId}`}>
                    <polyline
                      points={points}
                      fill="none"
                      stroke={palette.hex}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={points}
                      fill="none"
                      stroke={palette.glow}
                      strokeWidth={strokeWidth * 0.28}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.75}
                    />
                  </g>
                );
              })}

              {/* Pontos iniciais e finais */}
              {puzzle.pairs.map((pair) => {
                const palette = FLOW_PALETTE[pair.colorId % FLOW_PALETTE.length];
                const connected = isColorConnected(puzzle, paths, pair.colorId);
                const isActive = activeColor === pair.colorId;
                const dotRadius = cellUnit * 0.31;

                return [pair.start, pair.end].map((pt, endIdx) => {
                  const cx = (pt.col + 0.5) * cellUnit;
                  const cy = (pt.row + 0.5) * cellUnit;
                  return (
                    <g key={`dot-${pair.colorId}-${endIdx}`}>
                      {(connected || isActive) && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={dotRadius * 1.28}
                          fill={palette.hex}
                          opacity={isActive ? 0.42 : 0.25}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={dotRadius}
                        fill={palette.hex}
                        stroke="#ffffff"
                        strokeWidth={connected ? 1.05 : 0.6}
                      />
                      <circle
                        cx={cx - dotRadius * 0.28}
                        cy={cy - dotRadius * 0.28}
                        r={dotRadius * 0.26}
                        fill="#ffffff"
                        opacity={0.55}
                      />
                    </g>
                  );
                });
              })}
            </svg>
          </div>
        </div>

        {/* Botões Dica + Limpar */}
        <section className="flex w-full max-w-[366px] flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={hintsLeft <= 0}
              onClick={handleHint}
              className="arcade-btn-3d flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-amber-700 bg-amber-500 px-4 py-2.5 text-sm font-black text-slate-950 shadow-sm disabled:opacity-45"
            >
              <Lightbulb className="h-4.5 w-4.5" />
              <span>Dica ({hintsLeft})</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              className="milkfed-elevated milkfed-text-primary flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-b-2 px-4 py-2.5 text-sm font-black shadow-xs active:translate-y-0.5"
            >
              <Eraser className="h-4.5 w-4.5" />
              <span>Limpar Tubos</span>
            </button>
          </div>

          <p className="milkfed-text-secondary flex items-center justify-center gap-1.5 text-center text-[13px] leading-snug font-semibold">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
            <span>Ligue todos os pares de cores cobrindo 100% da grade</span>
          </p>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Flow"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title="Fluxo Perfeito!"
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Pares', value: `${puzzle.colorCount}/${puzzle.colorCount}` },
          { label: 'Cobertura', value: '100%' },
          { label: 'Jogadas', value: moves },
          { label: 'Dicas Usadas', value: MAX_HINTS - hintsLeft },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level, true)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
