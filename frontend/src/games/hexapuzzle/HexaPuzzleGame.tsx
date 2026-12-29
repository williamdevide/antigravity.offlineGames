import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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
  axialToPixel,
  canAnyHexPieceFit,
  canPlaceHexPiece,
  createEmptyHexBoard,
  createHexCells,
  generateHexTray,
  getHexGridPixelBounds,
  getHexRadius,
  getHexTargetScore,
  hexKey,
  hexPolygonPoints,
  placeHexPiece,
  type AxialCoord,
  type HexBoard,
  type HexColorId,
  type HexPiece,
} from './engine';

interface HexaPuzzleGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedHexSession {
  level: number;
  board: HexBoard;
  tray: (HexPiece | null)[];
  roundIndex: number;
  score: number;
  comboStreak: number;
  linesClearedTotal: number;
  endlessMode: boolean;
}

const HEX_FILL: Record<HexColorId, { fill: string; stroke: string; glow: string }> = {
  cyan:    { fill: '#06B6D4', stroke: '#CFFAFE', glow: '#22D3EE' },
  rose:    { fill: '#F43F5E', stroke: '#FFE4E6', glow: '#FB7185' },
  amber:   { fill: '#F59E0B', stroke: '#FEF3C7', glow: '#FBBF24' },
  emerald: { fill: '#10B981', stroke: '#D1FAE5', glow: '#34D399' },
  violet:  { fill: '#8B5CF6', stroke: '#EDE9FE', glow: '#A78BFA' },
  sky:     { fill: '#0EA5E9', stroke: '#E0F2FE', glow: '#38BDF8' },
  orange:  { fill: '#F97316', stroke: '#FFEDD5', glow: '#FB923C' },
};

function renderPieceMiniSvg(piece: HexPiece) {
  const miniSize = 11;
  const centers = piece.cells.map((c) => axialToPixel(c.q, c.r, miniSize));
  const minX = Math.min(...centers.map((p) => p.x)) - miniSize * 1.1;
  const maxX = Math.max(...centers.map((p) => p.x)) + miniSize * 1.1;
  const minY = Math.min(...centers.map((p) => p.y)) - miniSize * 1.1;
  const maxY = Math.max(...centers.map((p) => p.y)) + miniSize * 1.1;
  const style = HEX_FILL[piece.color];

  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      className="h-16 w-16 max-w-full overflow-visible"
      aria-hidden="true"
    >
      {centers.map((p, idx) => (
        <polygon
          key={idx}
          points={hexPolygonPoints(p.x, p.y, miniSize * 0.92)}
          fill={style.fill}
          stroke={style.stroke}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export function HexaPuzzleGame({ difficulty, onBack }: HexaPuzzleGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const gameProgressMap = (
    progress as unknown as Record<string, Record<Difficulty, DifficultyProgress> | undefined>
  ).hexapuzzle;
  const diffProgress = gameProgressMap?.[difficulty];
  const initialLevel = diffProgress?.level ?? 1;

  const radius = getHexRadius(difficulty);
  const allCells = useMemo(() => createHexCells(radius), [radius]);
  const sessionKey = buildSessionKey('hexapuzzle' as never, difficulty);

  const [initialBoot] = useState<SavedHexSession>(() => {
    const saved = loadGameSession<SavedHexSession>(sessionKey);
    if (
      saved &&
      saved.board &&
      Array.isArray(saved.tray) &&
      saved.tray.length === 3 &&
      canAnyHexPieceFit(saved.board, radius, saved.tray)
    ) {
      return saved;
    }
    const empty = createEmptyHexBoard(radius);
    return {
      level: initialLevel,
      board: empty,
      tray: generateHexTray(empty, radius, difficulty, 0, initialLevel, 0),
      roundIndex: 0,
      score: 0,
      comboStreak: 0,
      linesClearedTotal: 0,
      endlessMode: false,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [board, setBoard] = useState<HexBoard>(initialBoot.board);
  const [tray, setTray] = useState<(HexPiece | null)[]>(initialBoot.tray);
  const [roundIndex, setRoundIndex] = useState(initialBoot.roundIndex);
  const [score, setScore] = useState(initialBoot.score);
  const [comboStreak, setComboStreak] = useState(initialBoot.comboStreak);
  const [linesClearedTotal, setLinesClearedTotal] = useState(initialBoot.linesClearedTotal);
  const [endlessMode, setEndlessMode] = useState(initialBoot.endlessMode);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hoverCoord, setHoverCoord] = useState<AxialCoord | null>(null);
  const [flashKeys, setFlashKeys] = useState<Set<string>>(() => new Set());
  const [banner, setBanner] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; subtitle: string } | null>(null);

  const flashTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const saltRef = useRef(0);

  const targetScore = getHexTargetScore(difficulty, level);
  const bestScore = Math.max(diffProgress?.bestScore ?? 0, score);
  const activePiece = selectedIdx !== null ? tray[selectedIdx] : null;

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (result || !canAnyHexPieceFit(board, radius, tray)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedHexSession>(sessionKey, {
        level,
        board,
        tray,
        roundIndex,
        score,
        comboStreak,
        linesClearedTotal,
        endlessMode,
      });
    }
  }, [board, comboStreak, endlessMode, level, linesClearedTotal, radius, result, roundIndex, score, sessionKey, tray]);

  const showBanner = useCallback((msg: string) => {
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    setBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => {
      bannerTimerRef.current = null;
      setBanner(null);
    }, 1200);
  }, []);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      const empty = createEmptyHexBoard(radius);
      setLevel(nextLevel);
      setBoard(empty);
      setTray(generateHexTray(empty, radius, difficulty, 0, nextLevel, saltRef.current));
      setRoundIndex(0);
      setScore(0);
      setComboStreak(0);
      setLinesClearedTotal(0);
      setEndlessMode(false);
      setSelectedIdx(null);
      setHoverCoord(null);
      setFlashKeys(new Set());
      setBanner(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, radius, sessionKey],
  );

  const previewInfo = useMemo(() => {
    const set = new Set<string>();
    if (!activePiece || !hoverCoord) return { keys: set, valid: false };
    const valid = canPlaceHexPiece(board, radius, activePiece, hoverCoord);
    for (const c of activePiece.cells) {
      set.add(hexKey(hoverCoord.q + c.q, hoverCoord.r + c.r));
    }
    return { keys: set, valid };
  }, [activePiece, board, hoverCoord, radius]);

  const handleCellClick = useCallback(
    (coord: AxialCoord) => {
      if (result || pauseOverlay !== 'none' || selectedIdx === null) return;
      const piece = tray[selectedIdx];
      if (!piece) return;

      const placed = placeHexPiece(board, radius, piece, coord, comboStreak);
      if (!placed) {
        playFeel('error');
        return;
      }

      const nextScore = score + placed.scoreGained;
      const nextLines = linesClearedTotal + placed.clearedLinesCount;
      let nextTray = tray.map((p, i) => (i === selectedIdx ? null : p));
      let nextRound = roundIndex;

      if (nextTray.every((p) => p === null)) {
        nextRound += 1;
        nextTray = generateHexTray(placed.board, radius, difficulty, nextRound, level, saltRef.current);
      }

      if (placed.clearedLinesCount > 0) {
        setFlashKeys(new Set(placed.clearedCoords.map((c) => hexKey(c.q, c.r))));
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setFlashKeys(new Set());
        }, 360);

        playFeel('combo');
        if (placed.allClear) {
          showBanner(`TABULEIRO LIMPO! +${placed.scoreGained}`);
        } else if (placed.multiplier >= 2) {
          showBanner(`${placed.multiplier}× COMBO! +${placed.scoreGained}`);
        } else {
          showBanner(`+${placed.scoreGained} pts`);
        }
      } else {
        playFeel('drop');
      }

      setBoard(placed.board);
      setTray(nextTray);
      setRoundIndex(nextRound);
      setScore(nextScore);
      setComboStreak(placed.comboStreak);
      setLinesClearedTotal(nextLines);
      setSelectedIdx(null);
      setHoverCoord(null);

      if (!endlessMode && nextScore >= targetScore) {
        const stars = nextScore >= targetScore + 220 ? 3 : 2;
        completeLevel('hexapuzzle' as never, difficulty, stars, nextScore);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Meta de ${targetScore} pontos alcançada com ${nextLines} linhas limpas nos 3 eixos!`,
        });
      } else if (!canAnyHexPieceFit(placed.board, radius, nextTray)) {
        if (endlessMode) {
          completeLevel('hexapuzzle' as never, difficulty, 3, nextScore);
          playFeel('victory');
          setResult({
            won: true,
            stars: 3,
            subtitle: `Fim da sequência infinita com ${nextScore} pts e ${nextLines} linhas limpas!`,
          });
        } else {
          recordDefeat(0);
          try {
            audioEngine.playDefeat();
          } catch {
            // Audio unavailable
          }
          setResult({
            won: false,
            stars: 0,
            subtitle: `Sem espaço para as peças restantes (${nextScore}/${targetScore} pts).`,
          });
        }
      }
    },
    [
      board,
      comboStreak,
      completeLevel,
      difficulty,
      endlessMode,
      level,
      linesClearedTotal,
      pauseOverlay,
      radius,
      recordDefeat,
      result,
      roundIndex,
      score,
      selectedIdx,
      showBanner,
      targetScore,
      tray,
    ],
  );

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const hexSize = radius === 4 ? 22 : radius === 3 ? 28 : 38;
  const bounds = useMemo(() => getHexGridPixelBounds(radius, hexSize), [hexSize, radius]);
  const progressPct = Math.min(100, Math.round((score / targetScore) * 100));

  return (
    <GameBackdrop backgroundUrl="/backgrounds/colorsort-bg.webp">
      <GameHud
        title="Hexa Puzzle"
        levelLabel={`Nível ${level} • ${allCells.length} hex • Meta ${targetScore}`}
        difficulty={difficulty}
        difficultyLabelOverride={DIFFICULTY_LABELS[difficulty]}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2 overflow-x-hidden px-3 py-2.5 pb-safe">
        {/* Placar + Progresso */}
        <section className="flex w-full min-w-0 flex-col gap-1.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">Pontos</div>
              <div className="milkfed-text-primary font-mono text-base font-black">{score}</div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>Meta</span>
              </div>
              <div className="font-mono text-base font-black text-[#FF6B00] dark:text-amber-400">
                {endlessMode ? 'Livre' : targetScore}
              </div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Flame className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                <span>Combo</span>
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">
                {comboStreak > 0 ? `${comboStreak}×` : '—'}
              </div>
            </div>
          </div>

          <div className="milkfed-muted h-2 w-full overflow-hidden rounded-full border">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-rose-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        {/* Grade Hexagonal Axial em SVG */}
        <section className="relative flex min-h-0 w-full flex-1 items-center justify-center">
          <div className="arcade-card-shadow flex aspect-square w-full max-w-[366px] items-center justify-center rounded-3xl border-2 border-slate-700/80 bg-slate-950/90 p-2 shadow-2xl">
            <svg
              viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
              onPointerLeave={() => setHoverCoord(null)}
              className="h-full w-full touch-manipulation select-none"
              role="grid"
              aria-label="Grade hexagonal"
            >
              {allCells.map((coord) => {
                const key = hexKey(coord.q, coord.r);
                const filled = board[key];
                const { x, y } = axialToPixel(coord.q, coord.r, hexSize);
                const isPreview = previewInfo.keys.has(key);
                const isFlash = flashKeys.has(key);

                let fill = '#1E293B';
                let stroke = '#334155';
                if (isFlash) {
                  fill = '#FDE047';
                  stroke = '#FFFFFF';
                } else if (filled) {
                  fill = HEX_FILL[filled].fill;
                  stroke = HEX_FILL[filled].stroke;
                } else if (isPreview) {
                  fill = previewInfo.valid ? 'rgba(52, 211, 153, 0.72)' : 'rgba(244, 63, 94, 0.65)';
                  stroke = previewInfo.valid ? '#A7F3D0' : '#FECDD3';
                }

                return (
                  <polygon
                    key={key}
                    points={hexPolygonPoints(x, y, hexSize * 0.92)}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isFlash ? 2.4 : filled ? 1.8 : 1.4}
                    strokeLinejoin="round"
                    onPointerEnter={() => setHoverCoord(coord)}
                    onClick={() => handleCellClick(coord)}
                    className="cursor-pointer transition-colors duration-100"
                  />
                );
              })}
            </svg>
          </div>

          <AnimatePresence>
            {banner && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.92 }}
                className="pointer-events-none absolute top-3 z-20 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-1.5 text-sm font-black text-white shadow-lg"
              >
                <Sparkles className="h-4 w-4" />
                <span>{banner}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Bandeja de 3 peças poli-hexágono */}
        <section className="w-full max-w-[366px]">
          <div className="milkfed-card grid grid-cols-3 gap-2 rounded-3xl border p-2.5 shadow-sm">
            {tray.map((piece, idx) => {
              const isSelected = selectedIdx === idx;
              return (
                <button
                  key={piece?.id ?? `hex-empty-${idx}`}
                  type="button"
                  disabled={!piece}
                  aria-label={piece ? `Selecionar peça ${idx + 1}` : 'Espaço vazio'}
                  onClick={() => {
                    if (!piece || result || pauseOverlay !== 'none') return;
                    playFeel('select');
                    setSelectedIdx((prev) => (prev === idx ? null : idx));
                    setHoverCoord(null);
                  }}
                  className={`flex min-h-[82px] min-w-0 items-center justify-center rounded-2xl border-2 p-2 transition-all ${
                    !piece
                      ? 'border-dashed border-[var(--border-subtle)] opacity-35'
                      : isSelected
                        ? 'scale-[1.03] border-[#FF6B00] bg-orange-500/15 shadow-md'
                        : 'milkfed-elevated active:scale-95'
                  }`}
                >
                  {piece && renderPieceMiniSvg(piece)}
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="milkfed-text-secondary flex-1 text-[13px] leading-snug font-semibold">
              Toque em uma peça e depois na célula alvo para encaixar nos 3 eixos
            </p>
            {result?.won === false && (
              <button
                type="button"
                onClick={() => startLevel(level, true)}
                className="milkfed-elevated milkfed-text-primary flex min-h-[44px] items-center gap-1 rounded-xl border px-3 text-[13px] font-black"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Recomeçar</span>
              </button>
            )}
          </div>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Hexa Puzzle"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      {result && (
        <GameResultModal
          open={Boolean(result)}
          won={Boolean(result.won)}
          title={result.won ? 'Hexa Mestre!' : 'Sem Espaço!'}
          subtitle={result.subtitle}
          stars={result.stars}
          stats={[
            { label: 'Pontuação', value: score },
            { label: 'Meta', value: targetScore },
            { label: 'Linhas', value: linesClearedTotal },
            { label: 'Recorde', value: bestScore },
          ]}
          onNextLevel={result.won ? () => startLevel(level + 1) : undefined}
          onRetry={
            result.won && !endlessMode
              ? () => {
                  setEndlessMode(true);
                  setResult(null);
                }
              : () => startLevel(level, true)
          }
          onBackToMenu={onBack}
        />
      )}

      {result?.won && !endlessMode && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[60] flex justify-center">
          <span className="rounded-full bg-slate-900/90 px-3.5 py-1.5 text-[13px] font-bold text-white shadow-lg">
            Toque em &quot;Rejogar&quot; para continuar jogando esta grade
          </span>
        </div>
      )}
    </GameBackdrop>
  );
}
