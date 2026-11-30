import type { Difficulty } from '../../types/game';
import type { GridFormatMode } from '../../store/useGameStore';
import { hashSeed, mulberry32 } from '../../utils/prng';

export type Orientation = 'H' | 'V';
export type CellState = 'empty' | 'ship' | 'miss' | 'hit' | 'sunk';
export type ShotOutcome = 'water' | 'hit' | 'sunk' | 'invalid';
export type ShipClass = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';

export interface ShipSpec {
  id: string;
  shipClass: ShipClass;
  name: string;
  length: number;
}

export interface PlacedShip extends ShipSpec {
  x: number;
  y: number;
  orientation: Orientation;
  cells: { x: number; y: number }[];
  hits: number;
  sunk: boolean;
}

export interface BattleshipBoard {
  size: number;
  cols?: number;
  rows?: number;
  ships: PlacedShip[];
  shots: Record<string, 'miss' | 'hit'>; // Chave "x,y"
}

export interface BattleshipConfig {
  size: number;
  cols: number;
  rows: number;
  fleet: ShipSpec[];
}

export const SHIP_CLASS_ORDER: ShipClass[] = [
  'carrier',
  'battleship',
  'cruiser',
  'submarine',
  'destroyer',
];

export const SHIP_CLASS_META: Record<ShipClass, { name: string; shortLabel: string; length: number }> = {
  carrier: { name: 'Porta-Aviões', shortLabel: 'Porta-Av.', length: 5 },
  battleship: { name: 'Encouraçado', shortLabel: 'Encouraç.', length: 4 },
  cruiser: { name: 'Cruzador', shortLabel: 'Cruzador', length: 3 },
  submarine: { name: 'Submarino', shortLabel: 'Submarino', length: 3 },
  destroyer: { name: 'Destróier', shortLabel: 'Destróier', length: 2 },
};

// Monta a frota com IDs únicos por classe (ex: submarine-1, submarine-2)
export function buildFleetFromCounts(counts: Record<ShipClass, number>): ShipSpec[] {
  const fleet: ShipSpec[] = [];
  for (const shipClass of SHIP_CLASS_ORDER) {
    const qty = counts[shipClass] ?? 0;
    const meta = SHIP_CLASS_META[shipClass];
    for (let i = 1; i <= qty; i++) {
      fleet.push({
        id: `${shipClass}-${i}`,
        shipClass,
        name: qty > 1 ? `${meta.name} ${i}` : meta.name,
        length: meta.length,
      });
    }
  }
  return fleet;
}

export const CLASSIC_FLEET: ShipSpec[] = buildFleetFromCounts({
  carrier: 1,
  battleship: 1,
  cruiser: 1,
  submarine: 1,
  destroyer: 1,
});

const FLEET_COUNTS_BY_DIFFICULTY: Record<Difficulty, Record<ShipClass, number>> = {
  easy: { carrier: 1, battleship: 1, cruiser: 1, submarine: 2, destroyer: 2 }, // 7 navios
  normal: { carrier: 1, battleship: 2, cruiser: 2, submarine: 2, destroyer: 3 }, // 10 navios
  hard: { carrier: 2, battleship: 2, cruiser: 3, submarine: 3, destroyer: 3 }, // 13 navios
  extraHard: { carrier: 2, battleship: 3, cruiser: 3, submarine: 4, destroyer: 4 }, // 16 navios
};

export function getBattleshipGridDimensions(
  difficulty: Difficulty,
  format: GridFormatMode = 'square',
): { cols: number; rows: number } {
  if (format === 'portrait') {
    if (difficulty === 'easy') return { cols: 10, rows: 15 };
    if (difficulty === 'normal') return { cols: 12, rows: 18 };
    if (difficulty === 'hard') return { cols: 15, rows: 22 };
    return { cols: 18, rows: 26 };
  }
  const side =
    difficulty === 'easy' ? 10 : difficulty === 'normal' ? 15 : difficulty === 'hard' ? 20 : 25;
  return { cols: side, rows: side };
}

export function getBattleshipGridSize(difficulty: Difficulty): number {
  return getBattleshipGridDimensions(difficulty, 'square').cols;
}

export function getBattleshipConfig(
  difficulty: Difficulty,
  format: GridFormatMode = 'square',
): BattleshipConfig {
  const { cols, rows } = getBattleshipGridDimensions(difficulty, format);
  return {
    size: cols,
    cols,
    rows,
    fleet: buildFleetFromCounts(FLEET_COUNTS_BY_DIFFICULTY[difficulty]),
  };
}

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function getBoardDims(board: Pick<BattleshipBoard, 'size' | 'cols' | 'rows'>): {
  cols: number;
  rows: number;
} {
  return {
    cols: board.cols ?? board.size,
    rows: board.rows ?? board.size,
  };
}

export function createEmptyBoard(cols: number, rows = cols): BattleshipBoard {
  return {
    size: cols,
    cols,
    rows,
    ships: [],
    shots: {},
  };
}

export function getShipCells(
  x: number,
  y: number,
  length: number,
  orientation: Orientation,
): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  for (let i = 0; i < length; i += 1) {
    cells.push({
      x: orientation === 'H' ? x + i : x,
      y: orientation === 'V' ? y + i : y,
    });
  }
  return cells;
}

/**
 * Ajusta a coordenada inicial do navio para nunca ultrapassar os limites da grade.
 */
export function clampShipOrigin(
  x: number,
  y: number,
  length: number,
  orientation: Orientation,
  cols: number,
  rows = cols,
): { x: number; y: number } {
  const maxX = Math.max(0, orientation === 'H' ? cols - length : cols - 1);
  const maxY = Math.max(0, orientation === 'V' ? rows - length : rows - 1);
  return {
    x: Math.max(0, Math.min(maxX, x)),
    y: Math.max(0, Math.min(maxY, y)),
  };
}

/**
 * Converte uma célula central escolhida pelo ponteiro/cursor na origem (canto superior/esquerdo)
 * mantendo o navio centralizado no cursor e dentro das bordas da grade.
 */
export function centerToShipOrigin(
  centerX: number,
  centerY: number,
  length: number,
  orientation: Orientation,
  cols: number,
  rows = cols,
): { x: number; y: number } {
  const half = Math.floor(length / 2);
  return clampShipOrigin(
    orientation === 'H' ? centerX - half : centerX,
    orientation === 'V' ? centerY - half : centerY,
    length,
    orientation,
    cols,
    rows,
  );
}

/**
 * Rotaciona a origem do navio em torno de sua célula central preservando os limites da grade.
 */
export function rotateOriginAroundCenter(
  originX: number,
  originY: number,
  length: number,
  currentOrientation: Orientation,
  nextOrientation: Orientation,
  cols: number,
  rows = cols,
): { x: number; y: number } {
  const half = Math.floor(length / 2);
  const cx = currentOrientation === 'H' ? originX + half : originX;
  const cy = currentOrientation === 'V' ? originY + half : originY;
  return centerToShipOrigin(cx, cy, length, nextOrientation, cols, rows);
}

/**
 * Encontra a melhor origem para exibir o navio translúcido na grade (próxima ao centro ou à preferência).
 */
export function findBestPreviewOrigin(
  board: BattleshipBoard,
  length: number,
  orientation: Orientation,
  ignoreShipId?: string,
  preferred?: { x: number; y: number },
): { x: number; y: number } {
  const { cols, rows } = getBoardDims(board);
  if (preferred) {
    return clampShipOrigin(preferred.x, preferred.y, length, orientation, cols, rows);
  }

  const center = clampShipOrigin(
    Math.floor(cols / 2) - (orientation === 'H' ? Math.floor(length / 2) : 0),
    Math.floor(rows / 2) - (orientation === 'V' ? Math.floor(length / 2) : 0),
    length,
    orientation,
    cols,
    rows,
  );

  if (canPlaceShip(board, center.x, center.y, length, orientation, ignoreShipId)) {
    return center;
  }

  const maxX = Math.max(0, orientation === 'H' ? cols - length : cols - 1);
  const maxY = Math.max(0, orientation === 'V' ? rows - length : rows - 1);
  let best = center;
  let bestDist = Infinity;

  for (let y = 0; y <= maxY; y += 1) {
    for (let x = 0; x <= maxX; x += 1) {
      if (!canPlaceShip(board, x, y, length, orientation, ignoreShipId)) continue;
      const dist = Math.hypot(x - center.x, y - center.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x, y };
      }
    }
  }

  return best;
}

export function canPlaceShip(
  board: BattleshipBoard,
  x: number,
  y: number,
  length: number,
  orientation: Orientation,
  ignoreShipId?: string,
): boolean {
  const { cols, rows } = getBoardDims(board);
  const cells = getShipCells(x, y, length, orientation);
  const occupied = new Set<string>();
  for (const ship of board.ships) {
    if (ship.id === ignoreShipId) continue;
    for (const c of ship.cells) {
      occupied.add(cellKey(c.x, c.y));
    }
  }

  for (const c of cells) {
    if (c.x < 0 || c.x >= cols || c.y < 0 || c.y >= rows) {
      return false;
    }
    if (occupied.has(cellKey(c.x, c.y))) {
      return false;
    }
  }
  return true;
}

export function placeShipOnBoard(
  board: BattleshipBoard,
  spec: ShipSpec,
  x: number,
  y: number,
  orientation: Orientation,
): BattleshipBoard | null {
  if (!canPlaceShip(board, x, y, spec.length, orientation, spec.id)) {
    return null;
  }
  const filtered = board.ships.filter((s) => s.id !== spec.id);
  const placed: PlacedShip = {
    ...spec,
    x,
    y,
    orientation,
    cells: getShipCells(x, y, spec.length, orientation),
    hits: 0,
    sunk: false,
  };
  return {
    ...board,
    ships: [...filtered, placed],
  };
}

export function generateRandomFleet(
  cols: number,
  fleet: readonly ShipSpec[],
  seedString: string,
  rows = cols,
): BattleshipBoard {
  const rng = mulberry32(hashSeed(seedString));
  let board = createEmptyBoard(cols, rows);

  for (const spec of fleet) {
    let placed = false;
    for (let attempt = 0; attempt < 250; attempt += 1) {
      const orientation: Orientation = rng() < 0.5 ? 'H' : 'V';
      const maxX = orientation === 'H' ? cols - spec.length : cols - 1;
      const maxY = orientation === 'V' ? rows - spec.length : rows - 1;
      const x = Math.floor(rng() * (maxX + 1));
      const y = Math.floor(rng() * (maxY + 1));
      const next = placeShipOnBoard(board, spec, x, y, orientation);
      if (next) {
        board = next;
        placed = true;
        break;
      }
    }
    if (!placed) {
      outer: for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          for (const ori of ['H', 'V'] as Orientation[]) {
            const next = placeShipOnBoard(board, spec, x, y, ori);
            if (next) {
              board = next;
              break outer;
            }
          }
        }
      }
    }
  }

  return board;
}

export function fireShot(
  board: BattleshipBoard,
  x: number,
  y: number,
): { board: BattleshipBoard; outcome: ShotOutcome; sunkShip?: PlacedShip } {
  const { cols, rows } = getBoardDims(board);
  if (x < 0 || x >= cols || y < 0 || y >= rows) {
    return { board, outcome: 'invalid' };
  }
  const key = cellKey(x, y);
  if (board.shots[key]) {
    return { board, outcome: 'invalid' };
  }

  let hitShip: PlacedShip | undefined;
  const nextShips = board.ships.map((ship) => {
    const matched = ship.cells.some((c) => c.x === x && c.y === y);
    if (!matched) return ship;
    const hits = ship.hits + 1;
    const sunk = hits >= ship.length;
    const updated = { ...ship, hits, sunk };
    hitShip = updated;
    return updated;
  });

  if (!hitShip) {
    return {
      board: {
        ...board,
        shots: { ...board.shots, [key]: 'miss' },
      },
      outcome: 'water',
    };
  }

  return {
    board: {
      ...board,
      ships: nextShips,
      shots: { ...board.shots, [key]: 'hit' },
    },
    outcome: hitShip.sunk ? 'sunk' : 'hit',
    sunkShip: hitShip.sunk ? hitShip : undefined,
  };
}

export function isFleetSunk(board: BattleshipBoard): boolean {
  return board.ships.length > 0 && board.ships.every((s) => s.sunk);
}

export function getPlayerRank(totalWins: number): string {
  if (totalWins >= 25) return 'Almirante de Esquadra';
  if (totalWins >= 15) return 'Capitão-de-Mar';
  if (totalWins >= 9) return 'Tenente Tático';
  if (totalWins >= 5) return 'Sargento Naval';
  if (totalWins >= 2) return 'Cabo Marujo';
  return 'Marinheiro';
}
