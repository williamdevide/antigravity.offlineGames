import type { Difficulty } from '../../types/game';
import { shuffleWithSeed } from '../shared/cardEngine.ts';

export type BaseCardColor = 'red' | 'blue' | 'green' | 'yellow';
export type CardColor = BaseCardColor | 'wild';
export type ColorCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface ColorCard {
  id: string;
  color: CardColor;
  value: ColorCardValue;
}

export interface ColorPlayer {
  id: string;
  name: string;
  isHuman: boolean;
  avatarEmoji: string;
  hand: ColorCard[];
  calledLastCard: boolean;
}

export type TurnDirection = 1 | -1;
export type ColorGamePhase = 'playing' | 'choosing_color' | 'finished';

export interface ColorCardsState {
  difficulty: Difficulty;
  level: number;
  seed: number;
  rngStep: number;
  players: ColorPlayer[];
  drawPile: ColorCard[];
  discardPile: ColorCard[];
  activeColor: BaseCardColor;
  direction: TurnDirection;
  currentTurn: number;
  phase: ColorGamePhase;
  pendingWildCardId: string | null;
  hasDrawnThisTurn: boolean;
  vulnerableLastCardIndex: number | null;
  winnerIndex: number | null;
  turnsPlayed: number;
  lastActionText: string;
  bannerText: string | null;
}

export const BASE_COLORS: readonly BaseCardColor[] = ['red', 'blue', 'green', 'yellow'] as const;

export const COLOR_LABELS_PT: Record<BaseCardColor, string> = {
  red: 'Vermelho',
  blue: 'Azul',
  green: 'Verde',
  yellow: 'Amarelo',
};

const BOT_PROFILES = [
  { id: 'bot-1', name: 'Bia', avatarEmoji: '🦊' },
  { id: 'bot-2', name: 'Léo', avatarEmoji: '🐼' },
  { id: 'bot-3', name: 'Gabi', avatarEmoji: '🦉' },
] as const;

export function getBotCountForDifficulty(difficulty: Difficulty): number {
  switch (difficulty) {
    case 'easy':
      return 1;
    case 'normal':
      return 2;
    case 'hard':
    case 'extraHard':
      return 3;
  }
}

export function getCardDisplaySymbol(value: ColorCardValue): string {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return '🎨';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

export function getCardNamePt(card: ColorCard): string {
  if (card.value === 'wild') return 'Curinga';
  if (card.value === 'wild4') return 'Curinga +4';
  const colorLabel = card.color === 'wild' ? '' : COLOR_LABELS_PT[card.color];
  if (card.value === 'skip') return `Pular ${colorLabel}`;
  if (card.value === 'reverse') return `Inverter ${colorLabel}`;
  if (card.value === 'draw2') return `+2 ${colorLabel}`;
  return `${card.value} ${colorLabel}`;
}

/**
 * Cria o baralho completo de 108 cartas originais (4 cores × [0, 2×1..9, 2×⊘, 2×⇄, 2×+2] + 4×🎨 + 4×+4).
 */
export function createColorDeck(seed = 1): ColorCard[] {
  const deck: ColorCard[] = [];
  let seq = 0;

  for (const color of BASE_COLORS) {
    deck.push({ id: `cc-${color}-0-${seq++}`, color, value: '0' });
    const doubledValues: ColorCardValue[] = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      'skip',
      'reverse',
      'draw2',
    ];
    for (const value of doubledValues) {
      deck.push({ id: `cc-${color}-${value}-a-${seq++}`, color, value });
      deck.push({ id: `cc-${color}-${value}-b-${seq++}`, color, value });
    }
  }

  for (let i = 0; i < 4; i += 1) {
    deck.push({ id: `cc-wild-${i}-${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `cc-wild4-${i}-${seq++}`, color: 'wild', value: 'wild4' });
  }

  return shuffleWithSeed(deck, seed >>> 0);
}

export function canPlayColorCard(
  card: ColorCard,
  topCard: ColorCard,
  activeColor: BaseCardColor,
): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function getPlayableCardIds(
  hand: readonly ColorCard[],
  topCard: ColorCard,
  activeColor: BaseCardColor,
): string[] {
  return hand.filter((c) => canPlayColorCard(c, topCard, activeColor)).map((c) => c.id);
}

export function getTopDiscardCard(state: ColorCardsState): ColorCard {
  return state.discardPile[state.discardPile.length - 1];
}

export function countTotalCardsInGame(state: ColorCardsState): number {
  const handsCount = state.players.reduce((sum, p) => sum + p.hand.length, 0);
  return state.drawPile.length + state.discardPile.length + handsCount;
}

function nextPlayerIndex(
  current: number,
  direction: TurnDirection,
  playerCount: number,
  steps = 1,
): number {
  return (((current + direction * steps) % playerCount) + playerCount) % playerCount;
}

function drawCardsFromPiles(
  drawPile: readonly ColorCard[],
  discardPile: readonly ColorCard[],
  count: number,
  seed: number,
  rngStep: number,
): {
  drawn: ColorCard[];
  drawPile: ColorCard[];
  discardPile: ColorCard[];
  rngStep: number;
} {
  let nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  let step = rngStep;
  const drawn: ColorCard[] = [];

  for (let i = 0; i < count; i += 1) {
    if (nextDraw.length === 0) {
      if (nextDiscard.length <= 1) break;
      const top = nextDiscard[nextDiscard.length - 1];
      const recyclable = nextDiscard.slice(0, -1);
      step += 1;
      nextDraw = shuffleWithSeed(recyclable, (seed + Math.imul(step, 2654435761)) >>> 0);
      nextDiscard = [top];
    }
    const card = nextDraw.pop();
    if (card) drawn.push(card);
  }

  return { drawn, drawPile: nextDraw, discardPile: nextDiscard, rngStep: step };
}

export function createColorCardsGame(
  difficulty: Difficulty,
  level = 1,
  customSeed?: number,
): ColorCardsState {
  const diffOffset: Record<Difficulty, number> = {
    easy: 111,
    normal: 222,
    hard: 333,
    extraHard: 444,
  };
  const seed =
    customSeed !== undefined
      ? customSeed >>> 0
      : (Math.imul(level, 6547) + diffOffset[difficulty] + 42) >>> 0;

  const deck = createColorDeck(seed);
  const botCount = getBotCountForDifficulty(difficulty);

  const players: ColorPlayer[] = [
    { id: 'human', name: 'Você', isHuman: true, avatarEmoji: '😎', hand: [], calledLastCard: false },
    ...BOT_PROFILES.slice(0, botCount).map((profile) => ({
      id: profile.id,
      name: profile.name,
      isHuman: false,
      avatarEmoji: profile.avatarEmoji,
      hand: [] as ColorCard[],
      calledLastCard: false,
    })),
  ];

  // Distribui 7 cartas para cada jogador
  for (let round = 0; round < 7; round += 1) {
    for (const player of players) {
      const card = deck.pop();
      if (card) player.hand.push(card);
    }
  }

  // Primeira carta do descarte: procura uma carta numérica colorida para abertura limpa
  let starterIndex = deck.findIndex(
    (c) => c.color !== 'wild' && c.value !== 'skip' && c.value !== 'reverse' && c.value !== 'draw2',
  );
  if (starterIndex === -1) {
    starterIndex = deck.findIndex((c) => c.color !== 'wild');
  }
  const starterCard =
    starterIndex >= 0 ? deck.splice(starterIndex, 1)[0] : (deck.pop() as ColorCard);
  const activeColor: BaseCardColor =
    starterCard.color === 'wild' ? 'red' : starterCard.color;

  return {
    difficulty,
    level,
    seed,
    rngStep: 1,
    players,
    drawPile: deck,
    discardPile: [starterCard],
    activeColor,
    direction: 1,
    currentTurn: 0,
    phase: 'playing',
    pendingWildCardId: null,
    hasDrawnThisTurn: false,
    vulnerableLastCardIndex: null,
    winnerIndex: null,
    turnsPlayed: 0,
    lastActionText: `Mesa aberta com ${getCardNamePt(starterCard)}. Sua vez!`,
    bannerText: null,
  };
}

export function callLastCard(state: ColorCardsState, playerIndex: number): ColorCardsState {
  if (state.phase === 'finished') return state;
  const player = state.players[playerIndex];
  if (!player || player.hand.length > 2) return state;

  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIndex ? { ...p, calledLastCard: true } : p,
  );
  return {
    ...state,
    players: nextPlayers,
    vulnerableLastCardIndex:
      state.vulnerableLastCardIndex === playerIndex ? null : state.vulnerableLastCardIndex,
    bannerText: `${player.isHuman ? 'VOCÊ' : player.name.toUpperCase()} GRITOU ÚLTIMA!`,
    lastActionText: `${player.name} avisou: ÚLTIMA CARTA!`,
  };
}

export function penalizeMissedLastCard(
  state: ColorCardsState,
  playerIndex: number,
): ColorCardsState {
  if (state.phase === 'finished') return state;
  const player = state.players[playerIndex];
  if (!player || player.hand.length !== 1 || player.calledLastCard) return state;

  const drawRes = drawCardsFromPiles(
    state.drawPile,
    state.discardPile,
    2,
    state.seed,
    state.rngStep,
  );

  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIndex
      ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledLastCard: false }
      : p,
  );

  return {
    ...state,
    players: nextPlayers,
    drawPile: drawRes.drawPile,
    discardPile: drawRes.discardPile,
    rngStep: drawRes.rngStep,
    vulnerableLastCardIndex:
      state.vulnerableLastCardIndex === playerIndex ? null : state.vulnerableLastCardIndex,
    bannerText: `${player.name.toUpperCase()} ESQUECEU ÚLTIMA! +2!`,
    lastActionText: `${player.name} esqueceu de avisar ÚLTIMA e comprou +2 cartas!`,
  };
}

export function playColorCard(
  state: ColorCardsState,
  playerIndex: number,
  cardId: string,
  chosenColor?: BaseCardColor,
): ColorCardsState {
  if (state.phase !== 'playing' && state.phase !== 'choosing_color') return state;
  if (state.currentTurn !== playerIndex) return state;

  const player = state.players[playerIndex];
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return state;

  const card = player.hand[cardIdx];
  const topCard = getTopDiscardCard(state);
  if (!canPlayColorCard(card, topCard, state.activeColor)) return state;

  // Se for carta preta e o humano ainda não escolheu a cor, abre seletor tátil
  if (card.color === 'wild' && !chosenColor) {
    return {
      ...state,
      phase: 'choosing_color',
      pendingWildCardId: card.id,
    };
  }

  const nextActiveColor: BaseCardColor =
    card.color === 'wild' ? (chosenColor ?? 'red') : card.color;

  // Remove a carta da mão do jogador (mantendo invariante de 1 zona por carta)
  const remainingHand = [...player.hand.slice(0, cardIdx), ...player.hand.slice(cardIdx + 1)];
  let nextPlayers = state.players.map((p, idx) =>
    idx === playerIndex
      ? {
          ...p,
          hand: remainingHand,
          calledLastCard: remainingHand.length <= 1 ? p.calledLastCard : false,
        }
      : p,
  );

  let nextDrawPile = state.drawPile;
  let nextDiscardPile = [...state.discardPile, card];
  let nextRngStep = state.rngStep;
  let nextDirection: TurnDirection = state.direction;
  let stepAdvance = 1;
  let bannerText: string | null = null;
  let lastActionText = `${player.name} jogou ${getCardNamePt(card)}.`;

  // Vitória imediata ao zerar a mão!
  if (remainingHand.length === 0) {
    return {
      ...state,
      players: nextPlayers,
      drawPile: nextDrawPile,
      discardPile: nextDiscardPile,
      activeColor: nextActiveColor,
      phase: 'finished',
      pendingWildCardId: null,
      hasDrawnThisTurn: false,
      vulnerableLastCardIndex: null,
      winnerIndex: playerIndex,
      turnsPlayed: state.turnsPlayed + 1,
      lastActionText: `${player.name} bateu com ${getCardNamePt(card)}!`,
      bannerText: player.isHuman ? 'VOCÊ BATEU!' : `${player.name.toUpperCase()} BATEU!`,
    };
  }

  const playerCount = nextPlayers.length;
  const victimIndex = nextPlayerIndex(playerIndex, nextDirection, playerCount, 1);

  if (card.value === 'reverse') {
    nextDirection = (nextDirection * -1) as TurnDirection;
    if (playerCount === 2) {
      // Em 2 jogadores, Inverter age como Pular (joga novamente)
      stepAdvance = 2;
      bannerText = 'INVERTEU! JOGA DE NOVO!';
      lastActionText = `${player.name} inverteu a roda e joga novamente!`;
    } else {
      stepAdvance = 1;
      bannerText = nextDirection === 1 ? 'SENTIDO HORÁRIO ↻' : 'SENTIDO ANTI-HORÁRIO ↺';
      lastActionText = `${player.name} inverteu o sentido da mesa!`;
    }
  } else if (card.value === 'skip') {
    stepAdvance = 2;
    const skipped = nextPlayers[victimIndex];
    bannerText = `${skipped.name.toUpperCase()} PULADO! ⊘`;
    lastActionText = `${player.name} pulou a vez de ${skipped.name}!`;
  } else if (card.value === 'draw2' || card.value === 'wild4') {
    const penaltyCount = card.value === 'draw2' ? 2 : 4;
    const drawRes = drawCardsFromPiles(
      nextDrawPile,
      nextDiscardPile,
      penaltyCount,
      state.seed,
      nextRngStep,
    );
    nextDrawPile = drawRes.drawPile;
    nextDiscardPile = drawRes.discardPile;
    nextRngStep = drawRes.rngStep;

    const victim = nextPlayers[victimIndex];
    nextPlayers = nextPlayers.map((p, idx) =>
      idx === victimIndex
        ? { ...p, hand: [...p.hand, ...drawRes.drawn], calledLastCard: false }
        : p,
    );
    stepAdvance = 2;
    bannerText =
      card.value === 'wild4'
        ? `+4 E COR ${COLOR_LABELS_PT[nextActiveColor].toUpperCase()}!`
        : `+2 PARA ${victim.name.toUpperCase()}!`;
    lastActionText = `${player.name} mandou +${penaltyCount} para ${victim.name}${
      card.value === 'wild4' ? ` (cor ${COLOR_LABELS_PT[nextActiveColor]})` : ''
    }!`;
  } else if (card.value === 'wild') {
    bannerText = `COR: ${COLOR_LABELS_PT[nextActiveColor].toUpperCase()}!`;
    lastActionText = `${player.name} mudou a cor para ${COLOR_LABELS_PT[nextActiveColor]}!`;
  }

  const nextTurn = nextPlayerIndex(playerIndex, nextDirection, playerCount, stepAdvance);
  const becameVulnerable = remainingHand.length === 1 && !nextPlayers[playerIndex].calledLastCard;

  return {
    ...state,
    players: nextPlayers,
    drawPile: nextDrawPile,
    discardPile: nextDiscardPile,
    rngStep: nextRngStep,
    activeColor: nextActiveColor,
    direction: nextDirection,
    currentTurn: nextTurn,
    phase: 'playing',
    pendingWildCardId: null,
    hasDrawnThisTurn: false,
    vulnerableLastCardIndex: becameVulnerable ? playerIndex : null,
    turnsPlayed: state.turnsPlayed + 1,
    lastActionText,
    bannerText,
  };
}

export function selectWildColor(
  state: ColorCardsState,
  color: BaseCardColor,
): ColorCardsState {
  if (state.phase !== 'choosing_color' || !state.pendingWildCardId) return state;
  return playColorCard(state, state.currentTurn, state.pendingWildCardId, color);
}

export function cancelWildColorSelection(state: ColorCardsState): ColorCardsState {
  if (state.phase !== 'choosing_color') return state;
  return {
    ...state,
    phase: 'playing',
    pendingWildCardId: null,
  };
}

export function drawColorCard(
  state: ColorCardsState,
  playerIndex: number,
): { state: ColorCardsState; drawnCard: ColorCard | null; drawnPlayable: boolean } {
  if (state.phase !== 'playing' || state.currentTurn !== playerIndex) {
    return { state, drawnCard: null, drawnPlayable: false };
  }
  if (state.hasDrawnThisTurn) {
    return { state, drawnCard: null, drawnPlayable: false };
  }

  const drawRes = drawCardsFromPiles(
    state.drawPile,
    state.discardPile,
    1,
    state.seed,
    state.rngStep,
  );
  const drawnCard = drawRes.drawn[0] ?? null;
  const player = state.players[playerIndex];

  if (!drawnCard) {
    const nextTurn = nextPlayerIndex(playerIndex, state.direction, state.players.length, 1);
    return {
      state: {
        ...state,
        currentTurn: nextTurn,
        hasDrawnThisTurn: false,
        turnsPlayed: state.turnsPlayed + 1,
        lastActionText: `Monte vazio — ${player.name} passou a vez.`,
      },
      drawnCard: null,
      drawnPlayable: false,
    };
  }

  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIndex
      ? { ...p, hand: [...p.hand, drawnCard], calledLastCard: false }
      : p,
  );
  const topCard = getTopDiscardCard(state);
  const drawnPlayable = canPlayColorCard(drawnCard, topCard, state.activeColor);

  // Para o humano: se comprou carta jogável, permite jogar agora ou passar a vez
  if (player.isHuman && drawnPlayable) {
    return {
      state: {
        ...state,
        players: nextPlayers,
        drawPile: drawRes.drawPile,
        discardPile: drawRes.discardPile,
        rngStep: drawRes.rngStep,
        hasDrawnThisTurn: true,
        vulnerableLastCardIndex: null,
        lastActionText: `Você comprou ${getCardNamePt(drawnCard)} — pode jogar agora ou passar!`,
        bannerText: null,
      },
      drawnCard,
      drawnPlayable: true,
    };
  }

  // Se não serve (ou bot comprou), se for humano passa a vez; para bot mantemos hasDrawnThisTurn se jogável
  if (!player.isHuman && drawnPlayable) {
    return {
      state: {
        ...state,
        players: nextPlayers,
        drawPile: drawRes.drawPile,
        discardPile: drawRes.discardPile,
        rngStep: drawRes.rngStep,
        hasDrawnThisTurn: true,
        vulnerableLastCardIndex: null,
        lastActionText: `${player.name} comprou uma carta e vai jogar!`,
        bannerText: null,
      },
      drawnCard,
      drawnPlayable: true,
    };
  }

  const nextTurn = nextPlayerIndex(playerIndex, state.direction, nextPlayers.length, 1);
  return {
    state: {
      ...state,
      players: nextPlayers,
      drawPile: drawRes.drawPile,
      discardPile: drawRes.discardPile,
      rngStep: drawRes.rngStep,
      currentTurn: nextTurn,
      hasDrawnThisTurn: false,
      vulnerableLastCardIndex: null,
      turnsPlayed: state.turnsPlayed + 1,
      lastActionText: `${player.name} comprou 1 carta e passou a vez.`,
      bannerText: null,
    },
    drawnCard,
    drawnPlayable: false,
  };
}

export function passTurnAfterDraw(state: ColorCardsState): ColorCardsState {
  if (state.phase !== 'playing' || !state.hasDrawnThisTurn) return state;
  const player = state.players[state.currentTurn];
  const nextTurn = nextPlayerIndex(state.currentTurn, state.direction, state.players.length, 1);
  return {
    ...state,
    currentTurn: nextTurn,
    hasDrawnThisTurn: false,
    turnsPlayed: state.turnsPlayed + 1,
    lastActionText: `${player.name} passou a vez.`,
  };
}

export function chooseBestColorForHand(hand: readonly ColorCard[]): BaseCardColor {
  const counts: Record<BaseCardColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
  };
  for (const c of hand) {
    if (c.color !== 'wild') {
      counts[c.color] += 1;
    }
  }
  let best: BaseCardColor = 'red';
  let max = -1;
  for (const color of BASE_COLORS) {
    if (counts[color] > max) {
      max = counts[color];
      best = color;
    }
  }
  return best;
}

export function chooseBotColorMove(
  state: ColorCardsState,
):
  | { type: 'play'; cardId: string; chosenColor?: BaseCardColor; shouldCallLastCard: boolean }
  | { type: 'draw' } {
  const bot = state.players[state.currentTurn];
  const topCard = getTopDiscardCard(state);
  const playable = bot.hand.filter((c) => canPlayColorCard(c, topCard, state.activeColor));

  if (playable.length === 0) {
    return { type: 'draw' };
  }

  const nextIdx = nextPlayerIndex(state.currentTurn, state.direction, state.players.length, 1);
  const nextPlayerThreat = state.players[nextIdx].hand.length <= 2;

  let chosen: ColorCard;

  if (state.difficulty === 'easy') {
    const idx = (state.seed + state.turnsPlayed * 7) % playable.length;
    chosen = playable[idx];
  } else {
    const nonWilds = playable.filter((c) => c.color !== 'wild');
    const actionCards = nonWilds.filter(
      (c) => c.value === 'draw2' || c.value === 'skip' || c.value === 'reverse',
    );
    const wild4 = playable.find((c) => c.value === 'wild4');

    if (nextPlayerThreat && (state.difficulty === 'hard' || state.difficulty === 'extraHard')) {
      // Trava o próximo jogador se estiver perto de bater!
      chosen =
        actionCards.find((c) => c.value === 'draw2') ??
        actionCards[0] ??
        wild4 ??
        nonWilds[0] ??
        playable[0];
    } else if (nonWilds.length > 0) {
      // Prefere descarregar cartas da cor predominante / valores altos primeiro, guardando curingas
      const sorted = [...nonWilds].sort((a, b) => {
        const weight = (c: ColorCard) => {
          if (c.value === 'draw2') return 14;
          if (c.value === 'skip' || c.value === 'reverse') return 12;
          return Number.parseInt(c.value, 10) || 0;
        };
        return weight(b) - weight(a);
      });
      chosen = sorted[0];
    } else {
      // Só tem curingas: prefere Curinga simples antes de +4 (a menos que ameaça)
      chosen =
        nextPlayerThreat && wild4
          ? wild4
          : playable.find((c) => c.value === 'wild') ?? playable[0];
    }
  }

  const handAfterPlay = bot.hand.filter((c) => c.id !== chosen.id);
  const chosenColor =
    chosen.color === 'wild'
      ? state.difficulty === 'easy'
        ? BASE_COLORS[(state.seed + state.turnsPlayed) % BASE_COLORS.length]
        : chooseBestColorForHand(handAfterPlay)
      : undefined;

  const shouldCallLastCard =
    handAfterPlay.length === 1 &&
    (state.difficulty !== 'easy' || (state.seed + state.turnsPlayed) % 3 !== 0);

  return {
    type: 'play',
    cardId: chosen.id,
    chosenColor,
    shouldCallLastCard,
  };
}
