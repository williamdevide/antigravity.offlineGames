import type { Difficulty } from '../../types/game';
import { hashSeed, mulberry32 } from '../../utils/prng';

export const TUBE_CAPACITY = 4;

export interface ColorMeta {
  id: number;
  name: string;
  hex: string;
  highlight: string;
  deep: string;
}

export const SORT_COLORS: ColorMeta[] = [
  { id: 0, name: 'Coral', hex: '#EF4444', highlight: '#FCA5A5', deep: '#B91C1C' },
  { id: 1, name: 'Ciano', hex: '#06B6D4', highlight: '#67E8F9', deep: '#0E7490' },
  { id: 2, name: 'Âmbar', hex: '#F59E0B', highlight: '#FDE68A', deep: '#B45309' },
  { id: 3, name: 'Esmeralda', hex: '#10B981', highlight: '#6EE7B7', deep: '#047857' },
  { id: 4, name: 'Violeta', hex: '#8B5CF6', highlight: '#C4B5FD', deep: '#6D28D9' },
  { id: 5, name: 'Rosa', hex: '#EC4899', highlight: '#F9A8D4', deep: '#BE185D' },
  { id: 6, name: 'Azul', hex: '#2563EB', highlight: '#93C5FD', deep: '#1D4ED8' },
  { id: 7, name: 'Lima', hex: '#84CC16', highlight: '#BEF264', deep: '#4D7C0F' },
  { id: 8, name: 'Laranja', hex: '#F97316', highlight: '#FDBA74', deep: '#C2410C' },
  { id: 9, name: 'Teal', hex: '#14B8A6', highlight: '#5EEAD4', deep: '#0F766E' },
  { id: 10, name: 'Índigo', hex: '#4F46E5', highlight: '#A5B4FC', deep: '#3730A3' },
  { id: 11, name: 'Carmesim', hex: '#BE123C', highlight: '#FDA4AF', deep: '#881337' },
];

export type Tube = number[]; // fundo = índice 0, topo = último elemento

export type TubeLayoutId =
  | 'single-shelf'
  | 'double-shelf'
  | 'pyramid'
  | 'v-arc'
  | 'lab-triple';

export interface TubeSpecialState {
  hiddenBelow?: number; // camadas com índice < hiddenBelow ficam ocultas ('?') até ficarem no topo
  clothUnlockAt?: number; // tubo coberto por pano até X tubos ficarem completos
  frozenMovesLeft?: number; // tubo congelado por X despejos realizados
  restrictedColor?: number; // tubo vazio/parcial que só aceita líquido da cor especificada
  lockedKeyColor?: number; // tubo trancado por cadeado que abre quando um tubo da cor chave completa
}

export interface ColorSortState {
  tubes: Tube[];
  specials: TubeSpecialState[];
  colorCount: number;
  layout: TubeLayoutId;
  activeMechanics: string[];
  extraTubeUsed: boolean;
  totalPours: number;
}

export type ColorSortLevel = ColorSortState;

export interface PourOutcome {
  state: ColorSortState;
  movedCount: number;
  colorId: number;
  unlockedCloth: number[];
  meltedIce: number[];
  unlockedLock: number[];
  revealedMystery: number[];
  completedTube: boolean;
}

const BASE_COLORS_BY_DIFF: Record<Difficulty, number> = {
  easy: 4,
  normal: 6,
  hard: 8,
  extraHard: 10,
};

function isSpecialBlocked(sp: TubeSpecialState | undefined): boolean {
  if (!sp) return false;
  return (
    sp.clothUnlockAt !== undefined ||
    (sp.frozenMovesLeft !== undefined && sp.frozenMovesLeft > 0) ||
    sp.lockedKeyColor !== undefined
  );
}

export function isTubeBlocked(state: ColorSortState, idx: number): boolean {
  return isSpecialBlocked(state.specials[idx]);
}

export function isLayerHidden(state: ColorSortState, tubeIdx: number, slotIdx: number): boolean {
  const tube = state.tubes[tubeIdx];
  if (!tube || tube.length === 0) return false;
  const hiddenBelow = Math.min(state.specials[tubeIdx]?.hiddenBelow ?? 0, Math.max(0, tube.length - 1));
  return slotIdx < hiddenBelow;
}

export function isTubeComplete(tube: readonly number[]): boolean {
  if (tube.length !== TUBE_CAPACITY) return false;
  const c = tube[0];
  return tube.every((x) => x === c);
}

export function isColorSortSolved(tubes: readonly Tube[]): boolean {
  return tubes.every((t) => t.length === 0 || isTubeComplete(t));
}

export function isColorSortStateSolved(state: ColorSortState): boolean {
  return state.tubes.every((t, idx) => {
    if (isTubeBlocked(state, idx)) return false;
    return t.length === 0 || isTubeComplete(t);
  });
}

export function canPour(fromTube: readonly number[], toTube: readonly number[]): boolean {
  if (fromTube.length === 0 || toTube.length >= TUBE_CAPACITY) return false;
  if (toTube.length === 0) return true;
  return fromTube[fromTube.length - 1] === toTube[toTube.length - 1];
}

export function canPourInState(
  state: ColorSortState,
  fromIdx: number,
  toIdx: number,
): boolean {
  if (fromIdx === toIdx) return false;
  if (isTubeBlocked(state, fromIdx) || isTubeBlocked(state, toIdx)) return false;
  const from = state.tubes[fromIdx];
  const to = state.tubes[toIdx];
  if (!from || !to || from.length === 0 || to.length >= TUBE_CAPACITY) return false;

  const topColor = from[from.length - 1];
  const restricted = state.specials[toIdx]?.restrictedColor;
  if (restricted !== undefined && topColor !== restricted) return false;

  if (to.length === 0) return true;
  return to[to.length - 1] === topColor;
}

export function applyPour(
  tubes: readonly Tube[],
  fromIdx: number,
  toIdx: number,
): { tubes: Tube[]; movedCount: number } | null {
  if (fromIdx === toIdx) return null;
  const from = tubes[fromIdx];
  const to = tubes[toIdx];
  if (!from || !to || !canPour(from, to)) return null;

  const topColor = from[from.length - 1];
  let streak = 0;
  for (let i = from.length - 1; i >= 0; i -= 1) {
    if (from[i] === topColor) streak += 1;
    else break;
  }

  const space = TUBE_CAPACITY - to.length;
  const movedCount = Math.min(streak, space);
  if (movedCount <= 0) return null;

  const next = tubes.map((t) => [...t]);
  for (let i = 0; i < movedCount; i += 1) {
    const popped = next[fromIdx].pop()!;
    next[toIdx].push(popped);
  }
  return { tubes: next, movedCount };
}

export function applyPourState(
  state: ColorSortState,
  fromIdx: number,
  toIdx: number,
): PourOutcome | null {
  if (!canPourInState(state, fromIdx, toIdx)) return null;

  const from = state.tubes[fromIdx];
  const to = state.tubes[toIdx];
  const topColor = from[from.length - 1];
  const hiddenBelowFrom = Math.min(
    state.specials[fromIdx]?.hiddenBelow ?? 0,
    Math.max(0, from.length - 1),
  );

  // Nunca puxa camadas misteriosas (?) debaixo antes de ficarem expostas no topo
  let visibleStreak = 0;
  for (let i = from.length - 1; i >= hiddenBelowFrom; i -= 1) {
    if (from[i] === topColor) visibleStreak += 1;
    else break;
  }

  const space = TUBE_CAPACITY - to.length;
  const movedCount = Math.min(visibleStreak, space);
  if (movedCount <= 0) return null;

  const nextTubes = state.tubes.map((t) => [...t]);
  const nextSpecials = state.specials.map((sp) => ({ ...sp }));

  for (let i = 0; i < movedCount; i += 1) {
    const popped = nextTubes[fromIdx].pop()!;
    nextTubes[toIdx].push(popped);
  }

  // Revela bloco oculto se a camada oculta passou a ser a camada do topo (ou tubo esvaziou)
  const revealedMystery: number[] = [];
  const prevHidden = nextSpecials[fromIdx].hiddenBelow ?? 0;
  if (prevHidden > 0) {
    const remaining = nextTubes[fromIdx].length;
    const clamped = remaining === 0 ? 0 : Math.min(prevHidden, remaining - 1);
    if (clamped < prevHidden) {
      revealedMystery.push(fromIdx);
    }
    nextSpecials[fromIdx].hiddenBelow = clamped > 0 ? clamped : undefined;
  }

  const completedTube = isTubeComplete(nextTubes[toIdx]);
  if (completedTube && nextSpecials[toIdx].restrictedColor === topColor) {
    nextSpecials[toIdx].restrictedColor = undefined;
  }

  // Avança contador de despejos e descongela tubos de gelo
  const meltedIce: number[] = [];
  for (let i = 0; i < nextSpecials.length; i += 1) {
    const f = nextSpecials[i].frozenMovesLeft;
    if (f !== undefined && f > 0) {
      const nextF = f - 1;
      if (nextF <= 0) {
        nextSpecials[i].frozenMovesLeft = undefined;
        meltedIce.push(i);
      } else {
        nextSpecials[i].frozenMovesLeft = nextF;
      }
    }
  }

  // Avalia tubos já completos para levantar panos e abrir cadeados por cor-chave (em loop cascata)
  const unlockedCloth: number[] = [];
  const unlockedLock: number[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    let completedCount = 0;
    const completedColors = new Set<number>();

    for (let i = 0; i < nextTubes.length; i += 1) {
      if (!isSpecialBlocked(nextSpecials[i]) && isTubeComplete(nextTubes[i])) {
        completedCount += 1;
        completedColors.add(nextTubes[i][0]);
      }
    }

    for (let i = 0; i < nextSpecials.length; i += 1) {
      const reqCount = nextSpecials[i].clothUnlockAt;
      if (reqCount !== undefined && completedCount >= reqCount) {
        nextSpecials[i].clothUnlockAt = undefined;
        unlockedCloth.push(i);
        changed = true;
      }
      const keyColor = nextSpecials[i].lockedKeyColor;
      if (keyColor !== undefined && completedColors.has(keyColor)) {
        nextSpecials[i].lockedKeyColor = undefined;
        unlockedLock.push(i);
        changed = true;
      }
    }
  }

  const nextState: ColorSortState = {
    ...state,
    tubes: nextTubes,
    specials: nextSpecials,
    totalPours: state.totalPours + 1,
  };

  return {
    state: nextState,
    movedCount,
    colorId: topColor,
    unlockedCloth,
    meltedIce,
    unlockedLock,
    revealedMystery,
    completedTube,
  };
}

function isMonocolor(tube: readonly number[]): boolean {
  if (tube.length === 0) return true;
  return tube.every((c) => c === tube[0]);
}

function serializeTubes(tubes: readonly Tube[]): string {
  return [...tubes].map((t) => t.join(',')).sort().join('|');
}

function serializeState(state: ColorSortState): string {
  return state.tubes
    .map((t, i) => {
      const sp = state.specials[i];
      const tag = `${sp?.hiddenBelow ?? 0}:${sp?.clothUnlockAt ?? ''}:${sp?.frozenMovesLeft ?? ''}:${sp?.restrictedColor ?? ''}:${sp?.lockedKeyColor ?? ''}`;
      return `${t.join(',')}[${tag}]`;
    })
    .sort()
    .join('|');
}

export function findNextColorSortMove(
  tubes: readonly Tube[],
  maxVisited = 3500,
): { from: number; to: number } | null {
  if (isColorSortSolved(tubes)) return null;

  const visited = new Set<string>();
  const queue: { state: Tube[]; firstMove: { from: number; to: number } | null }[] = [
    { state: tubes.map((t) => [...t]), firstMove: null },
  ];
  visited.add(serializeTubes(tubes));

  while (queue.length > 0 && visited.size < maxVisited) {
    const curr = queue.shift()!;
    const n = curr.state.length;

    for (let i = 0; i < n; i += 1) {
      const from = curr.state[i];
      if (from.length === 0 || isTubeComplete(from)) continue;
      const monoFrom = isMonocolor(from);

      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const to = curr.state[j];
        if (monoFrom && to.length === 0) continue;

        const poured = applyPour(curr.state, i, j);
        if (!poured) continue;

        const firstMove = curr.firstMove ?? { from: i, to: j };
        if (isColorSortSolved(poured.tubes)) {
          return firstMove;
        }
        const key = serializeTubes(poured.tubes);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ state: poured.tubes, firstMove });
        }
      }
    }
  }

  for (let i = 0; i < tubes.length; i += 1) {
    if (tubes[i].length === 0 || isTubeComplete(tubes[i])) continue;
    for (let j = 0; j < tubes.length; j += 1) {
      if (i === j) continue;
      if (tubes[j].length > 0 && canPour(tubes[i], tubes[j])) {
        return { from: i, to: j };
      }
    }
  }
  for (let i = 0; i < tubes.length; i += 1) {
    if (tubes[i].length === 0 || isMonocolor(tubes[i])) continue;
    for (let j = 0; j < tubes.length; j += 1) {
      if (tubes[j].length === 0) return { from: i, to: j };
    }
  }
  return null;
}

export function findNextColorSortMoveState(
  state: ColorSortState,
  maxVisited = 3500,
): { from: number; to: number } | null {
  if (isColorSortStateSolved(state)) return null;

  const visited = new Set<string>();
  const queue: { st: ColorSortState; firstMove: { from: number; to: number } | null }[] = [
    { st: state, firstMove: null },
  ];
  visited.add(serializeState(state));

  while (queue.length > 0 && visited.size < maxVisited) {
    const curr = queue.shift()!;
    const n = curr.st.tubes.length;

    for (let i = 0; i < n; i += 1) {
      if (isTubeBlocked(curr.st, i)) continue;
      const from = curr.st.tubes[i];
      if (from.length === 0 || isTubeComplete(from)) continue;
      const monoFrom = isMonocolor(from) && !(curr.st.specials[i]?.hiddenBelow ?? 0);

      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const to = curr.st.tubes[j];
        if (monoFrom && to.length === 0 && curr.st.specials[j]?.restrictedColor === undefined) {
          continue;
        }

        const poured = applyPourState(curr.st, i, j);
        if (!poured) continue;

        const firstMove = curr.firstMove ?? { from: i, to: j };
        if (isColorSortStateSolved(poured.state)) {
          return firstMove;
        }
        const key = serializeState(poured.state);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ st: poured.state, firstMove });
        }
      }
    }
  }

  for (let i = 0; i < state.tubes.length; i += 1) {
    if (isTubeBlocked(state, i) || state.tubes[i].length === 0 || isTubeComplete(state.tubes[i])) continue;
    for (let j = 0; j < state.tubes.length; j += 1) {
      if (i === j) continue;
      if (state.tubes[j].length > 0 && canPourInState(state, i, j)) {
        return { from: i, to: j };
      }
    }
  }
  for (let i = 0; i < state.tubes.length; i += 1) {
    if (isTubeBlocked(state, i) || state.tubes[i].length === 0) continue;
    if (isMonocolor(state.tubes[i]) && !(state.specials[i]?.hiddenBelow ?? 0)) continue;
    for (let j = 0; j < state.tubes.length; j += 1) {
      if (state.tubes[j].length === 0 && canPourInState(state, i, j)) {
        return { from: i, to: j };
      }
    }
  }
  return null;
}

type MechanicTag = 'mystery' | 'cloth' | 'frozen' | 'restricted' | 'lock';

function pickLevelPlan(
  difficulty: Difficulty,
  level: number,
  rng: () => number,
): { colorCount: number; layout: TubeLayoutId; mechanics: MechanicTag[] } {
  const layoutsByPool: Record<Difficulty, TubeLayoutId[]> = {
    easy: ['single-shelf', 'double-shelf', 'pyramid', 'v-arc'],
    normal: ['double-shelf', 'pyramid', 'v-arc'],
    hard: ['double-shelf', 'pyramid', 'v-arc', 'lab-triple'],
    extraHard: ['pyramid', 'v-arc', 'lab-triple'],
  };

  let colorCount = BASE_COLORS_BY_DIFF[difficulty];
  if (level > 1) {
    if (difficulty === 'easy') colorCount = 4 + ((level - 1) % 3); // 4..6
    else if (difficulty === 'normal') colorCount = 5 + ((level - 1) % 4); // 5..8
    else if (difficulty === 'hard') colorCount = 7 + ((level - 1) % 4); // 7..10
    else colorCount = 8 + ((level - 1) % 5); // 8..12
  }

  const layoutPool = layoutsByPool[difficulty];
  let layout = layoutPool[(level - 1) % layoutPool.length];
  if (colorCount + 2 <= 6 && level === 1 && difficulty === 'easy') {
    layout = 'single-shelf';
  }
  if (colorCount + 2 >= 11 && layout === 'single-shelf') {
    layout = 'lab-triple';
  }

  let mechanics: MechanicTag[] = [];
  if (difficulty === 'easy' || difficulty === 'normal') {
    if (level === 1) mechanics = [];
    else if (level === 2) mechanics = ['mystery'];
    else if (level === 3) mechanics = ['cloth'];
    else if (level === 4) mechanics = ['frozen'];
    else if (level === 5) mechanics = ['restricted'];
    else if (level === 6) mechanics = ['lock'];
    else {
      const all: MechanicTag[] = ['mystery', 'cloth', 'frozen', 'restricted', 'lock'];
      const picked = [...all].sort(() => rng() - 0.5);
      mechanics = picked.slice(0, level >= 9 ? 3 : 2);
    }
  } else if (difficulty === 'hard') {
    if (level === 1) mechanics = ['mystery', 'frozen'];
    else if (level === 2) mechanics = ['cloth', 'mystery'];
    else if (level === 3) mechanics = ['restricted', 'lock'];
    else {
      const all: MechanicTag[] = ['mystery', 'cloth', 'frozen', 'restricted', 'lock'];
      const picked = [...all].sort(() => rng() - 0.5);
      mechanics = picked.slice(0, 3);
    }
  } else {
    if (level === 1) mechanics = ['cloth', 'mystery', 'frozen'];
    else {
      const all: MechanicTag[] = ['mystery', 'cloth', 'frozen', 'restricted', 'lock'];
      const picked = [...all].sort(() => rng() - 0.5);
      mechanics = picked.slice(0, level >= 3 ? 4 : 3);
    }
  }

  return { colorCount, layout, mechanics };
}

function shuffleInPlace<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function generateColorSortLevel(difficulty: Difficulty, level: number): ColorSortLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const rng = mulberry32(hashSeed(`colorsort-v4-${difficulty}-${safeLevel}`));
  const plan = pickLevelPlan(difficulty, safeLevel, rng);
  const { colorCount, layout, mechanics } = plan;

  const hasCloth = mechanics.includes('cloth');
  const hasLock = mechanics.includes('lock');
  const hasFrozen = mechanics.includes('frozen');
  const hasMystery = mechanics.includes('mystery');
  const hasRestricted = mechanics.includes('restricted');

  // Tubos bloqueados inicialmente (pano / cadeado) recebem apenas cores de um grupo isolado para garantir zero soft-lock
  const blockedColorSlots = (hasCloth ? 1 : 0) + (hasLock ? 1 : 0);
  const canIsolateColors = colorCount >= blockedColorSlots + 2;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const specials: TubeSpecialState[] = [];
    const tubes: Tube[] = [];

    if (blockedColorSlots > 0 && canIsolateColors) {
      const openColorCount = colorCount - blockedColorSlots;
      const openPool: number[] = [];
      for (let c = 0; c < openColorCount; c += 1) {
        for (let k = 0; k < TUBE_CAPACITY; k += 1) openPool.push(c);
      }
      shuffleInPlace(openPool, rng);

      for (let i = 0; i < openColorCount; i += 1) {
        tubes.push(openPool.slice(i * TUBE_CAPACITY, (i + 1) * TUBE_CAPACITY));
        specials.push({});
      }

      // Garante que cada cor bloqueada tem suas 4 camadas misturadas fora das cores abertas
      const sealedPool: number[] = [];
      for (let c = openColorCount; c < colorCount; c += 1) {
        for (let k = 0; k < TUBE_CAPACITY; k += 1) sealedPool.push(c);
      }
      shuffleInPlace(sealedPool, rng);
      for (let b = 0; b < blockedColorSlots; b += 1) {
        tubes.push(sealedPool.slice(b * TUBE_CAPACITY, (b + 1) * TUBE_CAPACITY));
        specials.push({});
      }

      // Se apenas 1 cor isolada sobrar, ela ficaria já completa se fosse 1 bloco só -> garante >= 2 ou mistura com 1 cor aberta
      if (blockedColorSlots === 1 && openColorCount >= 2) {
        // Troca 2 camadas do último tubo aberto com 2 camadas do tubo selado para não nascer completo, mantendo openColorCount-1 cores livres
        const lastOpenIdx = openColorCount - 1;
        const sealedIdx = openColorCount;
        const tOpen = tubes[lastOpenIdx];
        const tSealed = tubes[sealedIdx];
        [tOpen[1], tSealed[1]] = [tSealed[1], tOpen[1]];
        [tOpen[3], tSealed[3]] = [tSealed[3], tOpen[3]];
      }

      let sealedCursor = openColorCount;
      if (hasCloth && sealedCursor < colorCount) {
        const clothReq = difficulty === 'extraHard' && openColorCount >= 3 ? 2 : 1;
        specials[sealedCursor].clothUnlockAt = clothReq;
        sealedCursor += 1;
      }
      if (hasLock && sealedCursor < colorCount) {
        // A cor chave SEMPRE está 100% disponível nos tubos abertos!
        const keyColor = Math.floor(rng() * Math.max(1, openColorCount - 1));
        specials[sealedCursor].lockedKeyColor = keyColor;
      }
    } else {
      const pool: number[] = [];
      for (let c = 0; c < colorCount; c += 1) {
        for (let k = 0; k < TUBE_CAPACITY; k += 1) pool.push(c);
      }
      shuffleInPlace(pool, rng);
      for (let c = 0; c < colorCount; c += 1) {
        tubes.push(pool.slice(c * TUBE_CAPACITY, (c + 1) * TUBE_CAPACITY));
        specials.push({});
      }
    }

    // Rejeita se algum tubo cheio já iniciou completo
    if (tubes.some((t) => isTubeComplete(t))) continue;

    // Adiciona tubos vazios (2 universais; +1 tubo com cor exclusiva se mecânica 'restricted' ativa)
    tubes.push([], []);
    specials.push({}, {});
    if (hasRestricted) {
      const rc = Math.floor(rng() * Math.max(1, colorCount - blockedColorSlots));
      tubes.push([]);
      specials.push({ restrictedColor: rc });
    }

    // Aplica tubos congelados apenas em tubos inicialmente não-selados e que não bloqueiem todas as jogadas iniciais
    if (hasFrozen) {
      const unblockedFilled = tubes
        .map((t, i) => ({ t, i }))
        .filter(({ t, i }) => t.length === TUBE_CAPACITY && !isSpecialBlocked(specials[i]));
      const freezeQuota = difficulty === 'extraHard' && unblockedFilled.length >= 5 ? 2 : 1;
      const freezeIndices = unblockedFilled.slice(0, freezeQuota).map((x) => x.i);
      freezeIndices.forEach((tIdx, k) => {
        specials[tIdx].frozenMovesLeft = 3 + (k % 2);
      });
    }

    // Aplica camadas misteriosas ('?') abaixo do topo em 2..4 tubos aleatórios
    if (hasMystery) {
      const mysteryCandidates = tubes
        .map((t, i) => ({ t, i }))
        .filter(({ t }) => t.length === TUBE_CAPACITY)
        .map(({ i }) => i);
      shuffleInPlace(mysteryCandidates, rng);
      const count = Math.min(mysteryCandidates.length, difficulty === 'easy' ? 2 : 3);
      for (let m = 0; m < count; m += 1) {
        const tIdx = mysteryCandidates[m];
        specials[tIdx].hiddenBelow = m === 0 && difficulty !== 'easy' ? 3 : 2;
      }
    }

    const activeMechanics: string[] = [];
    if (hasMystery) activeMechanics.push('Blocos Ocultos (?)');
    if (hasCloth) activeMechanics.push('Pano Protetor');
    if (hasFrozen) activeMechanics.push('Tubo Congelado');
    if (hasRestricted) activeMechanics.push('Cor Exclusiva');
    if (hasLock) activeMechanics.push('Cadeado de Cor');

    const candidate: ColorSortState = {
      tubes,
      specials,
      colorCount,
      layout,
      activeMechanics,
      extraTubeUsed: false,
      totalPours: 0,
    };

    if (findNextColorSortMoveState(candidate, 300) !== null) {
      return candidate;
    }
  }

  // Fallback determinístico garantido
  const tubes: Tube[] = [];
  const specials: TubeSpecialState[] = [];
  for (let t = 0; t < colorCount; t += 1) {
    const tube: number[] = [];
    for (let k = 0; k < TUBE_CAPACITY; k += 1) {
      tube.push((t + k) % colorCount);
    }
    tubes.push(tube);
    specials.push({});
  }
  tubes.push([], []);
  specials.push({}, {});
  return {
    tubes,
    specials,
    colorCount,
    layout: colorCount + 2 <= 6 ? 'single-shelf' : 'double-shelf',
    activeMechanics: [],
    extraTubeUsed: false,
    totalPours: 0,
  };
}

/**
 * Organiza os índices dos tubos em fileiras e deslocamentos verticais
 * para variar a disposição visual do laboratório a cada fase.
 */
export function getTubeRowsForLayout(
  count: number,
  layout: TubeLayoutId,
): { rowIndices: number[][]; arcOffsets: number[] } {
  const all = Array.from({ length: count }, (_, i) => i);
  const zeroOffsets = Array(count).fill(0);

  if (count <= 6 && layout === 'single-shelf') {
    return { rowIndices: [all], arcOffsets: zeroOffsets };
  }

  if (layout === 'pyramid') {
    const topCount = Math.max(2, Math.floor(count * 0.42));
    return {
      rowIndices: [all.slice(0, topCount), all.slice(topCount)],
      arcOffsets: zeroOffsets,
    };
  }

  if (layout === 'v-arc') {
    const topCount = Math.ceil(count / 2);
    const rows = [all.slice(0, topCount), all.slice(topCount)];
    const arcOffsets = all.map((_, idx) => {
      const inFirst = idx < topCount;
      const rowLen = inFirst ? topCount : count - topCount;
      const pos = inFirst ? idx : idx - topCount;
      const center = (rowLen - 1) / 2;
      const distNorm = center > 0 ? Math.abs(pos - center) / center : 0;
      return inFirst ? Math.round((1 - distNorm) * 10) : Math.round(distNorm * 8);
    });
    return { rowIndices: rows, arcOffsets };
  }

  if (layout === 'lab-triple' && count >= 9) {
    const r1 = Math.ceil(count / 3);
    const r2 = Math.ceil((count - r1) / 2);
    return {
      rowIndices: [all.slice(0, r1), all.slice(r1, r1 + r2), all.slice(r1 + r2)],
      arcOffsets: zeroOffsets,
    };
  }

  // double-shelf padrão
  const topCount = Math.ceil(count / 2);
  return {
    rowIndices: [all.slice(0, topCount), all.slice(topCount)],
    arcOffsets: zeroOffsets,
  };
}
