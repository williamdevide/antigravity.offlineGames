import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Crosshair,
  Flame,
  Maximize2,
  RotateCw,
  Shield,
  Shuffle,
  Skull,
  Swords,
  Timer,
  Waves,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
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
  SHIP_CLASS_META,
  SHIP_CLASS_ORDER,
  canPlaceShip,
  cellKey,
  centerToShipOrigin,
  clampShipOrigin,
  createEmptyBoard,
  findBestPreviewOrigin,
  fireShot,
  generateRandomFleet,
  getBattleshipConfig,
  getPlayerRank,
  isFleetSunk,
  placeShipOnBoard,
  rotateOriginAroundCenter,
  type BattleshipBoard,
  type Orientation,
  type PlacedShip,
} from './engine';
import { chooseAiShot } from './ai';
import { ShipSvg } from './ShipSvg';

interface BattleshipGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

type Phase = 'setup' | 'combat' | 'finished';
type CombatStep =
  | 'player_ready'
  | 'player_water_pause'
  | 'ai_thinking'
  | 'ai_hit_pause'
  | 'ai_water_pause';

interface BattleshipSavedSession {
  activeLevel: number;
  phase: 'setup' | 'combat';
  orientation: Orientation;
  selectedShipId: string;
  playerBoard: BattleshipBoard;
  enemyBoard: BattleshipBoard;
  turn: 'player' | 'ai';
  statusMsg: string;
  shotsFired: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.2;

export function BattleshipGame({ difficulty, onBack }: BattleshipGameProps) {
  const {
    progress,
    completeLevel,
    recordDefeat,
    battleshipAiTurnSeconds,
    setBattleshipAiTurnSeconds,
    gridFormatMode,
  } = useGameStore();
  const [aiTimeMenuOpen, setAiTimeMenuOpen] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const initialLevel = progress.battleship[difficulty].level;
  const totalWins =
    progress.battleship.easy.wins +
    progress.battleship.normal.wins +
    progress.battleship.hard.wins +
    (progress.battleship.extraHard?.wins ?? 0);

  const config = useMemo(
    () => getBattleshipConfig(difficulty, gridFormatMode),
    [difficulty, gridFormatMode],
  );
  const sessionKey = buildSessionKey('battleship', `${difficulty}-${gridFormatMode}`);

  const [initialBoot] = useState<BattleshipSavedSession>(() => {
    const saved = loadGameSession<BattleshipSavedSession>(sessionKey);
    const fleetIds = new Set(config.fleet.map((s) => s.id));
    const hasCompatibleFleet =
      Boolean(saved) &&
      saved!.enemyBoard.ships.length === config.fleet.length &&
      saved!.enemyBoard.ships.every((s) => fleetIds.has(s.id)) &&
      saved!.playerBoard.ships.every((s) => fleetIds.has(s.id)) &&
      fleetIds.has(saved!.selectedShipId);

    const savedPlayerCols = saved?.playerBoard.cols ?? saved?.playerBoard.size;
    const savedPlayerRows = saved?.playerBoard.rows ?? saved?.playerBoard.size;
    const savedEnemyCols = saved?.enemyBoard.cols ?? saved?.enemyBoard.size;
    const savedEnemyRows = saved?.enemyBoard.rows ?? saved?.enemyBoard.size;

    if (
      saved &&
      saved.playerBoard &&
      saved.enemyBoard &&
      hasCompatibleFleet &&
      savedPlayerCols === config.cols &&
      savedPlayerRows === config.rows &&
      savedEnemyCols === config.cols &&
      savedEnemyRows === config.rows &&
      !isFleetSunk(saved.playerBoard) &&
      !isFleetSunk(saved.enemyBoard)
    ) {
      return saved;
    }
    // Inicia com o tabuleiro vazio para o jogador posicionar toda a frota azul da dificuldade
    return {
      activeLevel: initialLevel,
      phase: 'setup',
      orientation: 'H',
      selectedShipId: config.fleet[0].id,
      playerBoard: createEmptyBoard(config.cols, config.rows),
      enemyBoard: generateRandomFleet(
        config.cols,
        config.fleet,
        `enemy:${difficulty}:${gridFormatMode}:${initialLevel}`,
        config.rows,
      ),
      turn: 'player',
      statusMsg: `Posicione seus ${config.fleet.length} navios azuis ou clique em Aleatório`,
      shotsFired: 0,
    };
  });

  const [activeLevel, setActiveLevel] = useState(initialBoot.activeLevel);
  const [phase, setPhase] = useState<Phase>(initialBoot.phase);
  const [orientation, setOrientation] = useState<Orientation>(initialBoot.orientation);
  const [selectedShipId, setSelectedShipId] = useState<string>(initialBoot.selectedShipId);

  const [playerBoard, setPlayerBoard] = useState<BattleshipBoard>(initialBoot.playerBoard);
  const [enemyBoard, setEnemyBoard] = useState<BattleshipBoard>(initialBoot.enemyBoard);

  const [turn, setTurn] = useState<'player' | 'ai'>(initialBoot.turn);
  const [combatStep, setCombatStep] = useState<CombatStep>(() =>
    initialBoot.turn === 'ai' ? 'ai_thinking' : 'player_ready',
  );
  const [viewedBoard, setViewedBoard] = useState<'enemy' | 'player'>(() =>
    initialBoot.turn === 'ai' ? 'player' : 'enemy',
  );
  const [lastPlayerShot, setLastPlayerShot] = useState<{ x: number; y: number } | null>(null);
  const [lastAiShot, setLastAiShot] = useState<{ x: number; y: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState(initialBoot.statusMsg);
  const [shotsFired, setShotsFired] = useState(initialBoot.shotsFired);
  const [result, setResult] = useState<{ won: boolean; stars: number; lostStars?: number } | null>(
    null,
  );

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  // Preview translúcido no mouse e na grade durante o posicionamento
  const [placingShipId, setPlacingShipId] = useState<string | null>(() => {
    if (initialBoot.phase !== 'setup') return null;
    const placedIds = new Set(initialBoot.playerBoard.ships.map((s) => s.id));
    if (placedIds.size >= config.fleet.length) return null;
    return !placedIds.has(initialBoot.selectedShipId)
      ? initialBoot.selectedShipId
      : (config.fleet.find((s) => !placedIds.has(s.id))?.id ?? null);
  });

  const [previewCell, setPreviewCell] = useState<{ x: number; y: number } | null>(() => {
    if (initialBoot.phase !== 'setup') return null;
    const placedIds = new Set(initialBoot.playerBoard.ships.map((s) => s.id));
    if (placedIds.size >= config.fleet.length) return null;
    const spec =
      config.fleet.find((s) => s.id === initialBoot.selectedShipId) ?? config.fleet[0];
    return findBestPreviewOrigin(
      initialBoot.playerBoard,
      spec.length,
      initialBoot.orientation,
      spec.id,
    );
  });

  const [cursorGhost, setCursorGhost] = useState<{
    x: number;
    y: number;
    insideGrid: boolean;
  } | null>(null);

  // Zoom & Pan para precisão de toque em 10x10 até 25x25
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingShip, setIsDraggingShip] = useState(false);
  const [boardCssSize, setBoardCssSize] = useState<{ width: number; height: number }>({
    width: 320,
    height: Math.round((320 * config.rows) / config.cols),
  });

  const boardSlotRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const setupGridRef = useRef<HTMLDivElement | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    pinchDist: number;
    pinchScale: number;
  } | null>(null);
  const draggingPlacedRef = useRef<{
    ship: PlacedShip;
    offsetCells: number;
    startX: number;
    startY: number;
    hasDragged: boolean;
    prevPlacingShipId: string | null;
    prevOrientation: Orientation;
  } | null>(null);
  const previewCellRef = useRef<{ x: number; y: number } | null>(previewCell);
  previewCellRef.current = previewCell;
  const suppressClickUntilRef = useRef(0);

  useEffect(() => {
    const el = boardSlotRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateBoardDims = () => {
      const availW = Math.max(200, el.clientWidth - 4);
      const availH = Math.max(200, el.clientHeight - 4);
      const cellPx = Math.min(availW / config.cols, availH / config.rows);
      setBoardCssSize({
        width: Math.floor(config.cols * cellPx),
        height: Math.floor(config.rows * cellPx),
      });
    };
    updateBoardDims();
    const ro = new ResizeObserver(updateBoardDims);
    ro.observe(el);
    return () => ro.disconnect();
  }, [config.cols, config.rows, phase]);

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

  useEffect(() => {
    if (phase === 'finished' || result) {
      clearGameSession(sessionKey);
      return;
    }
    saveGameSession<BattleshipSavedSession>(sessionKey, {
      activeLevel,
      phase,
      orientation,
      selectedShipId,
      playerBoard,
      enemyBoard,
      turn,
      statusMsg,
      shotsFired,
    });
  }, [
    activeLevel,
    enemyBoard,
    orientation,
    phase,
    playerBoard,
    result,
    selectedShipId,
    sessionKey,
    shotsFired,
    statusMsg,
    turn,
  ]);

  const activePlacingSpec = useMemo(
    () => (placingShipId ? config.fleet.find((s) => s.id === placingShipId) ?? null : null),
    [config.fleet, placingShipId],
  );

  const isPreviewValid = useMemo(() => {
    if (!activePlacingSpec || !previewCell) return false;
    return canPlaceShip(
      playerBoard,
      previewCell.x,
      previewCell.y,
      activePlacingSpec.length,
      orientation,
      activePlacingSpec.id,
    );
  }, [activePlacingSpec, orientation, playerBoard, previewCell]);

  const clientToClampedCell = useCallback(
    (
      clientX: number,
      clientY: number,
      length: number,
      ori: Orientation,
    ): { x: number; y: number; inside: boolean } | null => {
      const el = setupGridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;
      const rawX = Math.floor(((clientX - rect.left) / rect.width) * config.cols);
      const rawY = Math.floor(((clientY - rect.top) / rect.height) * config.rows);
      const centered = centerToShipOrigin(rawX, rawY, length, ori, config.cols, config.rows);
      return { ...centered, inside };
    },
    [config.cols, config.rows],
  );

  const rotateOrientation = useCallback(() => {
    audioEngine.playTap();
    triggerHaptic(10);
    const nextOri: Orientation = orientation === 'H' ? 'V' : 'H';
    setOrientation(nextOri);
    if (activePlacingSpec && previewCell) {
      setPreviewCell(
        rotateOriginAroundCenter(
          previewCell.x,
          previewCell.y,
          activePlacingSpec.length,
          orientation,
          nextOri,
          config.cols,
          config.rows,
        ),
      );
    }
  }, [activePlacingSpec, config.cols, config.rows, orientation, previewCell]);

  // Atalho de teclado R para girar o navio translúcido durante o posicionamento
  useEffect(() => {
    if (phase !== 'setup') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        rotateOrientation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, rotateOrientation]);

  // Acompanhamento fluido do cursor do mouse em toda a tela durante posicionamento
  useEffect(() => {
    if (phase !== 'setup' || !activePlacingSpec) {
      setCursorGhost(null);
      return;
    }
    const onWindowPointerMove = (e: PointerEvent) => {
      lastPointerTypeRef.current = e.pointerType;
      if (e.pointerType !== 'mouse') return;
      if (draggingPlacedRef.current?.hasDragged) {
        setCursorGhost(null);
        return;
      }
      const hit = clientToClampedCell(
        e.clientX,
        e.clientY,
        activePlacingSpec.length,
        orientation,
      );
      setCursorGhost({
        x: e.clientX,
        y: e.clientY,
        insideGrid: Boolean(hit?.inside),
      });
      if (hit?.inside) {
        setPreviewCell({ x: hit.x, y: hit.y });
      }
    };
    const onMouseLeaveWindow = () => {
      setCursorGhost((prev) => (prev ? { ...prev, insideGrid: false } : { x: 0, y: 0, insideGrid: false }));
    };
    window.addEventListener('pointermove', onWindowPointerMove);
    document.addEventListener('mouseleave', onMouseLeaveWindow);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      document.removeEventListener('mouseleave', onMouseLeaveWindow);
    };
  }, [activePlacingSpec, clientToClampedCell, orientation, phase]);

  const resetMatch = useCallback(
    (targetLevel: number) => {
      clearGameSession(sessionKey);
      const salt = Date.now().toString(36);
      const emptyBoard = createEmptyBoard(config.cols, config.rows);
      const firstSpec = config.fleet[0];
      setActiveLevel(targetLevel);
      setPhase('setup');
      setOrientation('H');
      setSelectedShipId(firstSpec.id);
      setPlacingShipId(firstSpec.id);
      setPreviewCell(findBestPreviewOrigin(emptyBoard, firstSpec.length, 'H', firstSpec.id));
      setCursorGhost(null);
      setPlayerBoard(emptyBoard);
      setEnemyBoard(
        generateRandomFleet(
          config.cols,
          config.fleet,
          `enemy:${difficulty}:${gridFormatMode}:${targetLevel}:${salt}`,
          config.rows,
        ),
      );
      setTurn('player');
      setCombatStep('player_ready');
      setViewedBoard('enemy');
      setLastPlayerShot(null);
      setLastAiShot(null);
      setStatusMsg(`Posicione seus ${config.fleet.length} navios azuis ou clique em Aleatório`);
      setShotsFired(0);
      setPauseOverlay('none');
      setResult(null);
      resetCamera();
    },
    [config, difficulty, gridFormatMode, resetCamera, sessionKey],
  );

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPointerTypeRef.current = e.pointerType;
    if (e.pointerType !== 'mouse') setCursorGhost(null);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2) {
      draggingPlacedRef.current = null;
      setIsDraggingShip(false);
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureStartRef.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
        panX: pan.x,
        panY: pan.y,
        pinchDist: Math.max(10, dist),
        pinchScale: zoom,
      };
    } else if (activePointersRef.current.size === 1) {
      gestureStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
        pinchDist: 0,
        pinchScale: zoom,
      };

      if (phase === 'setup' && setupGridRef.current) {
        const rect = setupGridRef.current.getBoundingClientRect();
        const inside =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;
        if (inside && rect.width > 0 && rect.height > 0) {
          const rawX = Math.floor(((e.clientX - rect.left) / rect.width) * config.cols);
          const rawY = Math.floor(((e.clientY - rect.top) / rect.height) * config.rows);
          const hitShip = playerBoard.ships.find((s) =>
            s.cells.some((c) => c.x === rawX && c.y === rawY),
          );
          if (hitShip) {
            draggingPlacedRef.current = {
              ship: hitShip,
              offsetCells: hitShip.orientation === 'H' ? rawX - hitShip.x : rawY - hitShip.y,
              startX: e.clientX,
              startY: e.clientY,
              hasDragged: false,
              prevPlacingShipId: placingShipId,
              prevOrientation: orientation,
            };
            return;
          }
        }
      }

      if (phase === 'setup' && e.pointerType === 'touch' && zoom <= 1.02 && activePlacingSpec) {
        const hit = clientToClampedCell(e.clientX, e.clientY, activePlacingSpec.length, orientation);
        if (hit?.inside) {
          setPreviewCell({ x: hit.x, y: hit.y });
        }
      }
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const start = gestureStartRef.current;
    if (!start) return;

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      applyZoom(start.pinchScale * (dist / start.pinchDist));
      suppressClickUntilRef.current = performance.now() + 180;
      return;
    }

    if (activePointersRef.current.size === 1) {
      // Arraste direto de um navio já posicionado na grade
      const dragPlaced = draggingPlacedRef.current;
      if (phase === 'setup' && dragPlaced && setupGridRef.current) {
        const distMoved = Math.hypot(e.clientX - dragPlaced.startX, e.clientY - dragPlaced.startY);
        if (dragPlaced.hasDragged || distMoved > 5) {
          if (!dragPlaced.hasDragged) {
            dragPlaced.hasDragged = true;
            setIsDraggingShip(true);
            setSelectedShipId(dragPlaced.ship.id);
            setPlacingShipId(dragPlaced.ship.id);
            setOrientation(dragPlaced.ship.orientation);
            setCursorGhost(null);
            setStatusMsg(`Movendo ${dragPlaced.ship.name}... solte em espaço livre`);
          }
          const rect = setupGridRef.current.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const rawX = Math.floor(((e.clientX - rect.left) / rect.width) * config.cols);
            const rawY = Math.floor(((e.clientY - rect.top) / rect.height) * config.rows);
            const ori = dragPlaced.ship.orientation;
            const targetX = ori === 'H' ? rawX - dragPlaced.offsetCells : rawX;
            const targetY = ori === 'V' ? rawY - dragPlaced.offsetCells : rawY;
            const clamped = clampShipOrigin(
              targetX,
              targetY,
              dragPlaced.ship.length,
              ori,
              config.cols,
              config.rows,
            );
            setPreviewCell(clamped);
            previewCellRef.current = clamped;
          }
          return;
        }
      }

      if (zoom > 1.02) {
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) > 8) {
          setPan(clampPan(start.panX + dx, start.panY + dy, zoom));
          suppressClickUntilRef.current = performance.now() + 140;
        }
      } else if (phase === 'setup' && e.pointerType === 'touch' && activePlacingSpec) {
        const hit = clientToClampedCell(e.clientX, e.clientY, activePlacingSpec.length, orientation);
        if (hit?.inside) {
          setPreviewCell({ x: hit.x, y: hit.y });
        }
      }
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) {
      gestureStartRef.current = null;
    }

    const dragPlaced = draggingPlacedRef.current;
    if (!dragPlaced) return;
    draggingPlacedRef.current = null;
    setIsDraggingShip(false);

    if (dragPlaced.hasDragged) {
      suppressClickUntilRef.current = performance.now() + 180;
      const dropCell = previewCellRef.current;
      const movedBoard =
        dropCell &&
        placeShipOnBoard(
          playerBoard,
          dragPlaced.ship,
          dropCell.x,
          dropCell.y,
          dragPlaced.ship.orientation,
        );

      if (movedBoard) {
        audioEngine.playCardPlace();
        triggerHaptic(12);
        setPlayerBoard(movedBoard);
        const nextUnplaced = config.fleet.find(
          (s) => !movedBoard.ships.some((ps) => ps.id === s.id),
        );
        if (nextUnplaced) {
          setSelectedShipId(nextUnplaced.id);
          setPlacingShipId(nextUnplaced.id);
          setPreviewCell(
            findBestPreviewOrigin(movedBoard, nextUnplaced.length, orientation, nextUnplaced.id),
          );
          setStatusMsg(`Posicione ${nextUnplaced.name} (${nextUnplaced.length} casas)`);
        } else {
          setPlacingShipId(null);
          setPreviewCell(null);
          setStatusMsg('Frota pronta! Arraste qualquer navio ou inicie a batalha.');
        }
      } else {
        audioEngine.playError();
        triggerHaptic([30, 20, 30]);
        setStatusMsg('Espaço ocupado! Navio mantido na posição original.');
        if (dragPlaced.prevPlacingShipId && dragPlaced.prevPlacingShipId !== dragPlaced.ship.id) {
          const prevSpec = config.fleet.find((s) => s.id === dragPlaced.prevPlacingShipId);
          setSelectedShipId(dragPlaced.prevPlacingShipId);
          setPlacingShipId(dragPlaced.prevPlacingShipId);
          setOrientation(dragPlaced.prevOrientation);
          if (prevSpec) {
            setPreviewCell(
              findBestPreviewOrigin(
                playerBoard,
                prevSpec.length,
                dragPlaced.prevOrientation,
                prevSpec.id,
              ),
            );
          }
        } else {
          setPlacingShipId(null);
          setPreviewCell(null);
        }
      }
      return;
    }

    // Clique rápido em navio já posicionado -> seleciona (ou gira pelo centro se já selecionado)
    if (placingShipId === dragPlaced.ship.id) {
      suppressClickUntilRef.current = performance.now() + 140;
      rotateOrientation();
      return;
    }

    if (!placingShipId) {
      suppressClickUntilRef.current = performance.now() + 140;
      audioEngine.playTap();
      setSelectedShipId(dragPlaced.ship.id);
      setPlacingShipId(dragPlaced.ship.id);
      setOrientation(dragPlaced.ship.orientation);
      setPreviewCell({ x: dragPlaced.ship.x, y: dragPlaced.ship.y });
      setCursorGhost(null);
      setStatusMsg(`${dragPlaced.ship.name} selecionado — arraste, gire ou toque na nova posição.`);
    }
  };

  const handleRandomizePlayer = () => {
    audioEngine.playTap();
    triggerHaptic(12);
    const seed = `player:${difficulty}:${gridFormatMode}:${activeLevel}:${Math.random().toString(36).slice(2)}`;
    setPlayerBoard(generateRandomFleet(config.cols, config.fleet, seed, config.rows));
    setPlacingShipId(null);
    setPreviewCell(null);
    setCursorGhost(null);
    setStatusMsg('Frota azul posicionada! Toque em Iniciar Batalha.');
  };

  const handleClearPlayer = () => {
    audioEngine.playTap();
    const empty = createEmptyBoard(config.cols, config.rows);
    const firstSpec = config.fleet[0];
    setPlayerBoard(empty);
    setSelectedShipId(firstSpec.id);
    setPlacingShipId(firstSpec.id);
    setPreviewCell(findBestPreviewOrigin(empty, firstSpec.length, orientation, firstSpec.id));
    setStatusMsg(`Tabuleiro limpo! Posicione seus ${config.fleet.length} navios azuis.`);
  };

  const confirmPlacementAt = (x: number, y: number) => {
    if (phase !== 'setup') return;
    const spec = activePlacingSpec ?? config.fleet.find((s) => s.id === selectedShipId) ?? config.fleet[0];
    const clamped = clampShipOrigin(x, y, spec.length, orientation, config.cols, config.rows);
    const next = placeShipOnBoard(playerBoard, spec, clamped.x, clamped.y, orientation);
    if (!next) {
      audioEngine.playError();
      triggerHaptic([30, 20, 30]);
      setStatusMsg('Posição bloqueada! Mova para área livre ou gire o navio.');
      return;
    }

    audioEngine.playCardPlace();
    triggerHaptic(12);
    setPlayerBoard(next);

    const unplaced = config.fleet.find((s) => !next.ships.some((ps) => ps.id === s.id));
    if (unplaced) {
      setSelectedShipId(unplaced.id);
      setPlacingShipId(unplaced.id);
      setPreviewCell(findBestPreviewOrigin(next, unplaced.length, orientation, unplaced.id));
      setStatusMsg(`Posicione ${unplaced.name} (${unplaced.length} casas)`);
    } else {
      setPlacingShipId(null);
      setPreviewCell(null);
      setCursorGhost(null);
      setStatusMsg('Frota pronta! Toque em Iniciar Batalha.');
    }
  };

  const handleSetupCellClick = (x: number, y: number) => {
    if (phase !== 'setup' || performance.now() < suppressClickUntilRef.current) return;
    const spec = activePlacingSpec ?? config.fleet.find((s) => s.id === selectedShipId) ?? config.fleet[0];
    const centered = centerToShipOrigin(x, y, spec.length, orientation, config.cols, config.rows);

    if (
      lastPointerTypeRef.current !== 'touch' ||
      !placingShipId ||
      (previewCell && previewCell.x === centered.x && previewCell.y === centered.y)
    ) {
      confirmPlacementAt(centered.x, centered.y);
      return;
    }

    audioEngine.playTap();
    setPlacingShipId(spec.id);
    setPreviewCell({ x: centered.x, y: centered.y });
  };

  const handleStartBattle = () => {
    if (playerBoard.ships.length < config.fleet.length) return;
    audioEngine.playSlide();
    triggerHaptic(20);
    resetCamera();
    setPlacingShipId(null);
    setPreviewCell(null);
    setCursorGhost(null);
    setPhase('combat');
    setTurn('player');
    setCombatStep('player_ready');
    setViewedBoard('enemy');
    setLastPlayerShot(null);
    setLastAiShot(null);
    setStatusMsg('Sua vez: ataque o radar inimigo!');
  };

  const handlePlayerFire = (x: number, y: number) => {
    if (
      phase !== 'combat' ||
      turn !== 'player' ||
      combatStep !== 'player_ready' ||
      viewedBoard !== 'enemy' ||
      result ||
      pauseOverlay !== 'none' ||
      performance.now() < suppressClickUntilRef.current
    ) {
      return;
    }

    const { board: nextEnemy, outcome, sunkShip } = fireShot(enemyBoard, x, y);
    if (outcome === 'invalid') return;

    setEnemyBoard(nextEnemy);
    setLastPlayerShot({ x, y });
    setShotsFired((s) => s + 1);

    if (outcome === 'water') {
      audioEngine.playSplash();
      triggerHaptic(10);
      setStatusMsg('Água! Alternando para a vez do computador...');
      setCombatStep('player_water_pause');
      return;
    }

    if (outcome === 'sunk' && sunkShip) {
      audioEngine.playSink();
      triggerHaptic([35, 30, 55]);
      setStatusMsg(`Navio vermelho ${sunkShip.name} afundado! Tiro extra!`);
    } else {
      audioEngine.playExplosion();
      triggerHaptic(28);
      setStatusMsg('Acerto direto! Você ganhou um tiro extra!');
    }

    if (isFleetSunk(nextEnemy)) {
      const remainingShips = playerBoard.ships.filter((s) => !s.sunk).length;
      const stars =
        remainingShips === config.fleet.length
          ? 3
          : remainingShips >= Math.ceil(config.fleet.length / 2)
            ? 2
            : 1;
      completeLevel('battleship', difficulty, stars, Math.max(100, 1000 - shotsFired * 8));
      audioEngine.playVictory();
      setPhase('finished');
      setResult({ won: true, stars });
    }
  };

  // Máquina de estados para alternar as duas telas grandes conforme a vez de quem joga
  useEffect(() => {
    if (phase !== 'combat' || result || pauseOverlay !== 'none') return;

    const executeAiShot = () => {
      const target = chooseAiShot(playerBoard, difficulty, activeLevel);
      const { board: nextPlayer, outcome, sunkShip } = fireShot(playerBoard, target.x, target.y);
      setPlayerBoard(nextPlayer);
      setLastAiShot(target);

      if (outcome === 'water') {
        audioEngine.playSplash();
        setStatusMsg(`Computador acertou a água! Voltando em ${battleshipAiTurnSeconds}s...`);
        setCombatStep('ai_water_pause');
        return;
      }

      if (outcome === 'sunk' && sunkShip) {
        audioEngine.playSink();
        triggerHaptic([40, 30, 40]);
        setStatusMsg(`Alerta! Seu ${sunkShip.name} azul foi afundado! IA atira de novo.`);
      } else {
        audioEngine.playExplosion();
        triggerHaptic(22);
        setStatusMsg('Seu navio azul foi atingido! IA ganhou tiro extra.');
      }

      if (isFleetSunk(nextPlayer)) {
        clearGameSession(sessionKey);
        const lost = recordDefeat(1);
        audioEngine.playDefeat();
        setPhase('finished');
        setResult({ won: false, stars: 0, lostStars: lost });
        return;
      }

      setCombatStep('ai_hit_pause');
    };

    if (combatStep === 'player_water_pause') {
      const timer = window.setTimeout(() => {
        setTurn('ai');
        setViewedBoard('player');
        setCombatStep('ai_thinking');
        setStatusMsg('Vez do computador — mirando na sua frota azul...');
      }, 600);
      return () => window.clearTimeout(timer);
    }

    if (combatStep === 'ai_thinking') {
      const timer = window.setTimeout(executeAiShot, 650);
      return () => window.clearTimeout(timer);
    }

    if (combatStep === 'ai_hit_pause') {
      const hitDelayMs = Math.max(900, Math.round(battleshipAiTurnSeconds * 500));
      const timer = window.setTimeout(executeAiShot, hitDelayMs);
      return () => window.clearTimeout(timer);
    }

    if (combatStep === 'ai_water_pause') {
      const holdMs = Math.max(1000, battleshipAiTurnSeconds * 1000);
      const timer = window.setTimeout(() => {
        setTurn('player');
        setViewedBoard('enemy');
        setCombatStep('player_ready');
        setStatusMsg('Sua vez: ataque o radar inimigo!');
      }, holdMs);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [
    phase,
    combatStep,
    result,
    pauseOverlay,
    playerBoard,
    difficulty,
    activeLevel,
    battleshipAiTurnSeconds,
    recordDefeat,
    sessionKey,
  ]);

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    triggerHaptic([45, 30, 60]);
    setPhase('finished');
    setResult({ won: false, stars: 0, lostStars: lost });
  }, [recordDefeat, sessionKey]);

  // Pré-computa lookup O(1) para grids de até 25x25 (625 células)
  const playerShipCellSet = useMemo(() => {
    const set = new Set<string>();
    for (const ship of playerBoard.ships) {
      for (const c of ship.cells) set.add(cellKey(c.x, c.y));
    }
    return set;
  }, [playerBoard.ships]);

  const enemySunkCellSet = useMemo(() => {
    const set = new Set<string>();
    for (const ship of enemyBoard.ships) {
      if (ship.sunk) {
        for (const c of ship.cells) set.add(cellKey(c.x, c.y));
      }
    }
    return set;
  }, [enemyBoard.ships]);

  const visibleEnemyShips = useMemo(
    () =>
      phase === 'finished'
        ? enemyBoard.ships
        : enemyBoard.ships.filter((s) => s.sunk),
    [enemyBoard.ships, phase],
  );

  const enemyShipsLeft = enemyBoard.ships.filter((s) => !s.sunk).length;
  const playerShipsLeft = playerBoard.ships.filter((s) => !s.sunk).length;
  const placedShipIds = useMemo(() => new Set(playerBoard.ships.map((s) => s.id)), [playerBoard.ships]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/battleship-bg.webp"
      overlayClassName="bg-slate-950/20 dark:bg-slate-950/50"
    >
      <div className="relative z-40 shrink-0">
        <GameHud
          title="Batalha Naval"
          levelLabel={`Nível ${activeLevel} • ${config.cols}×${config.rows} • ${getPlayerRank(totalWins)}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('battleship', difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={!result && phase !== 'finished' ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
          onSurrender={!result && phase !== 'finished' ? () => setPauseOverlay('confirm_surrender') : undefined}
          onRestart={() => resetMatch(activeLevel)}
          extraRight={
            <button
              type="button"
              data-ai-time-btn="true"
              aria-label="Tempo da jogada do computador"
              onClick={() => {
                audioEngine.playTap();
                setAiTimeMenuOpen((prev) => !prev);
              }}
              className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[13px] font-extrabold active:scale-95 sm:h-10 ${
                aiTimeMenuOpen
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/70 dark:text-blue-200'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              <span>{battleshipAiTurnSeconds}s</span>
            </button>
          }
        />

        {aiTimeMenuOpen && (
          <>
            <button
              type="button"
              aria-label="Fechar seletor de tempo da IA"
              onClick={() => setAiTimeMenuOpen(false)}
              className="fixed inset-0 z-30 cursor-default bg-transparent"
            />
            <div className="absolute top-14 right-3 z-40 w-52 rounded-2xl border border-slate-200 bg-white/98 p-2.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/98">
              <p className="mb-2 text-[13px] font-extrabold text-slate-700 dark:text-slate-200">
                Tempo da jogada da IA
              </p>
              <div className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    data-ai-time-option={sec}
                    onClick={() => {
                      audioEngine.playTap();
                      setBattleshipAiTurnSeconds(sec);
                      setAiTimeMenuOpen(false);
                      setStatusMsg(`Tempo da jogada da IA definido para ${sec}s.`);
                    }}
                    className={`min-h-[40px] rounded-xl py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                      battleshipAiTurnSeconds === sec
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Faixa de status tático + Zoom rápido */}
      <div className="mx-auto flex w-full max-w-md min-w-0 shrink-0 items-center justify-between gap-2 overflow-x-hidden px-2 pt-1.5 sm:px-3">
        <span
          className={`min-w-0 truncate rounded-full px-3 py-1 text-[13px] font-black shadow-xs backdrop-blur-xs sm:text-sm ${
            turn === 'player'
              ? 'bg-white/95 text-sky-900 dark:bg-slate-900/95 dark:text-sky-300'
              : 'bg-amber-100/95 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300'
          }`}
        >
          {statusMsg}
        </span>

        <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/95 px-1.5 py-0.5 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
          <button
            type="button"
            aria-label="Diminuir zoom"
            onClick={() => applyZoom(zoom - 0.45)}
            disabled={zoom <= MIN_ZOOM}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 disabled:opacity-35 dark:text-slate-300"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Resetar zoom"
            onClick={resetCamera}
            className="px-1 font-mono text-[13px] font-black text-slate-700 tabular-nums dark:text-slate-200"
          >
            {zoom.toFixed(1)}×
          </button>
          <button
            type="button"
            aria-label="Aumentar zoom"
            onClick={() => applyZoom(zoom + 0.45)}
            disabled={zoom >= MAX_ZOOM}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 disabled:opacity-35 dark:text-slate-300"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {phase === 'setup' ? (
        <main className="pb-safe mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-between px-2 pt-1.5 sm:px-2.5 sm:pt-2">
          {/* Bandeja das 5 classes de navios azuis com contador dinâmico por dificuldade */}
          <div className="grid shrink-0 grid-cols-5 gap-1">
            {SHIP_CLASS_ORDER.map((shipClass) => {
              const meta = SHIP_CLASS_META[shipClass];
              const instances = config.fleet.filter((s) => s.shipClass === shipClass);
              const placedCount = instances.filter((s) => placedShipIds.has(s.id)).length;
              const remainingCount = instances.length - placedCount;
              const allPlaced = remainingCount === 0;
              const selected = instances.some((s) => s.id === selectedShipId);

              return (
                <button
                  key={shipClass}
                  type="button"
                  data-ship-class-btn={shipClass}
                  onClick={(e) => {
                    audioEngine.playTap();
                    lastPointerTypeRef.current =
                      (e.nativeEvent as PointerEvent).pointerType || lastPointerTypeRef.current;

                    const unplaced = instances.find((s) => !placedShipIds.has(s.id));
                    const currentIdx = instances.findIndex((s) => s.id === selectedShipId);
                    const targetSpec =
                      unplaced ??
                      instances[(currentIdx >= 0 ? currentIdx + 1 : 0) % instances.length];

                    setSelectedShipId(targetSpec.id);
                    setPlacingShipId(targetSpec.id);
                    const existing = playerBoard.ships.find((s) => s.id === targetSpec.id);
                    if (existing) {
                      setOrientation(existing.orientation);
                      setPreviewCell({ x: existing.x, y: existing.y });
                    } else {
                      setPreviewCell(
                        findBestPreviewOrigin(
                          playerBoard,
                          targetSpec.length,
                          orientation,
                          targetSpec.id,
                        ),
                      );
                    }
                    if (lastPointerTypeRef.current === 'mouse' && e.clientX > 0 && e.clientY > 0) {
                      setCursorGhost({ x: e.clientX, y: e.clientY, insideGrid: false });
                    }
                  }}
                  className={`relative flex min-w-0 flex-col items-center justify-between rounded-2xl border p-1.5 text-center transition-all backdrop-blur-xs ${
                    selected
                      ? 'border-blue-500 bg-blue-50/95 ring-2 ring-blue-400/50 dark:bg-blue-950/90'
                      : allPlaced
                        ? 'border-emerald-400/70 bg-emerald-50/90 dark:bg-emerald-950/75'
                        : 'border-slate-200/80 bg-white/95 dark:border-slate-700 dark:bg-slate-900/95'
                  }`}
                >
                  <div className="flex h-5 w-full items-center justify-center">
                    <ShipSvg
                      shipId={shipClass}
                      shipClass={shipClass}
                      length={meta.length}
                      orientation="H"
                      variant="player"
                    />
                  </div>
                  <span className="mt-0.5 w-full truncate text-xs font-extrabold leading-tight text-slate-800 dark:text-slate-100">
                    {meta.shortLabel}
                  </span>
                  <span className="font-mono text-xs font-bold leading-tight text-slate-600 tabular-nums dark:text-slate-300">
                    {meta.length}u {placedCount}/{instances.length}
                  </span>
                  {allPlaced ? (
                    <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  ) : (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 font-mono text-xs font-black text-white tabular-nums shadow-xs">
                      ×{remainingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Grid de posicionamento com células 100% quadradas proporcionais ao mobile + Zoom & Pan */}
          <div ref={boardSlotRef} className="my-1.5 flex min-h-0 flex-1 items-center justify-center">
            <div
              ref={viewportRef}
              style={{
                width: `${boardCssSize.width}px`,
                height: `${boardCssSize.height}px`,
              }}
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerUp}
              onPointerCancel={handleViewportPointerUp}
              onContextMenu={(e) => {
                if (phase === 'setup') {
                  e.preventDefault();
                  rotateOrientation();
                }
              }}
              onWheel={(e) => {
                e.preventDefault();
                applyZoom(zoom + (e.deltaY < 0 ? 0.25 : -0.25));
              }}
              className="arcade-card-shadow relative touch-none overflow-hidden rounded-3xl border border-sky-200/70 bg-white/95 p-1.5 backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
            >
              <div
                ref={setupGridRef}
                data-board-cols={config.cols}
                data-board-rows={config.rows}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
                className="relative h-full w-full overflow-hidden rounded-2xl border border-sky-200/90 bg-sky-50/70 will-change-transform dark:border-slate-700 dark:bg-slate-800/80"
              >
                <div
                  className="grid h-full w-full"
                  style={{
                    gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: config.cols * config.rows }).map((_, idx) => {
                    const x = idx % config.cols;
                    const y = Math.floor(idx / config.cols);
                    const hasShipHere = playerShipCellSet.has(cellKey(x, y));
                    return (
                      <button
                        key={cellKey(x, y)}
                        type="button"
                        onClick={() => handleSetupCellClick(x, y)}
                        className={`border-[0.5px] border-sky-200/70 bg-transparent hover:bg-sky-200/40 dark:border-slate-700/70 dark:hover:bg-sky-900/30 ${
                          isDraggingShip
                            ? 'cursor-grabbing'
                            : hasShipHere
                              ? 'cursor-grab'
                              : ''
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Camada de objetos navios azuis já fixados */}
                <div className="pointer-events-none absolute inset-0">
                  {playerBoard.ships.map((ship) => {
                    const isBeingRepositioned = placingShipId === ship.id;
                    const leftPct = (ship.x / config.cols) * 100;
                    const topPct = (ship.y / config.rows) * 100;
                    const widthPct = ((ship.orientation === 'H' ? ship.length : 1) / config.cols) * 100;
                    const heightPct = ((ship.orientation === 'V' ? ship.length : 1) / config.rows) * 100;
                    return (
                      <div
                        key={ship.id}
                        data-placed-ship-id={ship.id}
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${widthPct}%`,
                          height: `${heightPct}%`,
                        }}
                        className={`absolute p-[1px] transition-opacity ${
                          isBeingRepositioned ? 'opacity-30' : 'opacity-100'
                        }`}
                      >
                        <ShipSvg
                          shipId={ship.id}
                          length={ship.length}
                          orientation={ship.orientation}
                          variant="player"
                        />
                      </div>
                    );
                  })}

                  {/* Navio translúcido único (Ghost Preview) encaixado pelo centro na grade */}
                  {activePlacingSpec && previewCell && (!cursorGhost || cursorGhost.insideGrid) && (
                    <div
                      data-ship-preview="true"
                      data-preview-valid={isPreviewValid ? 'true' : 'false'}
                      style={{
                        left: `${(previewCell.x / config.cols) * 100}%`,
                        top: `${(previewCell.y / config.rows) * 100}%`,
                        width: `${((orientation === 'H' ? activePlacingSpec.length : 1) / config.cols) * 100}%`,
                        height: `${((orientation === 'V' ? activePlacingSpec.length : 1) / config.rows) * 100}%`,
                      }}
                      className={`absolute rounded-lg border-2 border-dashed p-[1px] transition-all duration-75 ${
                        isPreviewValid
                          ? 'border-blue-500 bg-blue-500/15 opacity-70'
                          : 'border-rose-500 bg-rose-500/20 opacity-75'
                      }`}
                    >
                      <ShipSvg
                        shipId={activePlacingSpec.id}
                        length={activePlacingSpec.length}
                        orientation={orientation}
                        variant={isPreviewValid ? 'player' : 'enemy'}
                      />
                    </div>
                  )}
                </div>
              </div>

              {zoom > 1.05 && (
                <button
                  type="button"
                  onClick={resetCamera}
                  className="absolute right-2.5 bottom-2.5 flex min-h-[38px] items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1.5 text-[13px] font-extrabold text-white shadow-sm backdrop-blur-xs"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>Ajustar</span>
                </button>
              )}
            </div>
          </div>

          {/* Controles de posicionamento */}
          <div className="flex shrink-0 flex-col gap-1.5">
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                aria-label="Girar navio"
                onClick={rotateOrientation}
                className="flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white/95 px-1.5 py-2 text-[13px] font-extrabold text-slate-700 shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
              >
                <RotateCw className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{orientation === 'H' ? 'Horiz.' : 'Vert.'}</span>
              </button>

              <button
                type="button"
                disabled={!activePlacingSpec || !previewCell || !isPreviewValid}
                onClick={() => {
                  if (previewCell) confirmPlacementAt(previewCell.x, previewCell.y);
                }}
                className="flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-2xl bg-blue-600 px-1.5 py-2 text-[13px] font-extrabold text-white shadow-xs active:scale-95 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Fixar</span>
              </button>

              <button
                type="button"
                onClick={handleRandomizePlayer}
                className="flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white/95 px-1 py-2 text-[13px] font-extrabold text-slate-700 shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
              >
                <Shuffle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Aleatório</span>
              </button>

              <button
                type="button"
                onClick={handleClearPlayer}
                className="flex min-h-[44px] min-w-0 items-center justify-center rounded-2xl border border-slate-200 bg-white/95 px-1.5 py-2 text-[13px] font-extrabold text-slate-600 shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300"
              >
                Limpar
              </button>
            </div>

            <button
              type="button"
              disabled={playerBoard.ships.length < config.fleet.length}
              onClick={handleStartBattle}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 py-3 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-45"
            >
              <Swords className="h-4.5 w-4.5" />
              <span>Iniciar Batalha</span>
            </button>
          </div>
        </main>
      ) : (
        <main className="pb-safe mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-1.5 px-2 pt-1.5 sm:px-2.5 sm:pt-2">
          {/* Abas de alternância automática por turno (Ataque Inimigo ↔ Sua Frota Azul) */}
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <button
              type="button"
              data-board-tab="enemy"
              disabled={turn === 'ai'}
              onClick={() => {
                audioEngine.playTap();
                setViewedBoard('enemy');
              }}
              className={`flex min-h-[44px] min-w-0 items-center justify-between gap-1 rounded-2xl border px-2.5 py-2 text-[13px] font-extrabold transition-all backdrop-blur-xs sm:text-sm ${
                viewedBoard === 'enemy'
                  ? 'border-rose-400 bg-rose-600 text-white shadow-md'
                  : 'border-slate-200/80 bg-white/90 text-slate-700 disabled:opacity-65 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Crosshair className="h-4 w-4 shrink-0" />
                <span className="truncate">Ataque</span>
              </span>
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[13px] font-black tabular-nums ${
                  viewedBoard === 'enemy'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                }`}
              >
                {enemyShipsLeft}/{config.fleet.length}
              </span>
            </button>

            <button
              type="button"
              data-board-tab="player"
              disabled={turn === 'ai'}
              onClick={() => {
                audioEngine.playTap();
                setViewedBoard('player');
              }}
              className={`flex min-h-[44px] min-w-0 items-center justify-between gap-1 rounded-2xl border px-2.5 py-2 text-[13px] font-extrabold transition-all backdrop-blur-xs sm:text-sm ${
                viewedBoard === 'player'
                  ? 'border-blue-400 bg-blue-600 text-white shadow-md'
                  : 'border-slate-200/80 bg-white/90 text-slate-700 disabled:opacity-65 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Shield className="h-4 w-4 shrink-0" />
                <span className="truncate">Sua Frota</span>
              </span>
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[13px] font-black tabular-nums ${
                  viewedBoard === 'player'
                    ? 'bg-white/20 text-white'
                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                }`}
              >
                {playerShipsLeft}/{config.fleet.length}
              </span>
            </button>
          </div>

          {/* Tabuleiro Principal Alternado em Tamanho Grande + Zoom & Pan */}
          <div ref={boardSlotRef} className="flex min-h-0 flex-1 items-center justify-center">
            <div
              ref={viewportRef}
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
              className={`arcade-card-shadow relative touch-none overflow-hidden rounded-3xl border-2 bg-white/95 p-1.5 backdrop-blur-xs dark:bg-slate-900/95 ${
                viewedBoard === 'enemy'
                  ? 'border-rose-300/80 dark:border-rose-800/70'
                  : 'border-blue-400/90 dark:border-blue-700/80'
              }`}
            >
              <AnimatePresence mode="wait">
                {viewedBoard === 'enemy' ? (
                  <motion.div
                    key="enemy-view"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                    data-combat-view="enemy"
                    className="h-full w-full"
                  >
                    <div
                      data-board-cols={config.cols}
                      data-board-rows={config.rows}
                      style={{
                        transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                        transformOrigin: 'center center',
                      }}
                      aria-label="Radar de ataque inimigo"
                      className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 will-change-transform dark:border-slate-700 dark:bg-slate-800"
                    >
                      {/* Navios vermelhos do adversário revelados quando afundados */}
                      <div className="pointer-events-none absolute inset-0 z-10">
                        {visibleEnemyShips.map((ship) => {
                          const leftPct = (ship.x / config.cols) * 100;
                          const topPct = (ship.y / config.rows) * 100;
                          const widthPct = ((ship.orientation === 'H' ? ship.length : 1) / config.cols) * 100;
                          const heightPct = ((ship.orientation === 'V' ? ship.length : 1) / config.rows) * 100;
                          return (
                            <div
                              key={ship.id}
                              style={{
                                left: `${leftPct}%`,
                                top: `${topPct}%`,
                                width: `${widthPct}%`,
                                height: `${heightPct}%`,
                              }}
                              className="absolute p-[1px]"
                            >
                              <ShipSvg
                                shipId={ship.id}
                                length={ship.length}
                                orientation={ship.orientation}
                                variant="enemy"
                                sunk={ship.sunk}
                              />
                            </div>
                          );
                        })}
                      </div>

                      {/* Grid interativo de disparos do jogador */}
                      <div
                        className="relative z-20 grid h-full w-full"
                        style={{
                          gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: config.cols * config.rows }).map((_, idx) => {
                          const x = idx % config.cols;
                          const y = Math.floor(idx / config.cols);
                          const k = cellKey(x, y);
                          const shot = enemyBoard.shots[k];
                          const isSunkCell = enemySunkCellSet.has(k);
                          const isLastShot = lastPlayerShot?.x === x && lastPlayerShot?.y === y;

                          return (
                            <button
                              key={k}
                              type="button"
                              disabled={Boolean(shot) || turn !== 'player' || combatStep !== 'player_ready'}
                              onClick={() => handlePlayerFire(x, y)}
                              className={`relative flex items-center justify-center border-[0.5px] border-slate-300/60 transition-colors dark:border-slate-700/70 ${
                                isSunkCell
                                  ? 'bg-rose-950/20 text-white'
                                  : shot === 'hit'
                                    ? 'bg-orange-500/90 text-white'
                                    : shot === 'miss'
                                      ? 'bg-sky-200/85 text-sky-700 dark:bg-sky-950/85 dark:text-sky-400'
                                      : 'bg-transparent hover:bg-sky-100/70 dark:hover:bg-slate-700/60'
                              } ${isLastShot ? 'ring-2 ring-inset ring-amber-400' : ''}`}
                            >
                              {isSunkCell ? (
                                <Skull className="h-3 w-3 text-white drop-shadow-xs" />
                              ) : shot === 'hit' ? (
                                <Flame className="h-3 w-3" />
                              ) : shot === 'miss' ? (
                                <Waves className="h-3 w-3 opacity-75" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="player-view"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                    data-combat-view="player"
                    className="h-full w-full"
                  >
                    <div
                      data-board-cols={config.cols}
                      data-board-rows={config.rows}
                      style={{
                        transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                        transformOrigin: 'center center',
                      }}
                      aria-label="Tabuleiro da sua frota azul"
                      className="relative h-full w-full overflow-hidden rounded-2xl border border-blue-200 bg-sky-50/85 will-change-transform dark:border-slate-700 dark:bg-slate-800/90"
                    >
                      {/* Todos os navios azuis do jogador em tamanho grande */}
                      <div className="pointer-events-none absolute inset-0 z-10">
                        {playerBoard.ships.map((ship) => {
                          const leftPct = (ship.x / config.cols) * 100;
                          const topPct = (ship.y / config.rows) * 100;
                          const widthPct = ((ship.orientation === 'H' ? ship.length : 1) / config.cols) * 100;
                          const heightPct = ((ship.orientation === 'V' ? ship.length : 1) / config.rows) * 100;
                          return (
                            <div
                              key={ship.id}
                              style={{
                                left: `${leftPct}%`,
                                top: `${topPct}%`,
                                width: `${widthPct}%`,
                                height: `${heightPct}%`,
                              }}
                              className="absolute p-[1px]"
                            >
                              <ShipSvg
                                shipId={ship.id}
                                length={ship.length}
                                orientation={ship.orientation}
                                variant="player"
                                sunk={ship.sunk}
                              />
                            </div>
                          );
                        })}
                      </div>

                      {/* Tiros recebidos do computador sobre a frota azul */}
                      <div
                        className="relative z-20 grid h-full w-full"
                        style={{
                          gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: config.cols * config.rows }).map((_, idx) => {
                          const x = idx % config.cols;
                          const y = Math.floor(idx / config.cols);
                          const k = cellKey(x, y);
                          const shot = playerBoard.shots[k];
                          const hasShip = playerShipCellSet.has(k);
                          const isLastAi = lastAiShot?.x === x && lastAiShot?.y === y;

                          return (
                            <div
                              key={k}
                              className={`flex items-center justify-center border-[0.5px] border-sky-200/60 dark:border-slate-700/60 ${
                                shot === 'hit'
                                  ? 'bg-orange-500/80 text-white'
                                  : shot === 'miss'
                                    ? 'bg-sky-200/80 text-sky-700 dark:bg-sky-950/80 dark:text-sky-400'
                                    : hasShip
                                      ? 'bg-transparent'
                                      : 'bg-transparent'
                              } ${isLastAi ? 'ring-2 ring-inset ring-rose-500 animate-pulse' : ''}`}
                            >
                              {shot === 'hit' ? (
                                <Flame className="h-3 w-3 drop-shadow-xs" />
                              ) : shot === 'miss' ? (
                                <Waves className="h-3 w-3 opacity-80" />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {zoom > 1.05 && (
                <button
                  type="button"
                  onClick={resetCamera}
                  className="absolute right-2.5 bottom-2.5 z-30 flex min-h-[38px] items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1.5 text-[13px] font-extrabold text-white shadow-sm backdrop-blur-xs"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>Ajustar</span>
                </button>
              )}
            </div>
          </div>

          {/* Rodapé compacto de placar do combate */}
          <div className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2.5 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600" />
              <span className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                Frota: <strong className="font-mono text-sm font-black tabular-nums">{playerShipsLeft}/{config.fleet.length}</strong>
              </span>
            </div>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-600" />
              <span className="text-[13px] font-bold text-slate-700 dark:text-slate-200">
                Inimigo: <strong className="font-mono text-sm font-black tabular-nums">{enemyShipsLeft}/{config.fleet.length}</strong>
              </span>
            </div>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

            <span className="text-[13px] font-bold text-slate-600 dark:text-slate-300">
              Tiros: <strong className="font-mono text-sm font-black text-slate-900 tabular-nums dark:text-white">{shotsFired}</strong>
            </span>
          </div>
        </main>
      )}

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Batalha Naval"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetMatch(activeLevel)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Vitória Naval!' : 'Frota Derrotada!'}
        subtitle={
          result?.won
            ? `Você afundou toda a esquadra vermelha (${config.cols}×${config.rows}) no nível ${activeLevel}!`
            : 'A esquadra adversária destruiu seus navios azuis primeiro ou houve desistência.'
        }
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Disparos', value: shotsFired },
          { label: 'Navios Intactos', value: `${playerShipsLeft}/${config.fleet.length}` },
        ]}
        onNextLevel={() => resetMatch(activeLevel + 1)}
        onRetry={() => resetMatch(activeLevel)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
