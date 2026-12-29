import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import { type Difficulty } from '../../types/game';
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
  findAvailablePairs,
  generateMahjongBoard,
  getFreeTileIds,
  getMahjongBounds,
  getMahjongLayout,
  getRemainingTileCount,
  shuffleRemainingMahjongTiles,
  tilesMatch,
  type MahjongFace,
  type MahjongHintPair,
  type MahjongMoveRecord,
  type MahjongTile,
} from './engine';

interface MahjongGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface MahjongSavedSession {
  level: number;
  tiles: MahjongTile[];
  history: MahjongMoveRecord[];
  hintsUsed: number;
  shufflesUsed: number;
  elapsedSec: number;
}

const DOT_LAYOUTS: Record<number, Array<[number, number, string]>> = {
  1: [[50, 52, '#DC2626']],
  2: [[50, 32, '#047857'], [50, 72, '#1D4ED8']],
  3: [[28, 28, '#1D4ED8'], [50, 52, '#DC2626'], [72, 76, '#047857']],
  4: [[32, 32, '#1D4ED8'], [68, 32, '#047857'], [32, 72, '#047857'], [68, 72, '#1D4ED8']],
  5: [[30, 30, '#1D4ED8'], [70, 30, '#047857'], [50, 52, '#DC2626'], [30, 74, '#047857'], [70, 74, '#1D4ED8']],
  6: [[32, 26, '#047857'], [68, 26, '#047857'], [32, 52, '#DC2626'], [68, 52, '#DC2626'], [32, 78, '#DC2626'], [68, 78, '#DC2626']],
  7: [[28, 24, '#047857'], [50, 30, '#047857'], [72, 36, '#047857'], [32, 58, '#DC2626'], [68, 58, '#DC2626'], [32, 80, '#DC2626'], [68, 80, '#DC2626']],
  8: [[32, 22, '#1D4ED8'], [68, 22, '#1D4ED8'], [32, 42, '#1D4ED8'], [68, 42, '#1D4ED8'], [32, 62, '#1D4ED8'], [68, 62, '#1D4ED8'], [32, 82, '#1D4ED8'], [68, 82, '#1D4ED8']],
  9: [[26, 26, '#047857'], [50, 26, '#047857'], [74, 26, '#047857'], [26, 52, '#DC2626'], [50, 52, '#DC2626'], [74, 52, '#DC2626'], [26, 78, '#1D4ED8'], [50, 78, '#1D4ED8'], [74, 78, '#1D4ED8']],
};

const BAMBOO_LAYOUTS: Record<number, Array<[number, number, string]>> = {
  2: [[50, 30, '#047857'], [50, 70, '#1D4ED8']],
  3: [[50, 28, '#1D4ED8'], [32, 70, '#047857'], [68, 70, '#047857']],
  4: [[32, 30, '#1D4ED8'], [68, 30, '#047857'], [32, 70, '#047857'], [68, 70, '#1D4ED8']],
  5: [[26, 28, '#047857'], [74, 28, '#1D4ED8'], [50, 50, '#DC2626'], [26, 72, '#1D4ED8'], [74, 72, '#047857']],
  6: [[28, 30, '#047857'], [50, 30, '#047857'], [72, 30, '#047857'], [28, 70, '#1D4ED8'], [50, 70, '#1D4ED8'], [72, 70, '#1D4ED8']],
  7: [[50, 22, '#DC2626'], [28, 50, '#047857'], [50, 50, '#1D4ED8'], [72, 50, '#047857'], [28, 78, '#047857'], [50, 78, '#1D4ED8'], [72, 78, '#047857']],
  8: [[24, 28, '#047857'], [50, 28, '#047857'], [76, 28, '#047857'], [38, 52, '#DC2626'], [62, 52, '#DC2626'], [24, 76, '#1D4ED8'], [50, 76, '#1D4ED8'], [76, 76, '#1D4ED8']],
  9: [[26, 22, '#DC2626'], [50, 22, '#1D4ED8'], [74, 22, '#047857'], [26, 52, '#DC2626'], [50, 52, '#1D4ED8'], [74, 52, '#047857'], [26, 80, '#DC2626'], [50, 80, '#1D4ED8'], [74, 80, '#047857']],
};

const FLOWER_COLORS = ['#BE123C', '#7C3AED', '#047857', '#B45309'] as const;

function MahjongTileArt({ face }: { face: MahjongFace }) {
  if (face.suit === 'circle') {
    const dots = DOT_LAYOUTS[face.value] ?? DOT_LAYOUTS[1];
    const r = face.value === 1 ? 26 : face.value <= 3 ? 13 : face.value <= 5 ? 11 : 9.5;
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {dots.map(([cx, cy, color], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r={r} fill={color} />
            <circle cx={cx} cy={cy} r={r * 0.52} fill="#FFFBF2" />
            <circle cx={cx} cy={cy} r={r * 0.24} fill={color} />
          </g>
        ))}
      </svg>
    );
  }

  if (face.suit === 'bamboo') {
    if (face.value === 1) {
      return (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          <circle cx="50" cy="52" r="30" fill="#ECFDF5" stroke="#047857" strokeWidth="5" />
          <path d="M50 22 C66 40 66 64 50 82 C34 64 34 40 50 22Z" fill="#059669" />
          <circle cx="50" cy="52" r="7" fill="#DC2626" />
        </svg>
      );
    }
    const stalks = BAMBOO_LAYOUTS[face.value] ?? BAMBOO_LAYOUTS[2];
    const h = face.value >= 7 ? 20 : 28;
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {stalks.map(([cx, cy, color], idx) => (
          <g key={idx}>
            <rect x={cx - 5.5} y={cy - h / 2} width={11} height={h} rx="4" fill={color} />
            <rect x={cx - 6.5} y={cy - 1.5} width={13} height={3} rx="1" fill="#FFFBF2" opacity="0.85" />
          </g>
        ))}
      </svg>
    );
  }

  if (face.suit === 'character') {
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <text
          x="50"
          y="46"
          textAnchor="middle"
          fontSize="40"
          fontWeight="900"
          fill="#0F172A"
        >
          {face.label}
        </text>
        <text
          x="50"
          y="84"
          textAnchor="middle"
          fontSize="34"
          fontWeight="900"
          fill="#DC2626"
        >
          萬
        </text>
      </svg>
    );
  }

  if (face.suit === 'wind') {
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <polygon
          points="50,8 92,50 50,92 8,50"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="3"
        />
        <text
          x="50"
          y="67"
          textAnchor="middle"
          fontSize="52"
          fontWeight="900"
          fill="#1E3A8A"
        >
          {face.label}
        </text>
      </svg>
    );
  }

  if (face.suit === 'dragon') {
    if (face.value === 3) {
      return (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          <rect
            x="16"
            y="14"
            width="68"
            height="72"
            rx="10"
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="7"
          />
          <rect
            x="27"
            y="25"
            width="46"
            height="50"
            rx="6"
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        </svg>
      );
    }
    const color = face.value === 1 ? '#DC2626' : '#047857';
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <text
          x="50"
          y="69"
          textAnchor="middle"
          fontSize="58"
          fontWeight="900"
          fill={color}
        >
          {face.label}
        </text>
      </svg>
    );
  }

  // Flower (geometric botanical SVG)
  const petalColor = FLOWER_COLORS[(face.value - 1) % FLOWER_COLORS.length];
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="50"
          cy="30"
          rx="11"
          ry="18"
          fill={petalColor}
          opacity="0.9"
          transform={`rotate(${deg} 50 52)`}
        />
      ))}
      <circle cx="50" cy="52" r="10" fill="#FBBF24" />
      <text x="16" y="22" fontSize="18" fontWeight="900" fill={petalColor}>
        {face.value}
      </text>
    </svg>
  );
}

export function MahjongGame({ difficulty, onBack }: MahjongGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel =
    (progress as unknown as Record<string, typeof progress.arrows | undefined>).mahjong?.[difficulty]
      ?.level ?? 1;
  const sessionKey = buildSessionKey('mahjong' as never, difficulty);
  const layoutSpec = useMemo(() => getMahjongLayout(difficulty), [difficulty]);

  const [boot] = useState<MahjongSavedSession>(() => {
    const saved = loadGameSession<MahjongSavedSession>(sessionKey);
    if (
      saved &&
      Array.isArray(saved.tiles) &&
      saved.tiles.length === layoutSpec.tileCount &&
      getRemainingTileCount(saved.tiles) > 0
    ) {
      return saved;
    }
    const gen = generateMahjongBoard(difficulty, initialLevel);
    return {
      level: initialLevel,
      tiles: gen.tiles,
      history: [],
      hintsUsed: 0,
      shufflesUsed: 0,
      elapsedSec: 0,
    };
  });

  const [level, setLevel] = useState(boot.level);
  const [tiles, setTiles] = useState<MahjongTile[]>(boot.tiles);
  const [history, setHistory] = useState<MahjongMoveRecord[]>(boot.history);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hintPair, setHintPair] = useState<MahjongHintPair | null>(null);
  const [hintsUsed, setHintsUsed] = useState(boot.hintsUsed);
  const [shufflesUsed, setShufflesUsed] = useState(boot.shufflesUsed);
  const [elapsedSec, setElapsedSec] = useState(boot.elapsedSec);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    subtitle: string;
  } | null>(null);

  const freeIds = useMemo(() => getFreeTileIds(tiles), [tiles]);
  const availablePairs = useMemo(() => findAvailablePairs(tiles), [tiles]);
  const remaining = useMemo(() => getRemainingTileCount(tiles), [tiles]);
  const bounds = useMemo(() => getMahjongBounds(tiles), [tiles]);
  const isDeadlocked = remaining > 0 && availablePairs.length === 0;

  useEffect(() => {
    if (pauseOverlay !== 'none' || result) return;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [pauseOverlay, result]);

  useEffect(() => {
    if (result || remaining === 0) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<MahjongSavedSession>(sessionKey, {
        level,
        tiles,
        history,
        hintsUsed,
        shufflesUsed,
        elapsedSec,
      });
    }
  }, [elapsedSec, hintsUsed, history, level, remaining, result, sessionKey, shufflesUsed, tiles]);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearGameSession(sessionKey);
      const gen = generateMahjongBoard(difficulty, nextLevel);
      setLevel(nextLevel);
      setTiles(gen.tiles);
      setHistory([]);
      setSelectedId(null);
      setHintPair(null);
      setHintsUsed(0);
      setShufflesUsed(0);
      setElapsedSec(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [difficulty, sessionKey],
  );

  const handleTileClick = (tile: MahjongTile) => {
    if (result || pauseOverlay !== 'none' || tile.removed) return;
    if (!freeIds.has(tile.id)) {
      playFeel('error');
      return;
    }

    if (selectedId === tile.id) {
      audioEngine.playTap();
      setSelectedId(null);
      return;
    }

    if (selectedId === null) {
      audioEngine.playTap();
      setSelectedId(tile.id);
      return;
    }

    const first = tiles.find((t) => t.id === selectedId);
    if (!first || first.removed) {
      setSelectedId(tile.id);
      return;
    }

    if (tilesMatch(first.face, tile.face)) {
      const nextTiles = tiles.map((t) =>
        t.id === first.id || t.id === tile.id ? { ...t, removed: true } : t,
      );
      const nextRemaining = remaining - 2;
      setTiles(nextTiles);
      setHistory((h) => [...h, { tileAId: first.id, tileBId: tile.id }]);
      setSelectedId(null);
      setHintPair(null);

      if (nextRemaining === 0) {
        const stars = hintsUsed === 0 && shufflesUsed === 0 ? 3 : shufflesUsed <= 1 ? 2 : 1;
        const score = Math.max(
          400,
          layoutSpec.tileCount * 25 - hintsUsed * 40 - shufflesUsed * 80 - elapsedSec,
        );
        completeLevel('mahjong' as never, difficulty, stars, score);
        playFeel('victory');
        setResult({
          won: true,
          stars,
          subtitle:
            hintsUsed === 0 && shufflesUsed === 0
              ? 'Tabuleiro limpo sem dicas nem embaralhar!'
              : 'Todos os pares combinados com maestria!',
        });
      } else {
        playFeel('combo');
      }
    } else {
      audioEngine.playTap();
      setSelectedId(tile.id);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || result || pauseOverlay !== 'none') return;
    const last = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTiles((prev) =>
      prev.map((t) =>
        t.id === last.tileAId || t.id === last.tileBId ? { ...t, removed: false } : t,
      ),
    );
    setSelectedId(null);
    setHintPair(null);
    audioEngine.playTap();
  };

  const handleHint = () => {
    if (availablePairs.length === 0 || result || pauseOverlay !== 'none') return;
    const pick = availablePairs[0];
    setHintPair(pick);
    setSelectedId(pick.aId);
    setHintsUsed((n) => n + 1);
    playFeel('select');
  };

  const handleShuffle = () => {
    if (remaining < 2 || result || pauseOverlay !== 'none') return;
    const next = shuffleRemainingMahjongTiles(
      tiles,
      Date.now() + shufflesUsed * 997 + level * 31,
    );
    setTiles(next);
    setSelectedId(null);
    setHintPair(null);
    setShufflesUsed((n) => n + 1);
    playFeel('drop');
  };

  const handleConfirmSurrender = () => {
    clearGameSession(sessionKey);
    recordDefeat();
    setPauseOverlay('none');
    setResult({
      won: false,
      stars: 0,
      subtitle: 'Partida encerrada. Tente uma nova formação!',
    });
  };

  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;

  // Responsive board math using virtual coordinate box
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const depthUnit = 0.22; // half-tile units of visual 3D offset per layer
  const padX = 0.3 + bounds.maxLayer * depthUnit;
  const padY = 0.3 + bounds.maxLayer * depthUnit;
  const totalW = spanX + padX;
  const totalH = spanY + padY;

  // Sort draw order so higher layers and lower-right tiles overlap naturally
  const orderedTiles = useMemo(
    () =>
      tiles
        .filter((t) => !t.removed)
        .sort((a, b) => a.layer - b.layer || a.y - b.y || a.x - b.x),
    [tiles],
  );

  return (
    <GameBackdrop backgroundUrl="/backgrounds/backgammon-bg.webp" overlayClassName="bg-slate-950/35 dark:bg-slate-950/60">
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <GameHud
          title="Mahjong"
          levelLabel={`${layoutSpec.label} • ${remaining} peças • ${availablePairs.length} pares`}
          difficulty={difficulty}
          paused={pauseOverlay === 'paused'}
          onBack={onBack}
          onPause={() => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => startLevel(level)}
        />

        {/* Barra de ações */}
        <div className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-1.5 px-2.5 py-2 sm:px-3 sm:gap-2">
          <div className="milkfed-card flex shrink-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-[13px] font-black sm:px-3">
            <span className="milkfed-text-secondary hidden sm:inline">Tempo</span>
            <span className="milkfed-text-primary font-mono text-sm tabular-nums">
              {String(min).padStart(2, '0')}:{String(sec).padStart(2, '0')}
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Desfazer par"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="milkfed-elevated milkfed-text-primary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border px-2 text-[13px] font-extrabold active:scale-95 disabled:opacity-40 sm:px-2.5"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Desfazer</span>
            </button>

            <button
              type="button"
              aria-label="Mostrar dica"
              onClick={handleHint}
              disabled={availablePairs.length === 0}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl bg-amber-400 px-2.5 text-[13px] font-black text-slate-950 active:scale-95 disabled:opacity-40 sm:px-3"
            >
              <Lightbulb className="h-4 w-4" />
              <span>Dica</span>
            </button>

            <button
              type="button"
              aria-label="Embaralhar peças restantes"
              onClick={handleShuffle}
              disabled={remaining < 2}
              className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border px-2.5 text-[13px] font-black active:scale-95 disabled:opacity-40 sm:px-3 ${
                isDeadlocked
                  ? 'border-rose-500 bg-rose-600 text-white animate-pulse'
                  : 'milkfed-elevated milkfed-text-primary'
              }`}
            >
              <Shuffle className="h-4 w-4" />
              <span>Embaralhar</span>
            </button>
          </div>
        </div>

        {isDeadlocked && (
          <div className="mx-auto mb-1 shrink-0 rounded-xl bg-rose-600 px-3.5 py-1.5 text-[13px] font-black text-white shadow">
            Sem pares livres — toque em Embaralhar para continuar!
          </div>
        )}

        {/* Tabuleiro 3D em camadas */}
        <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 items-center justify-center overflow-hidden p-2 sm:p-4">
          <div
            data-mahjong-board="true"
            style={{
              aspectRatio: `${totalW} / ${totalH}`,
              maxHeight: '100%',
              maxWidth: '100%',
            }}
            className="relative w-full"
          >
            {orderedTiles.map((tile) => {
              const isFree = freeIds.has(tile.id);
              const isSelected = selectedId === tile.id;
              const isHinted =
                hintPair !== null && (hintPair.aId === tile.id || hintPair.bId === tile.id);

              const leftPct = ((tile.x - bounds.minX + tile.layer * depthUnit) / totalW) * 100;
              const topPct = ((tile.y - bounds.minY + (bounds.maxLayer - tile.layer) * depthUnit) / totalH) * 100;
              const widthPct = (1.92 / totalW) * 100;
              const heightPct = (1.92 / totalH) * 100;
              const zIndex = tile.layer * 200 + tile.y * 10 + tile.x + (isSelected ? 1000 : 0);

              return (
                <button
                  key={tile.id}
                  type="button"
                  data-mahjong-tile={tile.id}
                  data-layer={tile.layer}
                  data-free={isFree ? 'true' : 'false'}
                  aria-label={`Peça ${tile.face.suit} ${tile.face.label}, camada ${tile.layer + 1}${isFree ? ', livre' : ', bloqueada'}`}
                  onClick={() => handleTileClick(tile)}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                    zIndex,
                  }}
                  className={`absolute flex items-center justify-center overflow-hidden rounded-[6px] border p-[2px] transition-transform sm:rounded-lg ${
                    isSelected
                      ? '-translate-y-0.5 scale-[1.04] border-amber-500 bg-amber-50 ring-2 ring-amber-400 shadow-lg'
                      : isHinted
                        ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400 shadow-md'
                        : isFree
                          ? 'border-amber-900/35 bg-[#FFFDF7] shadow-[2px_3px_0_0_#14532D,3px_5px_8px_rgba(0,0,0,0.38)] hover:-translate-y-0.5 active:scale-95'
                          : 'border-stone-500/50 bg-[#DDD6C7] opacity-80 shadow-[2px_3px_0_0_#44403C]'
                  }`}
                >
                  <div className="flex h-full w-full items-center justify-center rounded-[4px] border border-black/5 bg-white/80 p-[1px]">
                    <MahjongTileArt face={tile.face} />
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Mahjong"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Vitória no Mahjong!' : 'Partida Encerrada'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Tempo', value: `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}` },
          { label: 'Dicas', value: hintsUsed },
        ]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
