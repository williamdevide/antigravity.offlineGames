export type DominoPlayer = 0 | 1;
export type DominoSide = 'left' | 'right';
export type DominoDifficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface PlacedDomino {
  tile: DominoTile;
  left: number;
  right: number;
  isDouble: boolean;
}

export interface DominoMove {
  tileId: string;
  side: DominoSide;
}

export type DominoAiDecision =
  | { type: 'play'; tileId: string; side: DominoSide }
  | { type: 'draw' }
  | { type: 'pass' };

export interface DominoState {
  hands: [DominoTile[], DominoTile[]];
  boneyard: DominoTile[];
  chain: PlacedDomino[];
  leftEnd: number | null;
  rightEnd: number | null;
  turn: DominoPlayer;
  consecutivePasses: number;
  status: 'playing' | 'won' | 'draw';
  winner: DominoPlayer | null;
  winReason: 'emptied' | 'blocked' | null;
  lastMove: { player: DominoPlayer; tileId: string; side: DominoSide } | null;
  lastPassPlayer: DominoPlayer | null;
  moveCount: number;
}

/** Cria o conjunto clássico duplo-seis com 28 peças únicas. */
export function createDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) {
      tiles.push({ id: `${a}-${b}`, a, b });
    }
  }
  return tiles;
}

/** Gerador determinístico simples (Mulberry32) para seeds reproduzíveis em testes. */
function createRng(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getTilePipSum(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function getHandPipSum(hand: readonly DominoTile[]): number {
  let total = 0;
  for (let i = 0; i < hand.length; i += 1) {
    total += hand[i].a + hand[i].b;
  }
  return total;
}

/** Decide quem inicia pela regra clássica: maior bucha, ou maior soma de pontos. */
function pickStartingPlayer(hands: [DominoTile[], DominoTile[]]): DominoPlayer {
  for (let pip = 6; pip >= 0; pip -= 1) {
    const id = `${pip}-${pip}`;
    if (hands[0].some((t) => t.id === id)) return 0;
    if (hands[1].some((t) => t.id === id)) return 1;
  }
  const best0 = Math.max(...hands[0].map(getTilePipSum), -1);
  const best1 = Math.max(...hands[1].map(getTilePipSum), -1);
  return best1 > best0 ? 1 : 0;
}

export function createInitialDominoState(seed?: number): DominoState {
  const deck = shuffle(createDominoSet(), createRng(seed));
  const hand0 = deck.slice(0, 7);
  const hand1 = deck.slice(7, 14);
  const boneyard = deck.slice(14);
  const hands: [DominoTile[], DominoTile[]] = [hand0, hand1];

  return {
    hands,
    boneyard,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    turn: pickStartingPlayer(hands),
    consecutivePasses: 0,
    status: 'playing',
    winner: null,
    winReason: null,
    lastMove: null,
    lastPassPlayer: null,
    moveCount: 0,
  };
}

/** Retorna em quais pontas a peça pode ser encaixada na mesa atual. */
export function getPlayableSides(state: DominoState, tile: DominoTile): DominoSide[] {
  if (state.status !== 'playing') return [];
  if (state.chain.length === 0 || state.leftEnd === null || state.rightEnd === null) {
    return ['right'];
  }
  const sides: DominoSide[] = [];
  if (tile.a === state.leftEnd || tile.b === state.leftEnd) {
    sides.push('left');
  }
  if (tile.a === state.rightEnd || tile.b === state.rightEnd) {
    sides.push('right');
  }
  return sides;
}

export function getLegalDominoMoves(
  state: DominoState,
  player: DominoPlayer = state.turn,
): DominoMove[] {
  if (state.status !== 'playing') return [];
  const hand = state.hands[player];
  const moves: DominoMove[] = [];
  for (let i = 0; i < hand.length; i += 1) {
    const tile = hand[i];
    const sides = getPlayableSides(state, tile);
    for (let s = 0; s < sides.length; s += 1) {
      moves.push({ tileId: tile.id, side: sides[s] });
    }
  }
  return moves;
}

export function canPlayerPlay(state: DominoState, player: DominoPlayer = state.turn): boolean {
  return getLegalDominoMoves(state, player).length > 0;
}

export function isValidDominoMove(state: DominoState, tileId: string, side: DominoSide): boolean {
  if (state.status !== 'playing') return false;
  const tile = state.hands[state.turn].find((t) => t.id === tileId);
  if (!tile) return false;
  return getPlayableSides(state, tile).includes(side);
}

/** Encaixa a peça na ponta escolhida, orientando os valores de leitura da cadeia. */
export function playDominoMove(
  state: DominoState,
  tileId: string,
  side: DominoSide,
): DominoState {
  if (!isValidDominoMove(state, tileId, side)) return state;

  const player = state.turn;
  const hand = state.hands[player];
  const tileIdx = hand.findIndex((t) => t.id === tileId);
  const tile = hand[tileIdx];
  const nextHand = [...hand.slice(0, tileIdx), ...hand.slice(tileIdx + 1)];
  const nextHands: [DominoTile[], DominoTile[]] =
    player === 0 ? [nextHand, [...state.hands[1]]] : [[...state.hands[0]], nextHand];

  let placed: PlacedDomino;
  let nextChain: PlacedDomino[];
  let nextLeft: number;
  let nextRight: number;

  if (state.chain.length === 0 || state.leftEnd === null || state.rightEnd === null) {
    placed = { tile, left: tile.a, right: tile.b, isDouble: tile.a === tile.b };
    nextChain = [placed];
    nextLeft = placed.left;
    nextRight = placed.right;
  } else if (side === 'left') {
    // O lado direito da nova peça deve encostar na ponta esquerda atual.
    const matchRight = state.leftEnd;
    const exposedLeft = tile.a === matchRight ? tile.b : tile.a;
    placed = {
      tile,
      left: exposedLeft,
      right: matchRight,
      isDouble: tile.a === tile.b,
    };
    nextChain = [placed, ...state.chain];
    nextLeft = exposedLeft;
    nextRight = state.rightEnd;
  } else {
    // O lado esquerdo da nova peça deve encostar na ponta direita atual.
    const matchLeft = state.rightEnd;
    const exposedRight = tile.a === matchLeft ? tile.b : tile.a;
    placed = {
      tile,
      left: matchLeft,
      right: exposedRight,
      isDouble: tile.a === tile.b,
    };
    nextChain = [...state.chain, placed];
    nextLeft = state.leftEnd;
    nextRight = exposedRight;
  }

  const nextPlayer: DominoPlayer = player === 0 ? 1 : 0;
  const wonByEmpty = nextHand.length === 0;

  return {
    hands: nextHands,
    boneyard: state.boneyard,
    chain: nextChain,
    leftEnd: nextLeft,
    rightEnd: nextRight,
    turn: wonByEmpty ? player : nextPlayer,
    consecutivePasses: 0,
    status: wonByEmpty ? 'won' : 'playing',
    winner: wonByEmpty ? player : null,
    winReason: wonByEmpty ? 'emptied' : null,
    lastMove: { player, tileId: tile.id, side },
    lastPassPlayer: null,
    moveCount: state.moveCount + 1,
  };
}

/** Compra uma peça do monte (apenas quando o jogador da vez não tem jogada). */
export function drawDominoTile(state: DominoState): DominoState {
  if (state.status !== 'playing') return state;
  if (state.boneyard.length === 0) return state;
  if (canPlayerPlay(state, state.turn)) return state;

  const drawn = state.boneyard[0];
  const nextBoneyard = state.boneyard.slice(1);
  const nextHands: [DominoTile[], DominoTile[]] =
    state.turn === 0
      ? [[...state.hands[0], drawn], [...state.hands[1]]]
      : [[...state.hands[0]], [...state.hands[1], drawn]];

  return {
    ...state,
    hands: nextHands,
    boneyard: nextBoneyard,
    lastPassPlayer: null,
  };
}

/** Passa a vez quando o monte está vazio e não há jogada; 2 passes seguidos travam o jogo. */
export function passDominoTurn(state: DominoState): DominoState {
  if (state.status !== 'playing') return state;
  if (state.boneyard.length > 0) return state;
  if (canPlayerPlay(state, state.turn)) return state;

  const nextPasses = state.consecutivePasses + 1;
  const passer = state.turn;
  const nextPlayer: DominoPlayer = passer === 0 ? 1 : 0;

  if (nextPasses >= 2) {
    const sum0 = getHandPipSum(state.hands[0]);
    const sum1 = getHandPipSum(state.hands[1]);
    if (sum0 === sum1) {
      return {
        ...state,
        consecutivePasses: nextPasses,
        status: 'draw',
        winner: null,
        winReason: 'blocked',
        lastPassPlayer: passer,
      };
    }
    return {
      ...state,
      consecutivePasses: nextPasses,
      status: 'won',
      winner: sum0 < sum1 ? 0 : 1,
      winReason: 'blocked',
      lastPassPlayer: passer,
    };
  }

  return {
    ...state,
    turn: nextPlayer,
    consecutivePasses: nextPasses,
    lastPassPlayer: passer,
  };
}

function countPipInHand(hand: readonly DominoTile[], pip: number): number {
  let count = 0;
  for (let i = 0; i < hand.length; i += 1) {
    if (hand[i].a === pip || hand[i].b === pip) count += 1;
  }
  return count;
}

function countPipPlayed(chain: readonly PlacedDomino[], pip: number): number {
  let count = 0;
  for (let i = 0; i < chain.length; i += 1) {
    if (chain[i].tile.a === pip || chain[i].tile.b === pip) count += 1;
  }
  return count;
}

/** Heurística de escolha do bot escalada pelas 4 dificuldades. */
export function chooseDominoAiMove(
  state: DominoState,
  difficulty: DominoDifficulty,
  rng: () => number = Math.random,
): DominoAiDecision {
  if (state.status !== 'playing') return { type: 'pass' };

  const moves = getLegalDominoMoves(state, state.turn);
  if (moves.length === 0) {
    return state.boneyard.length > 0 ? { type: 'draw' } : { type: 'pass' };
  }

  if (difficulty === 'easy') {
    const pick = moves[Math.floor(rng() * moves.length)];
    return { type: 'play', tileId: pick.tileId, side: pick.side };
  }

  const hand = state.hands[state.turn];
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const tile = hand.find((t) => t.id === move.tileId)!;
    const pipSum = getTilePipSum(tile);
    const isDouble = tile.a === tile.b;
    const simulated = playDominoMove(state, move.tileId, move.side);
    const remainingHand = simulated.hands[state.turn === 0 ? 0 : 1];

    let score = pipSum * 1.6 + (isDouble ? 5 : 0);

    if (difficulty === 'hard' || difficulty === 'extraHard') {
      const leftCount =
        simulated.leftEnd !== null ? countPipInHand(remainingHand, simulated.leftEnd) : 0;
      const rightCount =
        simulated.rightEnd !== null ? countPipInHand(remainingHand, simulated.rightEnd) : 0;
      // Mantém controle das pontas com naipes que ainda possuímos na mão.
      score += (leftCount + rightCount) * 6;
      if (leftCount === 0 && rightCount === 0 && remainingHand.length > 0) {
        score -= 12;
      }
      if (isDouble && remainingHand.some((t) => t.a === tile.a || t.b === tile.a)) {
        score += 4;
      }
    }

    if (difficulty === 'extraHard') {
      // Valoriza travar naipes já muito gastos na mesa (reduz resposta do oponente).
      if (simulated.leftEnd !== null && simulated.rightEnd !== null) {
        const leftPlayed = countPipPlayed(simulated.chain, simulated.leftEnd);
        const rightPlayed = countPipPlayed(simulated.chain, simulated.rightEnd);
        score += (leftPlayed + rightPlayed) * 1.8;
        if (simulated.leftEnd === simulated.rightEnd && leftPlayed >= 4) {
          score += 7;
        }
      }
      // Prioriza encerrar a partida quando possível.
      if (remainingHand.length === 0) {
        score += 1000;
      }
    }

    if (difficulty === 'normal') {
      score += (rng() - 0.5) * 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return { type: 'play', tileId: bestMove.tileId, side: bestMove.side };
}
