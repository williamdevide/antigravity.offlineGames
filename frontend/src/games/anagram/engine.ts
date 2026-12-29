import type { Difficulty } from '../../types/game';
import { createSeededRng, hashStringToSeed, normalizePtBr } from '../shared/gridEngine';
import { TERMO_DISPLAY_BY_NORM, TERMO_NORMALIZED_SET } from '../termo/wordsPtBr';

export interface AnagramChallenge {
  id: string;
  difficulty: Difficulty;
  keyword: string;
  keywordNormalized: string;
  category: string;
  clue: string;
  curatedWords: readonly string[];
  targetWords: number;
}

export interface AnagramTile {
  id: number;
  letter: string;
}

export interface AnagramState {
  challenge: AnagramChallenge;
  level: number;
  tiles: AnagramTile[];
  selectedTileIds: number[];
  foundWords: string[];
  extraWords: string[];
  hintsLeft: number;
  hintReveal: { wordNormalized: string; preview: string } | null;
  score: number;
  keywordFound: boolean;
  status: 'playing' | 'won';
}

export interface AnagramSubmitOutcome {
  state: AnagramState;
  result:
    | 'empty'
    | 'too_short'
    | 'invalid_letters'
    | 'already_found'
    | 'not_found'
    | 'curated'
    | 'keyword'
    | 'extra';
  displayWord?: string;
  points: number;
}

interface RawChallenge {
  id: string;
  difficulty: Difficulty;
  keyword: string;
  category: string;
  clue: string;
  curated: readonly string[];
  targetWords: number;
}

const RAW_ANAGRAM_CHALLENGES: readonly RawChallenge[] = [
  // Fácil — 6 desafios de 5 letras
  {
    id: 'easy-amora',
    difficulty: 'easy',
    keyword: 'AMORA',
    category: 'Fruta',
    clue: 'Fruta pequena e escura, ótima em geleias',
    curated: ['AMORA', 'AMOR', 'ROMA', 'RAMO', 'ARMA', 'AMO', 'MAR', 'ORA'],
    targetWords: 4,
  },
  {
    id: 'easy-prato',
    difficulty: 'easy',
    keyword: 'PRATO',
    category: 'Cozinha',
    clue: 'Recipiente usado para servir refeições',
    curated: ['PRATO', 'PARTO', 'PORTA', 'PATO', 'RATO', 'ROTA', 'TORA', 'ATO', 'PAR', 'POR'],
    targetWords: 4,
  },
  {
    id: 'easy-salto',
    difficulty: 'easy',
    keyword: 'SALTO',
    category: 'Movimento',
    clue: 'Pulo dado para cima ou para frente',
    curated: ['SALTO', 'ALTOS', 'ALTO', 'ATOL', 'LOTA', 'SAL', 'SOL', 'TAL', 'ATO'],
    targetWords: 4,
  },
  {
    id: 'easy-terra',
    difficulty: 'easy',
    keyword: 'TERRA',
    category: 'Espaço',
    clue: 'Nosso planeta azul no Sistema Solar',
    curated: ['TERRA', 'ARTE', 'RETA', 'ERRA', 'ERA', 'TER', 'ATÉ'],
    targetWords: 4,
  },
  {
    id: 'easy-carro',
    difficulty: 'easy',
    keyword: 'CARRO',
    category: 'Transporte',
    clue: 'Veículo de quatro rodas para ruas e estradas',
    curated: ['CARRO', 'ARCO', 'CARO', 'ROCA', 'CORA', 'COR', 'ORA', 'ARO'],
    targetWords: 4,
  },
  {
    id: 'easy-limao',
    difficulty: 'easy',
    keyword: 'LIMÃO',
    category: 'Fruta',
    clue: 'Fruta cítrica azedinha usada em sucos',
    curated: ['LIMÃO', 'LIMA', 'MAIO', 'LIMO', 'MAL', 'MIL', 'AMO', 'MIO'],
    targetWords: 4,
  },

  // Normal — 6 desafios de 6 letras
  {
    id: 'normal-canela',
    difficulty: 'normal',
    keyword: 'CANELA',
    category: 'Especiaria',
    clue: 'Tempero aromático usado em doces e cafés',
    curated: ['CANELA', 'LANCE', 'NELA', 'CENA', 'CELA', 'CANA', 'ANCA', 'ALCE', 'ALA', 'CAL', 'ELA'],
    targetWords: 5,
  },
  {
    id: 'normal-portas',
    difficulty: 'normal',
    keyword: 'PORTAS',
    category: 'Casa',
    clue: 'Plural daquilo que abrimos para entrar em um cômodo',
    curated: ['PORTAS', 'PRATOS', 'PARTOS', 'PORTA', 'PRATO', 'PARTO', 'PASTO', 'POSTA', 'ASTRO', 'SOPA', 'SAPO', 'PATO', 'RATO', 'ROTA', 'TORA'],
    targetWords: 5,
  },
  {
    id: 'normal-barcos',
    difficulty: 'normal',
    keyword: 'BARCOS',
    category: 'Náutica',
    clue: 'Embarcações que navegam em rios e mares',
    curated: ['BARCOS', 'BARCO', 'COBRA', 'SOBRA', 'ARCOS', 'ARCO', 'CARO', 'CORA', 'ROCA', 'CABO', 'BOCA', 'SACO', 'ROSA', 'BAR', 'COR'],
    targetWords: 5,
  },
  {
    id: 'normal-escola',
    difficulty: 'normal',
    keyword: 'ESCOLA',
    category: 'Educação',
    clue: 'Lugar onde estudantes aprendem e fazem amigos',
    curated: ['ESCOLA', 'COLA', 'SOLA', 'SACO', 'CASO', 'CELA', 'SECA', 'SECO', 'ALCE', 'LAÇO', 'CALO', 'SOL', 'SAL', 'CAL', 'ECO'],
    targetWords: 5,
  },
  {
    id: 'normal-cartas',
    difficulty: 'normal',
    keyword: 'CARTAS',
    category: 'Jogos',
    clue: 'Usadas no baralho ou enviadas pelos correios',
    curated: ['CARTAS', 'CARTA', 'CASTA', 'TASCA', 'ATRÁS', 'CARA', 'RATA', 'TARA', 'ARCA', 'CASA', 'SACA', 'ASA', 'ATA'],
    targetWords: 5,
  },
  {
    id: 'normal-campos',
    difficulty: 'normal',
    keyword: 'CAMPOS',
    category: 'Natureza',
    clue: 'Grandes áreas verdes abertas ou de futebol',
    curated: ['CAMPOS', 'CAMPO', 'COPAS', 'COPA', 'SOPA', 'SAPO', 'CASO', 'SACO', 'PAÇO', 'COM', 'SOM', 'AMO', 'CÃO', 'PÃO'],
    targetWords: 5,
  },

  // Difícil — 6 desafios de 6 a 7 letras
  {
    id: 'hard-castelo',
    difficulty: 'hard',
    keyword: 'CASTELO',
    category: 'História',
    clue: 'Fortaleza antiga com torres e muralhas',
    curated: ['CASTELO', 'CESTO', 'SALTO', 'TECLA', 'COSTA', 'ALCE', 'CELA', 'TELA', 'LOTA', 'SACO', 'SETA', 'ALTO', 'SOLA', 'SOL', 'CAL', 'SAL'],
    targetWords: 6,
  },
  {
    id: 'hard-estacao',
    difficulty: 'hard',
    keyword: 'ESTAÇÃO',
    category: 'Tempo',
    clue: 'Período do ano ou ponto de embarque do trem',
    curated: ['ESTAÇÃO', 'CESTA', 'COSTA', 'CASTA', 'SETA', 'SACO', 'CASO', 'SECA', 'TACA', 'AÇO', 'ATO', 'CÃO', 'TÃO', 'SÃO', 'ATA'],
    targetWords: 6,
  },
  {
    id: 'hard-caderno',
    difficulty: 'hard',
    keyword: 'CADERNO',
    category: 'Estudo',
    clue: 'Conjunto de folhas pautadas para anotações',
    curated: ['CADERNO', 'ACORDE', 'CORDA', 'CARNE', 'CREDO', 'RENDA', 'ONDA', 'RODA', 'ARCO', 'CENA', 'CERA', 'DANO', 'ARDE', 'ROCA', 'NORA'],
    targetWords: 6,
  },
  {
    id: 'hard-martelo',
    difficulty: 'hard',
    keyword: 'MARTELO',
    category: 'Ferramenta',
    clue: 'Ferramenta usada para bater pregos',
    curated: ['MARTELO', 'MORTE', 'TERMO', 'METRO', 'LETRA', 'REMO', 'MOLA', 'AMOR', 'RAMO', 'ROMA', 'ARTE', 'RETA', 'ROTA', 'RATO', 'TELA', 'META', 'ALTO', 'MARÉ'],
    targetWords: 6,
  },
  {
    id: 'hard-planeta',
    difficulty: 'hard',
    keyword: 'PLANETA',
    category: 'Espaço',
    clue: 'Corpo celeste que gira ao redor de uma estrela',
    curated: ['PLANETA', 'PLANTA', 'PALETA', 'PANELA', 'PENA', 'TELA', 'PATA', 'LATA', 'ANTA', 'ALTA', 'NATA', 'NETA', 'TAPA', 'PALA', 'ALA', 'ATA'],
    targetWords: 6,
  },
  {
    id: 'hard-garotas',
    difficulty: 'hard',
    keyword: 'GAROTAS',
    category: 'Pessoas',
    clue: 'Plural de menina ou moça jovem',
    curated: ['GAROTAS', 'GAROTA', 'GASTRO', 'GOSTAR', 'GOSTA', 'AGORA', 'RASTO', 'ROTA', 'RATO', 'GATO', 'GOTA', 'GATA', 'ROSA', 'RATA', 'TARA', 'GRÃO', 'TORA', 'RASO'],
    targetWords: 6,
  },

  // Muito Difícil — 6 desafios de 7 letras
  {
    id: 'extra-morango',
    difficulty: 'extraHard',
    keyword: 'MORANGO',
    category: 'Fruta',
    clue: 'Fruta vermelha doce cheia de sementinhas',
    curated: ['MORANGO', 'MANGO', 'MAGNO', 'NORMA', 'ÓRGÃO', 'GRÃO', 'AGRO', 'AMOR', 'RAMO', 'ROMA', 'NORA', 'GOMA', 'MANO', 'OGRO', 'GOMO', 'MORO', 'MAR', 'ORA'],
    targetWords: 6,
  },
  {
    id: 'extra-mochila',
    difficulty: 'extraHard',
    keyword: 'MOCHILA',
    category: 'Viagem',
    clue: 'Bolsa levada nas costas para escola ou trilhas',
    curated: ['MOCHILA', 'CLIMA', 'MACIO', 'MACHO', 'MOLA', 'LIMO', 'COLA', 'CALO', 'CIMA', 'ALHO', 'ILHA', 'OLHA', 'CHÃO', 'MAL', 'CAL', 'MIL', 'COM', 'AMO'],
    targetWords: 6,
  },
  {
    id: 'extra-paladar',
    difficulty: 'extraHard',
    keyword: 'PALADAR',
    category: 'Sentidos',
    clue: 'Sentido que permite perceber sabores',
    curated: ['PALADAR', 'PARADA', 'PARDA', 'PALA', 'LAPA', 'RAPA', 'ARPA', 'PARA', 'DARÁ', 'RALA', 'LADA', 'ALA', 'PAR', 'DAR', 'LAR'],
    targetWords: 6,
  },
  {
    id: 'extra-cadeira',
    difficulty: 'extraHard',
    keyword: 'CADEIRA',
    category: 'Casa',
    clue: 'Móvel com encosto feito para sentar',
    curated: ['CADEIRA', 'CRIADA', 'CADEIA', 'CAÍDA', 'AREIA', 'ÁREA', 'ACRE', 'ARCA', 'CARA', 'CERA', 'CADA', 'DICA', 'ARDE', 'RAÇA', 'DIA', 'ERA', 'DAR'],
    targetWords: 6,
  },
  {
    id: 'extra-esporte',
    difficulty: 'extraHard',
    keyword: 'ESPORTE',
    category: 'Atividade',
    clue: 'Prática física competitiva ou recreativa',
    curated: ['ESPORTE', 'PORTES', 'PORTE', 'POSTE', 'PESTO', 'RESTO', 'SORTE', 'PERTO', 'PRESO', 'PRETO', 'POTE', 'RETO', 'SETE', 'ESTE', 'PESO', 'TRÊS'],
    targetWords: 6,
  },
  {
    id: 'extra-cortina',
    difficulty: 'extraHard',
    keyword: 'CORTINA',
    category: 'Casa',
    clue: 'Tecido que cobre a janela para filtrar a luz',
    curated: ['CORTINA', 'CANTO', 'CONTA', 'TRIO', 'TIRO', 'RITO', 'ROTA', 'RATO', 'TORA', 'NOTA', 'NATO', 'NORA', 'ARCO', 'CARO', 'ROCA', 'CORA', 'TACO', 'COTA', 'CRIA', 'CITA'],
    targetWords: 6,
  },
];

export const ANAGRAM_CHALLENGES: readonly AnagramChallenge[] = RAW_ANAGRAM_CHALLENGES.map(
  (item) => {
    const keyword = item.keyword.trim().toUpperCase();
    const keywordNormalized = normalizePtBr(keyword);
    const seen = new Set<string>();
    const curatedWords: string[] = [];

    for (const raw of item.curated) {
      const display = raw.trim().toUpperCase();
      const norm = normalizePtBr(display);
      if (norm.length < 3 || seen.has(norm)) continue;
      seen.add(norm);
      curatedWords.push(display);
    }

    return {
      id: item.id,
      difficulty: item.difficulty,
      keyword,
      keywordNormalized,
      category: item.category,
      clue: item.clue,
      curatedWords,
      targetWords: Math.min(item.targetWords, curatedWords.length),
    };
  },
);

export function getChallengesByDifficulty(difficulty: Difficulty): AnagramChallenge[] {
  return ANAGRAM_CHALLENGES.filter((c) => c.difficulty === difficulty);
}

/** Verifica se `candidate` pode ser formada com o multiconjunto de letras de `base`. */
export function canFormAnagramWord(candidate: string, base: string): boolean {
  const candNorm = normalizePtBr(candidate);
  const baseNorm = normalizePtBr(base);
  if (!candNorm || candNorm.length > baseNorm.length) return false;
  if (!/^[A-Z]+$/.test(candNorm)) return false;

  const counts = new Map<string, number>();
  for (const ch of baseNorm) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (const ch of candNorm) {
    const left = counts.get(ch) ?? 0;
    if (left <= 0) return false;
    counts.set(ch, left - 1);
  }
  return true;
}

function buildShuffledTiles(wordNormalized: string, seedText: string): AnagramTile[] {
  const letters = wordNormalized.split('');
  const rng = createSeededRng(hashStringToSeed(seedText));

  for (let attempt = 0; attempt < 6; attempt += 1) {
    for (let i = letters.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = letters[i];
      letters[i] = letters[j];
      letters[j] = tmp;
    }
    if (letters.join('') !== wordNormalized) break;
  }

  // Fallback determinístico se ainda coincidir com a palavra original
  if (letters.join('') === wordNormalized && letters.length > 1) {
    letters.push(letters.shift()!);
  }

  return letters.map((letter, id) => ({ id, letter }));
}

export function createAnagramGame(
  difficulty: Difficulty,
  level: number,
  challengeIndex?: number,
): AnagramState {
  const pool = getChallengesByDifficulty(difficulty);
  const idx =
    challengeIndex !== undefined
      ? ((challengeIndex % pool.length) + pool.length) % pool.length
      : (Math.max(1, level) - 1) % pool.length;
  const challenge = pool[idx];

  const hintsLeft =
    difficulty === 'easy' ? 3 : difficulty === 'normal' ? 2 : difficulty === 'hard' ? 2 : 1;

  return {
    challenge,
    level,
    tiles: buildShuffledTiles(challenge.keywordNormalized, `anagram:${challenge.id}:${level}`),
    selectedTileIds: [],
    foundWords: [],
    extraWords: [],
    hintsLeft,
    hintReveal: null,
    score: 0,
    keywordFound: false,
    status: 'playing',
  };
}

export function getAnagramCurrentWord(state: AnagramState): string {
  const byId = new Map(state.tiles.map((t) => [t.id, t.letter]));
  return state.selectedTileIds.map((id) => byId.get(id) ?? '').join('');
}

export function selectAnagramTile(state: AnagramState, tileId: number): AnagramState {
  if (state.status !== 'playing') return state;
  if (state.selectedTileIds.includes(tileId)) return state;
  if (!state.tiles.some((t) => t.id === tileId)) return state;
  return { ...state, selectedTileIds: [...state.selectedTileIds, tileId] };
}

export function deselectAnagramTile(state: AnagramState, tileId: number): AnagramState {
  if (!state.selectedTileIds.includes(tileId)) return state;
  return {
    ...state,
    selectedTileIds: state.selectedTileIds.filter((id) => id !== tileId),
  };
}

export function selectAnagramLetter(state: AnagramState, rawLetter: string): AnagramState {
  const letter = normalizePtBr(rawLetter).slice(0, 1);
  if (!/^[A-Z]$/.test(letter) || state.status !== 'playing') return state;
  const nextTile = state.tiles.find(
    (t) => t.letter === letter && !state.selectedTileIds.includes(t.id),
  );
  if (!nextTile) return state;
  return selectAnagramTile(state, nextTile.id);
}

export function backspaceAnagram(state: AnagramState): AnagramState {
  if (state.selectedTileIds.length === 0) return state;
  return {
    ...state,
    selectedTileIds: state.selectedTileIds.slice(0, -1),
  };
}

export function clearAnagramSelection(state: AnagramState): AnagramState {
  if (state.selectedTileIds.length === 0) return state;
  return { ...state, selectedTileIds: [] };
}

export function shuffleAnagramTiles(state: AnagramState, seedSalt = Date.now()): AnagramState {
  const rng = createSeededRng(hashStringToSeed(`${state.challenge.id}:shuffle:${seedSalt}`));
  const tiles = [...state.tiles];
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = tmp;
  }
  return { ...state, tiles };
}

function getCuratedMap(challenge: AnagramChallenge): Map<string, string> {
  return new Map(challenge.curatedWords.map((w) => [normalizePtBr(w), w]));
}

export function submitAnagramWord(
  state: AnagramState,
  overrideWord?: string,
): AnagramSubmitOutcome {
  if (state.status !== 'playing') {
    return { state, result: 'empty', points: 0 };
  }

  const rawAttempt = (overrideWord ?? getAnagramCurrentWord(state)).trim();
  const norm = normalizePtBr(rawAttempt);

  if (!norm) return { state, result: 'empty', points: 0 };
  if (norm.length < 3) {
    return { state: { ...state, selectedTileIds: [] }, result: 'too_short', points: 0 };
  }
  if (!canFormAnagramWord(norm, state.challenge.keywordNormalized)) {
    return { state: { ...state, selectedTileIds: [] }, result: 'invalid_letters', points: 0 };
  }

  const alreadyFoundNorm = new Set(
    [...state.foundWords, ...state.extraWords].map((w) => normalizePtBr(w)),
  );
  if (alreadyFoundNorm.has(norm)) {
    return { state: { ...state, selectedTileIds: [] }, result: 'already_found', points: 0 };
  }

  const curatedMap = getCuratedMap(state.challenge);
  const curatedDisplay = curatedMap.get(norm);

  if (curatedDisplay) {
    const isKeyword = norm === state.challenge.keywordNormalized;
    const basePts = norm.length * 25;
    const points = isKeyword ? basePts + 150 : basePts;
    const foundWords = [...state.foundWords, curatedDisplay];
    const keywordFound = state.keywordFound || isKeyword;
    const reachedTarget = foundWords.length >= state.challenge.targetWords;
    const clearedHint =
      state.hintReveal && state.hintReveal.wordNormalized === norm ? null : state.hintReveal;

    return {
      result: isKeyword ? 'keyword' : 'curated',
      displayWord: curatedDisplay,
      points,
      state: {
        ...state,
        selectedTileIds: [],
        foundWords,
        keywordFound,
        hintReveal: clearedHint,
        score: state.score + points,
        status: reachedTarget ? 'won' : 'playing',
      },
    };
  }

  // Palavras extras válidas de 5 letras do banco oficial do Termo PT-BR
  if (norm.length === 5 && TERMO_NORMALIZED_SET.has(norm)) {
    const extraDisplay = TERMO_DISPLAY_BY_NORM.get(norm) ?? norm;
    const points = 60;
    return {
      result: 'extra',
      displayWord: extraDisplay,
      points,
      state: {
        ...state,
        selectedTileIds: [],
        extraWords: [...state.extraWords, extraDisplay],
        score: state.score + points,
      },
    };
  }

  return { state: { ...state, selectedTileIds: [] }, result: 'not_found', points: 0 };
}

export function useAnagramHint(state: AnagramState): {
  state: AnagramState;
  hint: { wordNormalized: string; preview: string } | null;
} {
  if (state.status !== 'playing' || state.hintsLeft <= 0) {
    return { state, hint: null };
  }

  const foundNorm = new Set(state.foundWords.map((w) => normalizePtBr(w)));
  const candidates = state.challenge.curatedWords
    .filter((w) => !foundNorm.has(normalizePtBr(w)))
    // Prioriza a palavra-chave se ainda não foi descoberta
    .sort((a, b) => {
      const aKey = normalizePtBr(a) === state.challenge.keywordNormalized ? -1 : 0;
      const bKey = normalizePtBr(b) === state.challenge.keywordNormalized ? -1 : 0;
      return aKey - bKey || b.length - a.length;
    });

  if (candidates.length === 0) return { state, hint: null };

  const target = candidates[0];
  const targetNorm = normalizePtBr(target);
  const revealCount = Math.min(targetNorm.length - 1, Math.max(2, Math.ceil(targetNorm.length / 2)));
  const preview = targetNorm
    .split('')
    .map((ch, idx) => (idx < revealCount ? ch : '_'))
    .join(' ');
  const hint = { wordNormalized: targetNorm, preview };

  return {
    hint,
    state: {
      ...state,
      hintsLeft: state.hintsLeft - 1,
      hintReveal: hint,
    },
  };
}

export function computeAnagramStars(state: AnagramState): number {
  if (state.status !== 'won') return 0;
  if (state.keywordFound && state.foundWords.length >= state.challenge.targetWords) return 3;
  if (state.foundWords.length >= state.challenge.targetWords) return 2;
  return 1;
}
