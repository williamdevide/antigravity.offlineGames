import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Sparkles, Trophy } from 'lucide-react';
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
  BLOCKBLAST_SIZE,
  canAnyTrayPieceFit,
  canPlacePiece,
  createEmptyBlockBoard,
  generateBlockTray,
  getBlockBlastTarget,
  placeBlockPiece,
  type BlockBoard,
  type BlockColorId,
  type BlockPiece,
} from './engine';

interface BlockBlastGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedBlockBlastSession {
  level: number;
  board: BlockBoard;
  tray: (BlockPiece | null)[];
  roundIndex: number;
  score: number;
  comboStreak: number;
  linesTotal: number;
}

const BLOCK_STYLE: Record<BlockColorId, string> = {
  cyan: 'bg-gradient-to-br from-cyan-400 to-teal-500 border-cyan-200/70 shadow-cyan-500/30',
  rose: 'bg-gradient-to-br from-rose-400 to-pink-600 border-rose-200/70 shadow-rose-500/30',
  amber: 'bg-gradient-to-br from-amber-300 to-amber-500 border-yellow-100/80 shadow-amber-500/30',
  emerald: 'bg-gradient-to-br from-emerald-400 to-green-600 border-emerald-200/70 shadow-emerald-500/30',
  violet: 'bg-gradient-to-br from-violet-400 to-purple-600 border-violet-200/70 shadow-violet-500/30',
  sky: 'bg-gradient-to-br from-sky-400 to-blue-600 border-sky-200/70 shadow-sky-500/30',
  orange: 'bg-gradient-to-br from-orange-400 to-red-500 border-orange-200/70 shadow-orange-500/30',
};

interface DragState {
  trayIdx: number;
  piece: BlockPiece;
  clientX: number;
  clientY: number;
  startX: number;
  startY: number;
  isTouch: boolean;
  hasMoved: boolean;
}

function resolveSmartAnchor(
  board: BlockBoard,
  piece: BlockPiece,
  centerRow: number,
  centerCol: number,
): { row: number; col: number; valid: boolean } {
  const baseRow = Math.round(centerRow - (piece.height - 1) / 2);
  const baseCol = Math.round(centerCol - (piece.width - 1) / 2);
  if (canPlacePiece(board, piece, baseRow, baseCol)) {
    return { row: baseRow, col: baseCol, valid: true };
  }
  // Snap suave de ±1 casa caso o jogador esteja quase encaixando
  const offsets: [number, number][] = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of offsets) {
    if (canPlacePiece(board, piece, baseRow + dr, baseCol + dc)) {
      return { row: baseRow + dr, col: baseCol + dc, valid: true };
    }
  }
  return { row: baseRow, col: baseCol, valid: false };
}

export function BlockBlastGame({ difficulty, onBack }: BlockBlastGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const diffProgress = progress.blockblast[difficulty];
  const initialLevel = diffProgress.level;
  const sessionKey = buildSessionKey('blockblast', difficulty);

  const [initialBoot] = useState<SavedBlockBlastSession>(() => {
    const saved = loadGameSession<SavedBlockBlastSession>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.board) &&
      saved.board.length === BLOCKBLAST_SIZE &&
      Array.isArray(saved.tray) &&
      saved.tray.length === 3 &&
      saved.score < getBlockBlastTarget(difficulty, saved.level) &&
      canAnyTrayPieceFit(saved.board, saved.tray)
    ) {
      return saved;
    }
    const empty = createEmptyBlockBoard();
    return {
      level: initialLevel,
      board: empty,
      tray: generateBlockTray(empty, difficulty, 0, initialLevel),
      roundIndex: 0,
      score: 0,
      comboStreak: 0,
      linesTotal: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [board, setBoard] = useState<BlockBoard>(initialBoot.board);
  const [tray, setTray] = useState<(BlockPiece | null)[]>(initialBoot.tray);
  const [roundIndex, setRoundIndex] = useState(initialBoot.roundIndex);
  const [score, setScore] = useState(initialBoot.score);
  const [comboStreak, setComboStreak] = useState(initialBoot.comboStreak);
  const [linesTotal, setLinesTotal] = useState(initialBoot.linesTotal);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hoverAnchor, setHoverAnchor] = useState<{ row: number; col: number; valid: boolean } | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [flashCells, setFlashCells] = useState<Set<string>>(() => new Set());
  const [comboBanner, setComboBanner] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const saltRef = useRef(0);

  const targetScore = getBlockBlastTarget(difficulty, level);
  const bestScore = Math.max(diffProgress.bestScore, score);
  const activePiece = dragState?.piece ?? (selectedIdx !== null ? tray[selectedIdx] : null);
  const activeTrayIdx = dragState?.trayIdx ?? selectedIdx;

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (result || score >= targetScore || !canAnyTrayPieceFit(board, tray)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedBlockBlastSession>(sessionKey, {
        level,
        board,
        tray,
        roundIndex,
        score,
        comboStreak,
        linesTotal,
      });
    }
  }, [board, comboStreak, level, linesTotal, result, roundIndex, score, sessionKey, targetScore, tray]);

  const startLevel = useCallback(
    (nextLevel: number, bumpSalt = false) => {
      clearGameSession(sessionKey);
      if (bumpSalt) saltRef.current += 1;
      const empty = createEmptyBlockBoard();
      setLevel(nextLevel);
      setBoard(empty);
      setTray(generateBlockTray(empty, difficulty, 0, nextLevel, saltRef.current));
      setRoundIndex(0);
      setScore(0);
      setComboStreak(0);
      setLinesTotal(0);
      setSelectedIdx(null);
      setHoverAnchor(null);
      setDragState(null);
      setFlashCells(new Set());
      setComboBanner(null);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const triggerBanner = useCallback((msg: string) => {
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    setComboBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => {
      bannerTimerRef.current = null;
      setComboBanner(null);
    }, 1150);
  }, []);

  const commitPlacement = useCallback(
    (trayIdx: number, anchorRow: number, anchorCol: number) => {
      const piece = tray[trayIdx];
      if (!piece || result || pauseOverlay !== 'none') return false;

      const placed = placeBlockPiece(board, piece, anchorRow, anchorCol, comboStreak);
      if (!placed) {
        playFeel('error');
        return false;
      }

      const nextScore = score + placed.scoreGained;
      const nextLines = linesTotal + placed.linesCleared;
      let nextTray = tray.map((p, i) => (i === trayIdx ? null : p));
      let nextRound = roundIndex;

      if (nextTray.every((p) => p === null)) {
        nextRound += 1;
        nextTray = generateBlockTray(placed.board, difficulty, nextRound, level, saltRef.current);
      }

      if (placed.linesCleared > 0) {
        const keys = new Set<string>();
        for (const r of placed.clearedRows) {
          for (let c = 0; c < BLOCKBLAST_SIZE; c += 1) keys.add(`${r},${c}`);
        }
        for (const c of placed.clearedCols) {
          for (let r = 0; r < BLOCKBLAST_SIZE; r += 1) keys.add(`${r},${c}`);
        }
        setFlashCells(keys);
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setFlashCells(new Set());
        }, 360);

        playFeel('combo');
        if (placed.allClear) {
          triggerBanner(`TABULEIRO LIMPO! +${placed.scoreGained}`);
        } else if (placed.multiplier >= 2) {
          triggerBanner(`${placed.multiplier}× COMBO! +${placed.scoreGained}`);
        } else {
          triggerBanner(`+${placed.scoreGained} pts!`);
        }
      } else {
        playFeel('drop');
      }

      setBoard(placed.board);
      setTray(nextTray);
      setRoundIndex(nextRound);
      setScore(nextScore);
      setComboStreak(placed.comboStreak);
      setLinesTotal(nextLines);
      setSelectedIdx(null);
      setHoverAnchor(null);

      if (nextScore >= targetScore) {
        const stars = nextScore >= targetScore + 400 ? 3 : nextScore >= targetScore + 150 ? 3 : 2;
        completeLevel('blockblast', difficulty, stars, nextScore);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle: `Meta de ${targetScore} pontos atingida com ${nextLines} linhas limpas!`,
        });
      } else if (!canAnyTrayPieceFit(placed.board, nextTray)) {
        recordDefeat(0);
        audioEngine.playDefeat();
        setResult({
          won: false,
          stars: 0,
          subtitle: `Nenhuma peça restante cabe na grade. Você fez ${nextScore}/${targetScore} pts.`,
        });
      }
      return true;
    },
    [
      board,
      comboStreak,
      completeLevel,
      difficulty,
      level,
      linesTotal,
      pauseOverlay,
      recordDefeat,
      result,
      roundIndex,
      score,
      targetScore,
      tray,
      triggerBanner,
    ],
  );

  const pointerToBoardAnchor = useCallback(
    (clientX: number, clientY: number, piece: BlockPiece, isTouch: boolean) => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const liftY = isTouch ? 58 : 0;
      const px = clientX;
      const py = clientY - liftY;
      if (px < rect.left - 18 || px > rect.right + 18 || py < rect.top - 18 || py > rect.bottom + 18) {
        return null;
      }
      const cellW = rect.width / BLOCKBLAST_SIZE;
      const cellH = rect.height / BLOCKBLAST_SIZE;
      const col = Math.floor((px - rect.left) / cellW);
      const row = Math.floor((py - rect.top) / cellH);
      return resolveSmartAnchor(board, piece, row, col);
    },
    [board],
  );

  // Listeners globais durante arrasto direto da bandeja
  useEffect(() => {
    if (!dragState) return;

    const onMove = (e: PointerEvent) => {
      const moved =
        dragState.hasMoved || Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 8;
      const anchor = pointerToBoardAnchor(e.clientX, e.clientY, dragState.piece, dragState.isTouch);
      setHoverAnchor(anchor);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              hasMoved: moved,
            }
          : null,
      );
    };

    const onUp = (e: PointerEvent) => {
      const anchor = pointerToBoardAnchor(e.clientX, e.clientY, dragState.piece, dragState.isTouch);
      if (dragState.hasMoved) {
        if (anchor && anchor.valid) {
          commitPlacement(dragState.trayIdx, anchor.row, anchor.col);
        } else if (anchor) {
          playFeel('error');
        }
      } else {
        // Toque rápido na peça da bandeja alterna seleção para modo toque-na-grade
        playFeel('select');
        setSelectedIdx((prev) => (prev === dragState.trayIdx ? null : dragState.trayIdx));
      }
      setDragState(null);
      setHoverAnchor(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [commitPlacement, dragState, pointerToBoardAnchor]);

  const previewMap = useMemo(() => {
    const map = new Map<string, 'valid' | 'invalid'>();
    if (!activePiece || !hoverAnchor) return map;
    const status = hoverAnchor.valid ? 'valid' : 'invalid';
    for (const offset of activePiece.cells) {
      const r = hoverAnchor.row + offset.row;
      const c = hoverAnchor.col + offset.col;
      if (r >= 0 && r < BLOCKBLAST_SIZE && c >= 0 && c < BLOCKBLAST_SIZE) {
        map.set(`${r},${c}`, status);
      }
    }
    return map;
  }, [activePiece, hoverAnchor]);

  const handleBoardCellClick = (row: number, col: number) => {
    if (result || pauseOverlay !== 'none' || selectedIdx === null) return;
    const piece = tray[selectedIdx];
    if (!piece) return;
    const resolved = resolveSmartAnchor(board, piece, row, col);
    if (resolved.valid) {
      commitPlacement(selectedIdx, resolved.row, resolved.col);
    } else {
      setHoverAnchor(resolved);
      playFeel('error');
    }
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const progressPct = Math.min(100, Math.round((score / targetScore) * 100));

  return (
    <div className="milkfed-bg relative flex h-[100dvh] w-full flex-col overflow-hidden">
      <GameHud
        title="Block Blast"
        levelLabel={`Nível ${level} • Meta ${targetScore}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('blockblast', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level, true)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2 px-3 py-2.5 pb-safe">
        {/* Placar + Progresso + Combo */}
        <section className="flex w-full flex-col gap-1.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
                Pontos
              </div>
              <div className="milkfed-text-primary font-mono text-base font-black">{score}</div>
            </div>

            <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
              <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
                <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>Meta</span>
              </div>
              <div className="font-mono text-base font-black text-[#FF6B00] dark:text-amber-400">
                {targetScore}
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

        {/* Grade 10×10 */}
        <div className="relative flex w-full items-center justify-center">
          <div
            ref={boardRef}
            onPointerLeave={() => {
              if (!dragState) setHoverAnchor(null);
            }}
            className="arcade-card-shadow aspect-square w-full max-w-[356px] touch-none rounded-3xl border-2 border-slate-700/80 bg-slate-900 p-2 shadow-xl"
          >
            <div className="grid h-full w-full grid-cols-10 grid-rows-10 gap-[3px]">
              {board.map((row, rIdx) =>
                row.map((color, cIdx) => {
                  const key = `${rIdx},${cIdx}`;
                  const preview = previewMap.get(key);
                  const isFlash = flashCells.has(key);

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Casa ${rIdx + 1}-${cIdx + 1}`}
                      onClick={() => handleBoardCellClick(rIdx, cIdx)}
                      onPointerEnter={() => {
                        if (!dragState && selectedIdx !== null && tray[selectedIdx]) {
                          setHoverAnchor(resolveSmartAnchor(board, tray[selectedIdx]!, rIdx, cIdx));
                        }
                      }}
                      className={`relative h-full w-full rounded-[5px] border transition-colors duration-100 ${
                        isFlash
                          ? 'scale-105 border-white bg-amber-300 shadow-md shadow-amber-300/80'
                          : color
                            ? `${BLOCK_STYLE[color]} shadow-xs`
                            : preview === 'valid'
                              ? 'border-emerald-300 bg-emerald-400/55'
                              : preview === 'invalid'
                                ? 'border-rose-400 bg-rose-500/45'
                                : 'border-slate-800 bg-slate-800/85'
                      }`}
                    />
                  );
                }),
              )}
            </div>
          </div>

          <AnimatePresence>
            {comboBanner && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.9 }}
                className="pointer-events-none absolute top-3 z-20 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-1.5 text-sm font-black text-white shadow-lg"
              >
                <Sparkles className="h-4 w-4" />
                <span>{comboBanner}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bandeja de 3 Peças */}
        <section className="w-full max-w-[364px]">
          <div className="milkfed-card grid grid-cols-3 gap-2 rounded-3xl border p-2.5 shadow-sm">
            {tray.map((piece, idx) => {
              const isSelected = activeTrayIdx === idx;
              const isDraggingThis = dragState?.trayIdx === idx && dragState.hasMoved;

              return (
                <div
                  key={piece?.id ?? `empty-${idx}`}
                  onPointerDown={(e) => {
                    if (!piece || result || pauseOverlay !== 'none') return;
                    e.preventDefault();
                    setDragState({
                      trayIdx: idx,
                      piece,
                      clientX: e.clientX,
                      clientY: e.clientY,
                      startX: e.clientX,
                      startY: e.clientY,
                      isTouch: e.pointerType === 'touch',
                      hasMoved: false,
                    });
                  }}
                  className={`flex h-24 touch-none items-center justify-center rounded-2xl border-2 p-2 transition-all select-none ${
                    !piece
                      ? 'border-dashed border-[var(--border-subtle)] opacity-35'
                      : isDraggingThis
                        ? 'scale-90 border-sky-400 bg-sky-500/10 opacity-40'
                        : isSelected
                          ? 'scale-[1.03] border-[#FF6B00] bg-orange-500/12 shadow-md'
                          : 'milkfed-elevated cursor-grab active:cursor-grabbing'
                  }`}
                >
                  {piece && (
                    <div
                      className="grid gap-[2px]"
                      style={{
                        gridTemplateColumns: `repeat(${piece.width}, 1fr)`,
                        gridTemplateRows: `repeat(${piece.height}, 1fr)`,
                      }}
                    >
                      {Array.from({ length: piece.height * piece.width }, (_, cellIdx) => {
                        const r = Math.floor(cellIdx / piece.width);
                        const c = cellIdx % piece.width;
                        const filled = piece.cells.some((p) => p.row === r && p.col === c);
                        const cellPx = Math.max(10, Math.min(16, Math.floor(64 / Math.max(piece.width, piece.height))));
                        return (
                          <div
                            key={cellIdx}
                            style={{ width: cellPx, height: cellPx }}
                            className={
                              filled
                                ? `rounded-[3px] border ${BLOCK_STYLE[piece.color]}`
                                : 'bg-transparent'
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="milkfed-text-secondary mt-1.5 text-center text-[13px] leading-snug font-semibold">
            Arraste uma peça até a grade OU toque na peça e toque onde encaixar
          </p>
        </section>
      </main>

      {/* Fantasma flutuante durante o arrasto direto */}
      {dragState && dragState.hasMoved && (
        <div
          className="pointer-events-none fixed z-40"
          style={{
            left: dragState.clientX,
            top: dragState.clientY - (dragState.isTouch ? 58 : 0),
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className="grid gap-[3px] opacity-90 drop-shadow-xl"
            style={{
              gridTemplateColumns: `repeat(${dragState.piece.width}, 28px)`,
              gridTemplateRows: `repeat(${dragState.piece.height}, 28px)`,
            }}
          >
            {Array.from(
              { length: dragState.piece.height * dragState.piece.width },
              (_, cellIdx) => {
                const r = Math.floor(cellIdx / dragState.piece.width);
                const c = cellIdx % dragState.piece.width;
                const filled = dragState.piece.cells.some((p) => p.row === r && p.col === c);
                return (
                  <div
                    key={cellIdx}
                    className={
                      filled
                        ? `h-7 w-7 rounded-md border ${BLOCK_STYLE[dragState.piece.color]}`
                        : 'bg-transparent'
                    }
                  />
                );
              },
            )}
          </div>
        </div>
      )}

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Block Blast"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level, true)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Explosão de Blocos!' : 'Sem Espaço!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Pontuação', value: score },
          { label: 'Meta', value: targetScore },
          { label: 'Linhas', value: linesTotal },
          { label: 'Recorde', value: bestScore },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level, true)}
        onBackToMenu={onBack}
      />
    </div>
  );
}
