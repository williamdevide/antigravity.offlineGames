import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Grid3X3, Hash, Heart, Lightbulb, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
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
  ARROW_INK_COLOR,
  canArrowEscape,
  generateArrowsLevel,
  getDirectionVector,
  getGridDimensionsForDifficulty,
  getHintArrow,
  type ArrowEntity,
  type ArrowsLevel,
  type Point,
} from './engine';
import {
  getArrowRaySegment,
  getArrowTrack,
  getExitTravelDistance,
  sampleTrackSlice,
} from './pathAnimation';

interface ArrowsGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface ArrowsSavedSession {
  levelData: ArrowsLevel;
  removedIds: Record<string, boolean>;
  lives: number;
  hintsLeft: number;
  showGuides: boolean;
}

interface ExitingAnim {
  arrow: ArrowEntity;
  track: Point[];
  totalTravel: number;
  arcLen: number;
  startTime: number;
  speedCellsPerSec: number;
  accelMs: number;
}

const MAX_LIVES = 3;
const MAX_HINTS = 3;
const RAY_GRID_DURATION_SEC = 5;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.2;

function buildHeadFromVector(hx: number, hy: number, dx: number, dy: number, size = 0.46): string {
  const px = -dy;
  const py = dx;
  const tipX = hx + dx * size * 0.88;
  const tipY = hy + dy * size * 0.88;
  const wingBackX = hx - dx * size * 0.56;
  const wingBackY = hy - dy * size * 0.56;
  const notchX = hx - dx * size * 0.22;
  const notchY = hy - dy * size * 0.22;
  const leftX = wingBackX + px * size * 0.82;
  const leftY = wingBackY + py * size * 0.82;
  const rightX = wingBackX - px * size * 0.82;
  const rightY = wingBackY - py * size * 0.82;
  return `${tipX},${tipY} ${leftX},${leftY} ${notchX},${notchY} ${rightX},${rightY}`;
}

function computeNaturalTravel(elapsedMs: number, speed: number, accelMs: number): number {
  const sec = elapsedMs / 1000;
  const accelSec = accelMs / 1000;
  if (sec <= accelSec) {
    // Arranque suave com aceleração linear: integral de (speed * t / accelSec) dt
    return 0.5 * (speed / accelSec) * sec * sec;
  }
  const distDuringAccel = 0.5 * speed * accelSec;
  return distDuringAccel + speed * (sec - accelSec);
}

const StaticGuidesLayer = memo(function StaticGuidesLayer({
  cols,
  rows,
  visible,
}: {
  cols: number;
  rows: number;
  visible: boolean;
}) {
  if (!visible) return null;
  const dots: React.ReactNode[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      dots.push(
        <circle key={`dot-${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.055} fill="#CBD5E1" />,
      );
    }
  }
  return <g className="pointer-events-none">{dots}</g>;
});

const RayGridLayer = memo(function RayGridLayer({
  arrows,
  cols,
  rows,
  strokeW,
  visible,
}: {
  arrows: readonly ArrowEntity[];
  cols: number;
  rows: number;
  strokeW: number;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <g className="pointer-events-none">
      {arrows.map((arrow) => {
        const seg = getArrowRaySegment(arrow, cols, rows);
        return (
          <line
            key={`ray-${arrow.id}`}
            data-ray-guide="true"
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke="#2563EB"
            strokeOpacity={0.62}
            strokeWidth={Math.max(0.075, strokeW * 0.34)}
            strokeDasharray="0.22 0.16"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
});

const ActiveArrowsLayer = memo(function ActiveArrowsLayer({
  arrows,
  errorId,
  hintId,
  strokeW,
  headSize,
  onTapArrow,
}: {
  arrows: readonly ArrowEntity[];
  errorId: string | null;
  hintId: string | null;
  strokeW: number;
  headSize: number;
  onTapArrow: (arrow: ArrowEntity) => void;
}) {
  return (
    <>
      {arrows.map((arrow) => {
        const isError = errorId === arrow.id;
        const isHint = hintId === arrow.id;
        const vec = getDirectionVector(arrow.dir);
        const head = arrow.cells[arrow.cells.length - 1];

        const pointsStr = arrow.cells
          .map((p, idx) => {
            if (idx === arrow.cells.length - 1) {
              return `${p.x + 0.5 - vec.x * 0.22},${p.y + 0.5 - vec.y * 0.22}`;
            }
            return `${p.x + 0.5},${p.y + 0.5}`;
          })
          .join(' ');

        const strokeColor = isError ? '#EF4444' : isHint ? '#10B981' : ARROW_INK_COLOR;

        const animateTarget = isError
          ? {
              x: [0, vec.x * 0.2, -vec.x * 0.14, vec.x * 0.08, 0],
              y: [0, vec.y * 0.2, -vec.y * 0.14, vec.y * 0.08, 0],
            }
          : { x: 0, y: 0 };

        return (
          <motion.g
            key={arrow.id}
            animate={animateTarget}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={() => onTapArrow(arrow)}
            className="cursor-pointer"
          >
            <polyline
              points={pointsStr}
              fill="none"
              stroke="transparent"
              strokeWidth={0.78}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {isHint && (
              <polyline
                points={pointsStr}
                fill="none"
                stroke="#34D399"
                strokeOpacity={0.42}
                strokeWidth={0.56}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            <polyline
              points={pointsStr}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <polygon
              points={buildHeadFromVector(
                head.x + 0.5 + vec.x * 0.02,
                head.y + 0.5 + vec.y * 0.02,
                vec.x,
                vec.y,
                headSize,
              )}
              fill={strokeColor}
            />
          </motion.g>
        );
      })}
    </>
  );
});

export function ArrowsGame({ difficulty, onBack }: ArrowsGameProps) {
  const { progress, completeLevel, recordDefeat, gridFormatMode } = useGameStore();
  const initialLevel = progress.arrows[difficulty].level;
  const expectedDims = useMemo(
    () => getGridDimensionsForDifficulty(difficulty, gridFormatMode),
    [difficulty, gridFormatMode],
  );
  const sessionKey = buildSessionKey('arrows', `${difficulty}-${gridFormatMode}`);

  const [initialBoot] = useState<ArrowsSavedSession>(() => {
    const saved = loadGameSession<ArrowsSavedSession>(sessionKey);
    if (
      saved &&
      saved.levelData &&
      saved.levelData.cols === expectedDims.cols &&
      saved.levelData.rows === expectedDims.rows &&
      saved.lives > 0 &&
      Object.keys(saved.removedIds ?? {}).length < saved.levelData.arrows.length
    ) {
      return saved;
    }
    return {
      levelData: generateArrowsLevel(difficulty, initialLevel, gridFormatMode),
      removedIds: {},
      lives: MAX_LIVES,
      hintsLeft: MAX_HINTS,
      showGuides: true,
    };
  });

  const [levelData, setLevelData] = useState<ArrowsLevel>(initialBoot.levelData);
  const [removedIds, setRemovedIds] = useState<Record<string, boolean>>(initialBoot.removedIds);
  const [exitingIds, setExitingIds] = useState<string[]>([]);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [hintId, setHintId] = useState<string | null>(null);
  const [lives, setLives] = useState(initialBoot.lives);
  const [hintsLeft, setHintsLeft] = useState(initialBoot.hintsLeft);
  const [showGuides, setShowGuides] = useState(initialBoot.showGuides);
  const [rayGridSecondsLeft, setRayGridSecondsLeft] = useState(0);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{ won: boolean; stars: number; lostStars?: number } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [touchIndicator, setTouchIndicator] = useState<{
    active: boolean;
    releasing: boolean;
    x: number;
    y: number;
    pressure: number;
    burstKey: number;
  }>({ active: false, releasing: false, x: 0, y: 0, pressure: 0.45, burstKey: 0 });
  const touchReleaseTimerRef = useRef<number | null>(null);
  const [boardCssSize, setBoardCssSize] = useState<{ width: number; height: number }>({
    width: 340,
    height: Math.round((340 * expectedDims.rows) / expectedDims.cols),
  });

  const arenaRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const exitingAnimsRef = useRef<Map<string, ExitingAnim>>(new Map());
  const exitingDomRefs = useRef<
    Map<
      string,
      {
        group: SVGGElement | null;
        line: SVGPolylineElement | null;
        head: SVGPolygonElement | null;
      }
    >
  >(new Map());
  const rafRef = useRef<number | null>(null);
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const levelDataRef = useRef(levelData);
  levelDataRef.current = levelData;
  const removedIdsRef = useRef(removedIds);
  removedIdsRef.current = removedIds;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    pinchDist: number;
    pinchScale: number;
    moved: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);

  // Salva estado da partida em andamento no localStorage para retomada exata
  useEffect(() => {
    if (result || lives <= 0) return;
    const removedCount = Object.keys(removedIds).length;
    if (removedCount >= levelData.arrows.length) return;
    saveGameSession<ArrowsSavedSession>(sessionKey, {
      levelData,
      removedIds,
      lives,
      hintsLeft,
      showGuides,
    });
  }, [hintsLeft, levelData, lives, removedIds, result, sessionKey, showGuides]);

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  // Cronômetro regressivo de 5 segundos para o botão Grade (#)
  useEffect(() => {
    if (rayGridSecondsLeft <= 0 || pauseOverlay !== 'none') return;
    const timer = window.setInterval(() => {
      setRayGridSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rayGridSecondsLeft > 0, pauseOverlay !== 'none']);

  const clampPan = useCallback((nx: number, ny: number, scale: number) => {
    const box = viewportRef.current?.getBoundingClientRect();
    if (!box || scale <= 1.01) return { x: 0, y: 0 };
    const maxX = ((scale - 1) * box.width) / 2;
    const maxY = ((scale - 1) * box.height) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextScale: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextScale.toFixed(2))));
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan],
  );

  const resetCamera = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const resetLevel = useCallback(
    (targetLevel: number) => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      exitingAnimsRef.current.clear();
      exitingDomRefs.current.clear();
      clearGameSession(sessionKey);

      const next = generateArrowsLevel(difficulty, targetLevel, gridFormatMode);
      setLevelData(next);
      setRemovedIds({});
      setExitingIds([]);
      setErrorId(null);
      setHintId(null);
      setLives(MAX_LIVES);
      setHintsLeft(MAX_HINTS);
      setRayGridSecondsLeft(0);
      setPauseOverlay('none');
      setResult(null);
      resetCamera();
    },
    [difficulty, gridFormatMode, resetCamera, sessionKey],
  );

  useEffect(() => {
    const el = arenaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const availW = Math.max(200, el.clientWidth - 12);
      const availH = Math.max(220, el.clientHeight - 8);
      const cellPx = Math.min(availW / levelData.cols, availH / levelData.rows);
      setBoardCssSize({
        width: Math.floor(levelData.cols * cellPx),
        height: Math.floor(levelData.rows * cellPx),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [levelData.cols, levelData.rows]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const activeArrows = useMemo(
    () => levelData.arrows.filter((a) => !removedIds[a.id]),
    [levelData.arrows, removedIds],
  );

  const headSize = levelData.cols >= 22 ? 0.44 : levelData.cols >= 15 ? 0.46 : 0.48;
  const strokeW = levelData.cols >= 22 ? 0.2 : levelData.cols >= 15 ? 0.22 : 0.24;

  const startPathAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) return;

    const step = (now: number) => {
      const anims = exitingAnimsRef.current;
      if (anims.size === 0) {
        rafRef.current = null;
        return;
      }

      const finishedIds: string[] = [];

      anims.forEach((anim, id) => {
        const elapsedMs = Math.max(0, now - anim.startTime);
        const travel = Math.min(
          anim.totalTravel,
          computeNaturalTravel(elapsedMs, anim.speedCellsPerSec, anim.accelMs),
        );
        const progressRatio = anim.totalTravel > 0 ? travel / anim.totalTravel : 1;
        const slice = sampleTrackSlice(anim.track, travel, anim.arcLen);
        const dom = exitingDomRefs.current.get(id);

        if (dom?.line && dom?.head && slice.points.length >= 2) {
          const head = slice.head;
          const dir = slice.headDir;
          const ptsCopy = [...slice.points];
          ptsCopy[ptsCopy.length - 1] = {
            x: head.x - dir.x * 0.22,
            y: head.y - dir.y * 0.22,
          };
          dom.line.setAttribute(
            'points',
            ptsCopy.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' '),
          );
          dom.head.setAttribute(
            'points',
            buildHeadFromVector(
              head.x + dir.x * 0.02,
              head.y + dir.y * 0.02,
              dir.x,
              dir.y,
              headSize,
            ),
          );
          if (dom.group) {
            const opacity = progressRatio > 0.86 ? Math.max(0, (1 - progressRatio) / 0.14) : 1;
            dom.group.style.opacity = opacity.toFixed(3);
          }
        }

        if (travel >= anim.totalTravel - 1e-4) {
          finishedIds.push(id);
        }
      });

      if (finishedIds.length > 0) {
        for (const id of finishedIds) {
          anims.delete(id);
          exitingDomRefs.current.delete(id);
        }
        setExitingIds(Array.from(anims.keys()));
      }

      if (anims.size > 0) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        const totalRemoved = Object.keys(removedIdsRef.current).length;
        const totalArrows = levelDataRef.current.arrows.length;
        if (totalRemoved >= totalArrows) {
          const curLives = livesRef.current;
          const stars = curLives >= 3 ? 3 : curLives === 2 ? 2 : 1;
          clearGameSession(sessionKey);
          completeLevel('arrows', difficulty, stars, stars * 100);
          audioEngine.playVictory();
          triggerHaptic([25, 40, 60]);
          setResult({ won: true, stars });
        }
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [completeLevel, difficulty, headSize, sessionKey]);

  const handleTapArrow = useCallback(
    (arrow: ArrowEntity) => {
      if (performance.now() < suppressClickUntilRef.current) return;
      if (result || pauseOverlay !== 'none' || removedIdsRef.current[arrow.id]) return;

      const currentActive = levelDataRef.current.arrows.filter((a) => !removedIdsRef.current[a.id]);
      const check = canArrowEscape(arrow, currentActive, levelDataRef.current.cols, levelDataRef.current.rows);

      if (check.canEscape) {
        audioEngine.playSlide();
        triggerHaptic(18);
        setHintId((curr) => (curr === arrow.id ? null : curr));

        const nextRemoved = { ...removedIdsRef.current, [arrow.id]: true };
        removedIdsRef.current = nextRemoved;
        setRemovedIds(nextRemoved);

        const track = getArrowTrack(
          arrow.cells,
          arrow.dir,
          levelDataRef.current.cols,
          levelDataRef.current.rows,
        );
        const totalTravel = getExitTravelDistance(
          arrow.cells,
          arrow.dir,
          levelDataRef.current.cols,
          levelDataRef.current.rows,
        );
        const arcLen = Math.max(0.4, arrow.cells.length - 1);
        // Velocidade natural escalada ao grid para deslize fluido sem trancos
        const speedCellsPerSec = Math.max(20, levelDataRef.current.cols * 1.55);

        exitingAnimsRef.current.set(arrow.id, {
          arrow,
          track,
          totalTravel,
          arcLen,
          startTime: performance.now(),
          speedCellsPerSec,
          accelMs: 95,
        });
        setExitingIds(Array.from(exitingAnimsRef.current.keys()));
        startPathAnimationLoop();
        return;
      }

      // Colisão: flash vermelho + shake + perde 1 vida
      audioEngine.playError();
      triggerHaptic([40, 30, 40]);
      setErrorId(arrow.id);
      window.setTimeout(() => setErrorId((curr) => (curr === arrow.id ? null : curr)), 420);

      const nextLives = livesRef.current - 1;
      setLives(nextLives);
      if (nextLives <= 0) {
        clearGameSession(sessionKey);
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setResult({ won: false, stars: 0, lostStars: lost });
      }
    },
    [pauseOverlay, recordDefeat, result, sessionKey, startPathAnimationLoop],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    triggerHaptic([45, 30, 60]);
    setResult({ won: false, stars: 0, lostStars: lost });
  }, [recordDefeat, sessionKey]);

  const handleHint = () => {
    if (hintsLeft <= 0 || result) return;
    const candidateId = getHintArrow(activeArrows, levelData.cols, levelData.rows);
    if (!candidateId) return;
    audioEngine.playHint();
    triggerHaptic(15);
    setHintId(candidateId);
    setHintsLeft((prev) => prev - 1);
  };

  const handleToggleRayGrid = () => {
    if (result) return;
    audioEngine.playTap();
    triggerHaptic(12);
    setRayGridSecondsLeft(RAY_GRID_DURATION_SEC);
  };

  const updateTouchIndicatorFromEvent = (e: React.PointerEvent<HTMLDivElement>, active: boolean) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawPressure = e.pressure > 0 ? e.pressure : 0.45;
    const normalizedPressure = Math.max(0.2, Math.min(1, rawPressure));
    if (touchReleaseTimerRef.current !== null) {
      window.clearTimeout(touchReleaseTimerRef.current);
      touchReleaseTimerRef.current = null;
    }
    setTouchIndicator((prev) => ({
      active,
      releasing: !active,
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      pressure: normalizedPressure,
      burstKey: active ? prev.burstKey : prev.burstKey + 1,
    }));
    if (!active) {
      touchReleaseTimerRef.current = window.setTimeout(() => {
        setTouchIndicator((prev) => ({ ...prev, releasing: false }));
      }, 260);
    }
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 1) {
      updateTouchIndicatorFromEvent(e, true);
    }

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureStartRef.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
        panX: pan.x,
        panY: pan.y,
        pinchDist: Math.max(10, dist),
        pinchScale: zoom,
        moved: true,
      };
    } else if (activePointersRef.current.size === 1) {
      gestureStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
        pinchDist: 0,
        pinchScale: zoom,
        moved: false,
      };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 1) {
      updateTouchIndicatorFromEvent(e, true);
    }

    const start = gestureStartRef.current;
    if (!start) return;

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextScale = start.pinchScale * (dist / start.pinchDist);
      applyZoom(nextScale);
      suppressClickUntilRef.current = performance.now() + 180;
      return;
    }

    if (activePointersRef.current.size === 1 && zoom > 1.02) {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) > 8) {
        start.moved = true;
        setPan(clampPan(start.panX + dx, start.panY + dy, zoom));
        suppressClickUntilRef.current = performance.now() + 140;
      }
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) {
      gestureStartRef.current = null;
      updateTouchIndicatorFromEvent(e, false);
    }
  };

  const pad = 0.6;
  const viewBox = `${-pad} ${-pad} ${levelData.cols + pad * 2} ${levelData.rows + pad * 2}`;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/arrows-bg.webp"
      overlayClassName="bg-slate-50/30 dark:bg-slate-950/60"
    >
      <GameHud
        title="Setas"
        levelLabel={`Nível ${levelData.level} • ${levelData.cols}×${levelData.rows}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('arrows', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => resetLevel(levelData.level)}
      />

      {/* Barra de status superior */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2.5 sm:px-3">
        <div className="flex items-center gap-1.5" aria-label={`Vidas restantes: ${lives}`}>
          {Array.from({ length: MAX_LIVES }).map((_, idx) => {
            const alive = idx < lives;
            return (
              <motion.div
                key={idx}
                animate={alive ? { scale: 1 } : { scale: 0.85, opacity: 0.35 }}
                transition={{ duration: 0.2 }}
              >
                <Heart
                  className={`h-5 w-5 ${
                    alive ? 'fill-rose-500 text-rose-500' : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            aria-label="Diminuir zoom"
            onClick={() => applyZoom(zoom - 0.45)}
            disabled={zoom <= MIN_ZOOM}
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:active:bg-slate-800"
          >
            <ZoomOut className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Resetar zoom"
            onClick={resetCamera}
            className="px-1 text-base font-extrabold text-slate-700 dark:text-slate-200"
          >
            {zoom.toFixed(1)}×
          </button>
          <button
            type="button"
            aria-label="Aumentar zoom"
            onClick={() => applyZoom(zoom + 0.45)}
            disabled={zoom >= MAX_ZOOM}
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:active:bg-slate-800"
          >
            <ZoomIn className="h-6 w-6" />
          </button>
        </div>

        <div className="rounded-full bg-white px-4 py-2 text-base font-extrabold text-slate-700 shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800">
          {activeArrows.length} {activeArrows.length === 1 ? 'seta' : 'setas'}
        </div>
      </div>

      {/* Tabuleiro SVG sempre claro para alto contraste das setas e pontas reforçadas */}
      <main
        ref={arenaRef}
        className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-1.5 py-1.5 sm:p-2.5"
      >
        <div
          ref={viewportRef}
          data-arrows-grid={`${levelData.cols}x${levelData.rows}`}
          style={{
            width: `${boardCssSize.width}px`,
            height: `${boardCssSize.height}px`,
          }}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
          onWheel={(e) => {
            e.preventDefault();
            applyZoom(zoom + (e.deltaY < 0 ? 0.25 : -0.25));
          }}
          className="arcade-card-shadow relative flex touch-none items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-white p-1.5 select-none"
        >
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="h-full w-full will-change-transform"
          >
            <svg
              viewBox={viewBox}
              className="h-full w-full select-none"
              role="img"
              aria-label="Tabuleiro de setas"
            >
              <StaticGuidesLayer cols={levelData.cols} rows={levelData.rows} visible={showGuides} />

              {/* Camada de linhas azuis finas (# Grade - 5s) */}
              <RayGridLayer
                arrows={activeArrows}
                cols={levelData.cols}
                rows={levelData.rows}
                strokeW={strokeW}
                visible={rayGridSecondsLeft > 0}
              />

              {/* Setas ativas */}
              <ActiveArrowsLayer
                arrows={activeArrows}
                errorId={errorId}
                hintId={hintId}
                strokeW={strokeW}
                headSize={headSize}
                onTapArrow={handleTapArrow}
              />

              {/* Setas deslizando fluidamente pelo trilho (atualizadas via ref a 60fps) */}
              {exitingIds.map((id) => {
                const anim = exitingAnimsRef.current.get(id);
                if (!anim) return null;
                const initialSlice = sampleTrackSlice(anim.track, 0, anim.arcLen);
                const head = initialSlice.head;
                const dir = initialSlice.headDir;
                const ptsCopy = [...initialSlice.points];
                if (ptsCopy.length >= 2) {
                  ptsCopy[ptsCopy.length - 1] = {
                    x: head.x - dir.x * 0.22,
                    y: head.y - dir.y * 0.22,
                  };
                }

                return (
                  <g
                    key={`exit-${id}`}
                    className="pointer-events-none"
                    ref={(el) => {
                      const entry = exitingDomRefs.current.get(id) ?? {
                        group: null,
                        line: null,
                        head: null,
                      };
                      entry.group = el;
                      exitingDomRefs.current.set(id, entry);
                    }}
                  >
                    <polyline
                      ref={(el) => {
                        const entry = exitingDomRefs.current.get(id) ?? {
                          group: null,
                          line: null,
                          head: null,
                        };
                        entry.line = el;
                        exitingDomRefs.current.set(id, entry);
                      }}
                      points={ptsCopy.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={ARROW_INK_COLOR}
                      strokeWidth={strokeW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polygon
                      ref={(el) => {
                        const entry = exitingDomRefs.current.get(id) ?? {
                          group: null,
                          line: null,
                          head: null,
                        };
                        entry.head = el;
                        exitingDomRefs.current.set(id, entry);
                      }}
                      points={buildHeadFromVector(
                        head.x + dir.x * 0.02,
                        head.y + dir.y * 0.02,
                        dir.x,
                        dir.y,
                        headSize,
                      )}
                      fill={ARROW_INK_COLOR}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {(touchIndicator.active || touchIndicator.releasing) && (
            <div
              data-arrows-touch-indicator="true"
              style={{
                left: `${touchIndicator.x}px`,
                top: `${touchIndicator.y}px`,
                transform: `translate(-50%, -50%) scale(${
                  touchIndicator.releasing
                    ? 1.25 + touchIndicator.pressure * 0.65
                    : 0.85 + touchIndicator.pressure * 0.75
                })`,
                opacity: touchIndicator.releasing ? 0.25 : 0.45 + touchIndicator.pressure * 0.5,
              }}
              className="pointer-events-none absolute z-20 flex h-12 w-12 items-center justify-center rounded-full border-2 border-sky-400 bg-blue-500/25 shadow-[0_0_22px_rgba(37,99,235,0.65)] transition-all duration-150"
            >
              <span
                style={{
                  transform: `scale(${0.8 + touchIndicator.pressure * 0.45})`,
                }}
                className="h-5 w-5 rounded-full bg-blue-600 ring-2 ring-white/85"
              />
            </div>
          )}

          {zoom > 1.05 && (
            <button
              type="button"
              onClick={resetCamera}
              className="absolute right-2.5 bottom-2.5 flex min-h-[44px] items-center gap-1.5 rounded-full bg-slate-900/85 px-3.5 py-2 text-[13px] font-black text-white shadow-sm backdrop-blur-xs active:scale-95"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Ajustar</span>
            </button>
          )}
        </div>
      </main>

      {/* HUD inferior one-handed: Dica + Grade (#) 5s + Guias */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 items-center justify-center gap-2 px-2.5 sm:px-3">
        <button
          type="button"
          onClick={handleHint}
          disabled={hintsLeft <= 0 || Boolean(result)}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 py-2.5 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-45"
        >
          <Lightbulb className="h-4.5 w-4.5 shrink-0" />
          <span>Dica ({hintsLeft}/{MAX_HINTS})</span>
        </button>

        <button
          type="button"
          aria-label="Grade de trajetos"
          onClick={handleToggleRayGrid}
          disabled={Boolean(result)}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-sm font-extrabold shadow-xs active:scale-[0.98] disabled:opacity-45 ${
            rayGridSecondsLeft > 0
              ? 'border-blue-500 bg-blue-600 text-white shadow-md'
              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          }`}
        >
          <Hash className="h-4.5 w-4.5 shrink-0" />
          <span>{rayGridSecondsLeft > 0 ? `${rayGridSecondsLeft}s` : 'Grade'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playTap();
            setShowGuides((prev) => !prev);
          }}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-sm font-bold shadow-xs active:scale-[0.98] ${
            showGuides
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Grid3X3 className="h-4.5 w-4.5 shrink-0" />
          <span>Guias</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Setas"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetLevel(levelData.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Grade 100% Limpa!' : lives <= 0 ? 'Sem Vidas!' : 'Partida Encerrada'}
        subtitle={
          result?.won
            ? `Você desbloqueou todas as setas da grade ${levelData.cols}×${levelData.rows} no nível ${levelData.level}.`
            : lives <= 0
              ? 'Algumas setas ainda bloqueavam o caminho. Tente novamente!'
              : 'Você abandonou esta fase — contou como derrota.'
        }
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Nível', value: levelData.level },
          { label: 'Vidas Restantes', value: `${lives}/${MAX_LIVES}` },
        ]}
        onNextLevel={() => resetLevel(levelData.level + 1)}
        onRetry={() => resetLevel(levelData.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
