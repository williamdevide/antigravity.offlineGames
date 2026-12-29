import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FlipHorizontal2, Lightbulb, RotateCcw, RotateCw } from 'lucide-react';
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
  applyTangramHint,
  createInitialTangramPieces,
  findSnapMatch,
  flipTangramPiece,
  getSilhouetteBounds,
  getTangramSilhouetteByIndex,
  getTangramSilhouettesForDifficulty,
  getWorldPolygon,
  isTangramSolved,
  polygonToSvgPoints,
  rotateTangramPiece,
  TANGRAM_PIECE_COLORS,
  type TangramPieceId,
  type TangramPieceState,
} from './engine';

interface TangramGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface SavedTangramSession {
  level: number;
  pieces: TangramPieceState[];
  moves: number;
  hintsUsed: number;
}

interface DragInfo {
  pieceId: TangramPieceId;
  pointerId: number;
  offsetX: number;
  offsetY: number;
}

const MAX_HINTS = 3;

export function TangramGame({ difficulty, onBack }: TangramGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const gameProgressMap = (
    progress as unknown as Record<string, Record<Difficulty, DifficultyProgress> | undefined>
  ).tangram;
  const diffProgress = gameProgressMap?.[difficulty];
  const initialLevel = diffProgress?.level ?? 1;
  const totalInDiff = getTangramSilhouettesForDifficulty(difficulty).length;
  const sessionKey = buildSessionKey('tangram' as never, difficulty);

  const [initialBoot] = useState<SavedTangramSession>(() => {
    const saved = loadGameSession<SavedTangramSession>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.pieces) &&
      saved.pieces.length === 7 &&
      !isTangramSolved(saved.pieces)
    ) {
      return saved;
    }
    const sil = getTangramSilhouetteByIndex(difficulty, initialLevel);
    return {
      level: initialLevel,
      pieces: createInitialTangramPieces(sil),
      moves: 0,
      hintsUsed: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [pieces, setPieces] = useState<TangramPieceState[]>(initialBoot.pieces);
  const [selectedId, setSelectedId] = useState<TangramPieceId | null>(null);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [hintsUsed, setHintsUsed] = useState(initialBoot.hintsUsed);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; subtitle: string } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragInfo | null>(null);

  const silhouette = useMemo(() => getTangramSilhouetteByIndex(difficulty, level), [difficulty, level]);
  const lockedCount = useMemo(() => pieces.filter((p) => p.locked).length, [pieces]);

  const viewBox = useMemo(() => {
    const b = getSilhouetteBounds(silhouette);
    const minX = Math.min(-4.2, b.minX - 1.1);
    const maxX = Math.max(4.2, b.maxX + 1.1);
    const minY = Math.min(-3.6, b.minY - 0.9);
    const trayBottom = Math.max(b.maxY + 4.8, 6.8);
    return {
      x: minX,
      y: minY,
      w: maxX - minX,
      h: trayBottom - minY,
    };
  }, [silhouette]);

  useEffect(() => {
    if (result || isTangramSolved(pieces)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<SavedTangramSession>(sessionKey, {
        level,
        pieces,
        moves,
        hintsUsed,
      });
    }
  }, [hintsUsed, level, moves, pieces, result, sessionKey]);

  const checkVictory = useCallback(
    (nextPieces: TangramPieceState[], nextMoves: number, nextHintsUsed: number) => {
      if (!isTangramSolved(nextPieces)) return;
      const stars = nextHintsUsed === 0 ? 3 : nextHintsUsed === 1 ? 2 : 1;
      const score = Math.max(200, 1000 - nextHintsUsed * 150 - Math.max(0, nextMoves - 12) * 10);
      completeLevel('tangram' as never, difficulty, stars, score);
      playFeel('victory');
      setSelectedId(null);
      setResult({
        won: true,
        stars,
        subtitle: `Silhueta "${silhouette.name}" montada com todas as 7 peças!`,
      });
    },
    [completeLevel, difficulty, silhouette.name],
  );

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const nextSil = getTangramSilhouetteByIndex(difficulty, nextLevel);
      setLevel(nextLevel);
      setPieces(createInitialTangramPieces(nextSil));
      setSelectedId(null);
      setMoves(0);
      setHintsUsed(0);
      setPauseOverlay('none');
      setResult(null);
      dragRef.current = null;
    },
    [difficulty, sessionKey],
  );

  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  };

  const handlePiecePointerDown = (e: React.PointerEvent<SVGPolygonElement>, id: TangramPieceId) => {
    if (result || pauseOverlay !== 'none') return;
    const target = pieces.find((p) => p.id === id);
    if (!target || target.locked) return;

    const svgPt = clientToSvg(e.clientX, e.clientY);
    if (!svgPt) return;

    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    playFeel('select');
    setSelectedId(id);
    dragRef.current = {
      pieceId: id,
      pointerId: e.pointerId,
      offsetX: target.x - svgPt.x,
      offsetY: target.y - svgPt.y,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || result || pauseOverlay !== 'none') return;
    const svgPt = clientToSvg(e.clientX, e.clientY);
    if (!svgPt) return;

    const nx = Math.max(viewBox.x + 0.4, Math.min(viewBox.x + viewBox.w - 0.4, svgPt.x + drag.offsetX));
    const ny = Math.max(viewBox.y + 0.4, Math.min(viewBox.y + viewBox.h - 0.4, svgPt.y + drag.offsetY));

    setPieces((prev) =>
      prev.map((p) => (p.id === drag.pieceId && !p.locked ? { ...p, x: nx, y: ny } : p)),
    );
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Capture may already be released
    }

    const draggedPiece = pieces.find((p) => p.id === drag.pieceId);
    if (!draggedPiece || draggedPiece.locked) return;

    const snap = findSnapMatch(draggedPiece, pieces, silhouette, 0.72);
    if (snap) {
      const nextPieces = pieces.map((p) =>
        p.id === draggedPiece.id
          ? {
              ...p,
              x: snap.x,
              y: snap.y,
              rot: snap.rot,
              flipped: snap.flipped,
              locked: true,
              matchedSlotId: snap.id,
            }
          : p,
      );
      const nextMoves = moves + 1;
      setPieces(nextPieces);
      setMoves(nextMoves);
      setSelectedId(null);
      playFeel('combo');
      checkVictory(nextPieces, nextMoves, hintsUsed);
    } else {
      setMoves((m) => m + 1);
      playFeel('tap');
    }
  };

  const applyTransformToSelected = (fn: (p: TangramPieceState) => TangramPieceState) => {
    if (!selectedId || result || pauseOverlay !== 'none') return;
    const current = pieces.find((p) => p.id === selectedId);
    if (!current || current.locked) return;

    const transformed = fn(current);
    const snap = findSnapMatch(transformed, pieces, silhouette, 0.65);

    const nextPieces = pieces.map((p) => {
      if (p.id !== selectedId) return p;
      if (snap) {
        return {
          ...transformed,
          x: snap.x,
          y: snap.y,
          rot: snap.rot,
          flipped: snap.flipped,
          locked: true,
          matchedSlotId: snap.id,
        };
      }
      return transformed;
    });

    const nextMoves = moves + 1;
    setPieces(nextPieces);
    setMoves(nextMoves);
    if (snap) {
      setSelectedId(null);
      playFeel('combo');
      checkVictory(nextPieces, nextMoves, hintsUsed);
    } else {
      playFeel('tap');
    }
  };

  const handleHint = () => {
    if (hintsUsed >= MAX_HINTS || result || pauseOverlay !== 'none') return;
    const res = applyTangramHint(pieces, silhouette);
    if (!res.hintedId) return;
    try {
      audioEngine.playHint();
    } catch {
      // Audio unavailable
    }
    const nextHints = hintsUsed + 1;
    const nextMoves = moves + 1;
    setPieces(res.pieces);
    setHintsUsed(nextHints);
    setMoves(nextMoves);
    setSelectedId(null);
    checkVictory(res.pieces, nextMoves, nextHints);
  };

  const handleSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    recordDefeat(0);
    onBack();
  };

  const selectedPiece = pieces.find((p) => p.id === selectedId && !p.locked) ?? null;

  // Render locked pieces below, active/selected piece on top
  const orderedPieces = useMemo(() => {
    return [...pieces].sort((a, b) => {
      if (a.id === selectedId) return 1;
      if (b.id === selectedId) return -1;
      if (a.locked !== b.locked) return a.locked ? -1 : 1;
      return 0;
    });
  }, [pieces, selectedId]);

  const hintsLeft = MAX_HINTS - hintsUsed;

  return (
    <GameBackdrop backgroundUrl="/backgrounds/arrows-bg.webp">
      <GameHud
        title="Tangram"
        levelLabel={`Figura ${((level - 1) % totalInDiff) + 1}/${totalInDiff} • ${silhouette.name}`}
        difficulty={difficulty}
        difficultyLabelOverride={DIFFICULTY_LABELS[difficulty]}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={() => setPauseOverlay((m) => (m === 'none' ? 'paused' : 'none'))}
        onSurrender={() => setPauseOverlay('confirm_surrender')}
        onRestart={() => startLevel(level)}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-between gap-2 overflow-x-hidden px-3 py-2.5 pb-safe">
        <section className="grid w-full grid-cols-3 gap-2">
          <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
            <div className="milkfed-text-secondary flex items-center justify-center gap-1 text-[13px] font-extrabold uppercase">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>Encaixes</span>
            </div>
            <div className="milkfed-text-primary font-mono text-base font-black">
              {lockedCount}/7
            </div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
              Figura
            </div>
            <div className="milkfed-text-primary truncate text-sm font-black">
              {silhouette.name}
            </div>
          </div>

          <div className="milkfed-card rounded-2xl border px-2 py-1.5 text-center shadow-xs">
            <div className="milkfed-text-secondary text-[13px] font-extrabold uppercase">
              Ações
            </div>
            <div className="milkfed-text-primary font-mono text-base font-black">{moves}</div>
          </div>
        </section>

        {/* Palco SVG interativo com silhueta + bandeja de 7 peças */}
        <section className="flex min-h-0 w-full flex-1 items-center justify-center">
          <div className="arcade-card-shadow flex h-full max-h-[540px] w-full max-w-[380px] items-center justify-center overflow-hidden rounded-3xl border-2 border-slate-700/75 bg-slate-900/92 p-1.5 shadow-2xl">
            <svg
              ref={svgRef}
              viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerCancel={handleSvgPointerUp}
              className="h-full w-full touch-none select-none"
              aria-label={`Tabuleiro Tangram - ${silhouette.name}`}
            >
              {/* Divisória sutil entre silhueta e bandeja */}
              <line
                x1={viewBox.x + 0.4}
                y1={Math.max(getSilhouetteBounds(silhouette).maxY + 0.65, 2.75)}
                x2={viewBox.x + viewBox.w - 0.4}
                y2={Math.max(getSilhouetteBounds(silhouette).maxY + 0.65, 2.75)}
                stroke="rgba(148, 163, 184, 0.3)"
                strokeWidth={0.05}
                strokeDasharray="0.2 0.2"
              />

              {/* Silhueta-alvo composta (sem sobreposição) */}
              <g>
                {silhouette.pieces.map((slot) => (
                  <polygon
                    key={`sil-${slot.id}`}
                    points={polygonToSvgPoints(getWorldPolygon(slot))}
                    fill="#020617"
                    stroke={difficulty === 'easy' ? 'rgba(148,163,184,0.45)' : 'rgba(51,65,85,0.65)'}
                    strokeWidth={difficulty === 'easy' ? 0.045 : 0.02}
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* 7 Peças coloridas interativas */}
              {orderedPieces.map((piece) => {
                const poly = getWorldPolygon(piece);
                const colors = TANGRAM_PIECE_COLORS[piece.id];
                const isSelected = selectedId === piece.id && !piece.locked;

                return (
                  <polygon
                    key={piece.id}
                    points={polygonToSvgPoints(poly)}
                    fill={colors.fill}
                    stroke={piece.locked ? '#FFFFFF' : isSelected ? '#FDE047' : colors.stroke}
                    strokeWidth={isSelected ? 0.11 : piece.locked ? 0.055 : 0.05}
                    strokeLinejoin="round"
                    opacity={piece.locked ? 0.98 : 0.92}
                    onPointerDown={(e) => handlePiecePointerDown(e, piece.id)}
                    className={piece.locked ? '' : 'cursor-grab active:cursor-grabbing'}
                  />
                );
              })}
            </svg>
          </div>
        </section>

        {/* Controles táteis Rotacionar 45°, Espelhar, Dica */}
        <section className="flex w-full max-w-[380px] flex-col gap-1.5">
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={!selectedPiece}
              aria-label="Girar 45 graus para esquerda"
              onClick={() => applyTransformToSelected((p) => rotateTangramPiece(p, -1))}
              className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 py-1.5 text-[13px] font-black shadow-xs disabled:opacity-40"
            >
              <RotateCcw className="h-4.5 w-4.5" />
              <span>-45°</span>
            </button>

            <button
              type="button"
              disabled={!selectedPiece}
              aria-label="Girar 45 graus para direita"
              onClick={() => applyTransformToSelected((p) => rotateTangramPiece(p, 1))}
              className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 py-1.5 text-[13px] font-black shadow-xs disabled:opacity-40"
            >
              <RotateCw className="h-4.5 w-4.5" />
              <span>+45°</span>
            </button>

            <button
              type="button"
              disabled={!selectedPiece}
              aria-label="Espelhar peça selecionada"
              onClick={() => applyTransformToSelected(flipTangramPiece)}
              className="milkfed-elevated milkfed-text-primary flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 py-1.5 text-[13px] font-black shadow-xs disabled:opacity-40"
            >
              <FlipHorizontal2 className="h-4.5 w-4.5" />
              <span>Espelhar</span>
            </button>

            <button
              type="button"
              disabled={hintsLeft <= 0}
              aria-label="Usar dica"
              onClick={handleHint}
              className="arcade-btn-3d flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl border-b-amber-700 bg-amber-500 px-1 py-1.5 text-[13px] font-black text-slate-950 shadow-sm disabled:opacity-40"
            >
              <Lightbulb className="h-4.5 w-4.5" />
              <span>Dica ({hintsLeft})</span>
            </button>
          </div>

          <p className="milkfed-text-secondary text-center text-[13px] leading-snug font-semibold">
            Arraste as peças sobre a sombra • use ±45° e Espelhar para encaixar
          </p>
        </section>
      </main>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Tangram"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title="Obra-Prima Completa!"
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Figura', value: silhouette.name },
          { label: 'Peças', value: '7/7' },
          { label: 'Ações', value: moves },
          { label: 'Dicas', value: hintsUsed },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
