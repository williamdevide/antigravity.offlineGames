import { getDirectionVector, type ArrowEntity, type Direction, type Point } from './engine';

export interface TrackSlice {
  points: Point[];
  head: Point;
  headDir: Point;
}

export interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Calcula o segmento reto da ponta da seta até a borda do tabuleiro na direção de saída.
 */
export function getArrowRaySegment(
  arrow: Pick<ArrowEntity, 'cells' | 'dir'>,
  cols: number,
  rows: number,
): RaySegment {
  const head = arrow.cells[arrow.cells.length - 1];
  const vec = getDirectionVector(arrow.dir);
  const x1 = head.x + 0.5;
  const y1 = head.y + 0.5;

  let x2 = x1;
  let y2 = y1;
  if (arrow.dir === 'right') x2 = cols;
  else if (arrow.dir === 'left') x2 = 0;
  else if (arrow.dir === 'down') y2 = rows;
  else y2 = 0;

  // Garante um pequeno avanço se já estiver na borda
  if (x1 === x2 && y1 === y2) {
    x2 += vec.x * 0.5;
    y2 += vec.y * 0.5;
  }

  return { x1, y1, x2, y2 };
}

/**
 * Constrói o trilho completo da seta: do primeiro ponto da cauda até a saída além da borda.
 */
export function getArrowTrack(
  cells: readonly Point[],
  dir: Direction,
  cols: number,
  rows: number,
): Point[] {
  const track: Point[] = cells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
  const head = track[track.length - 1];
  const vec = getDirectionVector(dir);

  let distToEdge = 0;
  if (dir === 'right') distToEdge = cols - head.x;
  else if (dir === 'left') distToEdge = head.x;
  else if (dir === 'down') distToEdge = rows - head.y;
  else distToEdge = head.y;

  // Estende além da borda o suficiente para toda a cauda sair completamente da tela
  const extension = distToEdge + Math.max(1, cells.length - 1) + 2.5;
  track.push({
    x: head.x + vec.x * extension,
    y: head.y + vec.y * extension,
  });

  return track;
}

/**
 * Calcula a distância de deslocamento ao longo do trilho até a cauda sair do tabuleiro.
 */
export function getExitTravelDistance(
  cells: readonly Point[],
  dir: Direction,
  cols: number,
  rows: number,
): number {
  const head = cells[cells.length - 1];
  const hx = head.x + 0.5;
  const hy = head.y + 0.5;

  let distToEdge = 0;
  if (dir === 'right') distToEdge = cols - hx;
  else if (dir === 'left') distToEdge = hx;
  else if (dir === 'down') distToEdge = rows - hy;
  else distToEdge = hy;

  return distToEdge + Math.max(1, cells.length - 1) + 1.6;
}

/**
 * Extrai exatamente a sub-polilinha de comprimento `sliceLength` começando na distância `startDist`.
 * Isso faz a seta percorrer todos os pontos originais (incluindo curvas de 90°) como um trilho.
 */
export function sampleTrackSlice(
  track: readonly Point[],
  startDist: number,
  sliceLength: number,
): TrackSlice {
  if (track.length === 0) {
    return { points: [], head: { x: 0, y: 0 }, headDir: { x: 1, y: 0 } };
  }
  if (track.length === 1) {
    return { points: [track[0]], head: track[0], headDir: { x: 1, y: 0 } };
  }

  const cumDist: number[] = [0];
  for (let i = 1; i < track.length; i += 1) {
    const segLen = Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y);
    cumDist.push(cumDist[i - 1] + segLen);
  }

  const totalLen = cumDist[cumDist.length - 1];
  const sDist = Math.max(0, Math.min(totalLen, startDist));
  const eDist = Math.max(sDist, Math.min(totalLen, sDist + sliceLength));

  const interpolateAt = (d: number): { pt: Point; dir: Point } => {
    for (let i = 1; i < track.length; i += 1) {
      if (d <= cumDist[i] + 1e-9 || i === track.length - 1) {
        const segStart = cumDist[i - 1];
        const segLen = Math.max(1e-9, cumDist[i] - segStart);
        const t = Math.max(0, Math.min(1, (d - segStart) / segLen));
        const a = track[i - 1];
        const b = track[i];
        return {
          pt: {
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
          },
          dir: {
            x: (b.x - a.x) / segLen,
            y: (b.y - a.y) / segLen,
          },
        };
      }
    }
    const last = track[track.length - 1];
    return { pt: last, dir: { x: 1, y: 0 } };
  };

  const startSample = interpolateAt(sDist);
  const endSample = interpolateAt(eDist);

  const points: Point[] = [startSample.pt];
  for (let i = 1; i < track.length - 1; i += 1) {
    if (cumDist[i] > sDist + 1e-6 && cumDist[i] < eDist - 1e-6) {
      points.push(track[i]);
    }
  }
  points.push(endSample.pt);

  return {
    points,
    head: endSample.pt,
    headDir: endSample.dir,
  };
}
