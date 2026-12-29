import type { Difficulty } from '../../types/game';
import { createSeededRng, hashStringToSeed, normalizePtBr } from '../shared/gridEngine';
import { WORDSEARCH_THEMES } from '../wordsearch/themesPtBr';

export const HANGMAN_MAX_MISTAKES = 6;

export interface HangmanConfig {
  wordsPerMatch: number;
  hintsPerMatch: number;
  minLength: number;
  maxLength: number;
}

export interface HangmanWordEntry {
  display: string;
  normalized: string;
  category: string;
  clue: string;
}

export type HangmanRoundStatus = 'playing' | 'won' | 'lost';
export type HangmanMatchStatus = 'playing' | 'won' | 'lost';

export interface HangmanState {
  difficulty: Difficulty;
  level: number;
  words: HangmanWordEntry[];
  roundIndex: number;
  guessedLetters: string[];
  hintedLetters: string[];
  mistakes: number;
  maxMistakes: number;
  hintsLeft: number;
  roundStatus: HangmanRoundStatus;
  matchStatus: HangmanMatchStatus;
  score: number;
  wordsSolved: number;
  totalMistakes: number;
}

export interface HangmanDisplayChar {
  display: string;
  normalized: string;
  revealed: boolean;
  hinted: boolean;
}

/**
 * Pistas curtas em PT-BR para o banco reaproveitado de `WORDSEARCH_THEMES`.
 * As chaves usam `normalizePtBr(word)` para evitar duplicatas por acento.
 */
const WORD_CLUES_PT_BR: Readonly<Record<string, string>> = {
  // Animais
  TIGRE: 'Felino listrado de grande porte',
  BALEIA: 'Maior mamífero dos oceanos',
  CORUJA: 'Ave noturna símbolo de sabedoria',
  TUCANO: 'Ave tropical de bico longo e colorido',
  GIRAFA: 'Animal terrestre de pescoço muito longo',
  JACARE: 'Réptil aquático comum nos rios brasileiros',
  MACACO: 'Primata ágil que vive em árvores',
  COELHO: 'Mamífero de orelhas longas que adora cenoura',
  RAPOSA: 'Animal silvestre famoso pela astúcia',
  GOLFINHO: 'Mamífero marinho muito inteligente e brincalhão',
  ELEFANTE: 'Maior animal terrestre com tromba',
  ARARA: 'Ave brasileira colorida de cauda longa',
  PANDA: 'Urso preto e branco que come bambu',
  ZEBRA: 'Equino africano de listras pretas e brancas',
  LOBO: 'Canídeo selvagem que uiva em matilha',
  AGUIA: 'Ave de rapina com visão aguçada',
  // Países
  BRASIL: 'Maior país da América do Sul',
  JAPAO: 'País asiático conhecido como Terra do Sol Nascente',
  ITALIA: 'País europeu famoso pela pizza e pelo formato de bota',
  FRANCA: 'País onde fica a Torre Eiffel',
  MEXICO: 'País norte-americano famoso pelos tacos',
  CANADA: 'País de clima frio com folha de bordo na bandeira',
  CHILE: 'País estreito e longo junto à Cordilheira dos Andes',
  EGITO: 'País africano conhecido pelas pirâmides',
  INDIA: 'País asiático famoso pelo Taj Mahal',
  ESPANHA: 'País europeu vizinho de Portugal',
  PORTUGAL: 'País europeu onde se fala português',
  ALEMANHA: 'País europeu famoso pela engenharia e Oktoberfest',
  GRECIA: 'Berço dos Jogos Olímpicos antigos',
  SUICA: 'País alpino famoso por relógios e chocolate',
  PERU: 'País sul-americano onde fica Machu Picchu',
  CHINA: 'País asiático conhecido pela Grande Muralha',
  // Comidas
  PIZZA: 'Massa redonda assada com molho e queijo',
  ARROZ: 'Grão branco muito comum no almoço brasileiro',
  FEIJAO: 'Grão que forma dupla clássica com o arroz',
  QUEIJO: 'Derivado do leite usado em pães e massas',
  PUDIM: 'Sobremesa cremosa com calda de caramelo',
  BOLO: 'Doce assado indispensável em aniversários',
  TORTA: 'Prato assado doce ou salgado com recheio',
  PASTEL: 'Massa crocante frita muito vendida em feiras',
  COXINHA: 'Salgado brasileiro em formato de gota',
  LASANHA: 'Massa em camadas intercaladas com molho e queijo',
  PIPOCA: 'Milho estourado perfeito para ver filmes',
  SALADA: 'Mistura refrescante de folhas e legumes',
  SUSHI: 'Prato japonês de arroz temperado e peixe',
  SORVETE: 'Sobremesa gelada muito pedida no calor',
  BATATA: 'Tubérculo muito usado para fazer purê ou fritas',
  SOPA: 'Refeição líquida e quentinha feita no caldo',
  // Esportes
  FUTEBOL: 'Esporte coletivo jogado com os pés em um campo',
  VOLEI: 'Esporte em que se passa a bola sobre uma rede',
  TENIS: 'Esporte disputado com raquetes em quadra',
  NATACAO: 'Esporte praticado dentro da piscina',
  JUDO: 'Arte marcial japonesa com quimono e quedas',
  BOXE: 'Esporte de luta usando luvas no ringue',
  GOLFE: 'Esporte em que se acerta uma bolinha no buraco',
  SURFE: 'Esporte de deslizar sobre as ondas do mar',
  BASQUETE: 'Esporte em que se arremessa a bola na cesta',
  CORRIDA: 'Prova de velocidade ou resistência a pé',
  CICLISMO: 'Esporte praticado sobre bicicletas',
  XADREZ: 'Jogo de estratégia com rei, rainha e torres',
  ESGRIMA: 'Esporte olímpico de duelos com espada',
  REMO: 'Esporte aquático em que se conduz um barco com pás',
  SKATE: 'Prancha com quatro rodinhas para manobras',
  KARATE: 'Arte marcial de golpes precisos sem armas',
  // Tecnologia
  TECLADO: 'Periférico cheio de teclas para digitar',
  MOUSE: 'Apontador usado para mover o cursor na tela',
  TELA: 'Superfície onde imagens e textos são exibidos',
  CODIGO: 'Instruções escritas para criar um programa',
  NUVEM: 'Local virtual onde arquivos ficam guardados',
  ROBO: 'Máquina programável capaz de executar tarefas',
  REDE: 'Conjunto de computadores conectados entre si',
  SENSOR: 'Componente que detecta luz, som ou movimento',
  PIXEL: 'Menor pontinho colorido de uma imagem digital',
  MODEM: 'Aparelho que distribui o sinal de internet',
  DRONE: 'Aeronave pequena controlada a distância',
  CELULAR: 'Telefone portátil que cabe no bolso',
  DADOS: 'Informações processadas por computadores',
  SISTEMA: 'Conjunto organizado de programas ou partes',
  CABO: 'Fio protegido que conduz energia ou sinal',
  CHIP: 'Pequeno circuito integrado dentro dos aparelhos',
  // Espaço
  PLANETA: 'Corpo celeste que orbita uma estrela',
  ESTRELA: 'Astro que brilha com luz própria no céu',
  COMETA: 'Corpo gelado espacial que forma uma cauda luminosa',
  GALAXIA: 'Enorme conjunto de bilhões de estrelas',
  FOGUETE: 'Veículo que leva astronautas ao espaço',
  ORBITA: 'Trajetória curva ao redor de um astro',
  SATURNO: 'Planeta famoso por seus grandes anéis',
  MARTE: 'Conhecido como o Planeta Vermelho',
  VENUS: 'Planeta mais quente do Sistema Solar',
  JUPITER: 'Maior planeta do Sistema Solar',
  METEORO: 'Risco brilhante conhecido como estrela cadente',
  NEBULOSA: 'Nuvem gigante de gás e poeira no espaço',
  ECLIPSE: 'Fenômeno em que um astro encobre outro',
  LUA: 'Satélite natural que gira ao redor da Terra',
  SOL: 'Estrela central do nosso Sistema Solar',
  COSMOS: 'Sinônimo de todo o universo organizado',
  // Natureza
  FLORESTA: 'Área extensa coberta por muitas árvores',
  MONTANHA: 'Elevação natural muito alta do terreno',
  RIO: 'Curso natural de água doce em movimento',
  PRAIA: 'Faixa de areia junto ao mar',
  OCEANO: 'Grande extensão de água salgada da Terra',
  CHUVA: 'Água que cai das nuvens em gotas',
  VENTO: 'Movimento natural do ar na atmosfera',
  ARVORE: 'Planta grande com tronco, galhos e folhas',
  FOLHA: 'Parte verde das plantas que faz fotossíntese',
  CASCATA: 'Queda d água em um rio ou rocha',
  VULCAO: 'Montanha que pode expelir lava e fumaça',
  DESERTO: 'Região muito seca com pouca chuva',
  LAGOA: 'Porção natural de água cercada por terra',
  PEDRA: 'Fragmento duro e natural de rocha',
  ILHA: 'Porção de terra cercada de água por todos os lados',
  // Profissões
  MEDICO: 'Profissional que cuida da saúde das pessoas',
  PILOTO: 'Quem conduz aviões ou carros de corrida',
  CHEF: 'Profissional que comanda a cozinha',
  ARTISTA: 'Pessoa que cria obras de arte ou música',
  PINTOR: 'Quem aplica tintas em telas ou paredes',
  MUSICO: 'Profissional que toca instrumentos ou canta',
  PADEIRO: 'Profissional que prepara pães frescos',
  DENTISTA: 'Especialista que cuida dos dentes',
  BOMBEIRO: 'Profissional que apaga incêndios e faz resgates',
  ATOR: 'Profissional que interpreta papéis no palco ou tela',
  JUIZ: 'Autoridade que aplica as leis ou regras de um jogo',
  GARCOM: 'Quem atende mesas em restaurantes',
  MAESTRO: 'Pessoa que rege uma orquestra',
  PEDREIRO: 'Profissional que constrói muros e casas',
  BIOLOGO: 'Cientista que estuda os seres vivos',
  ESCRITOR: 'Profissional que cria livros e histórias',
  // Música
  VIOLAO: 'Instrumento de seis cordas muito usado no Brasil',
  PIANO: 'Instrumento clássico de teclas brancas e pretas',
  BATERIA: 'Conjunto de tambores e pratos que marca o ritmo',
  FLAUTA: 'Instrumento de sopro fino e melodioso',
  HARPA: 'Instrumento grande de muitas cordas dedilhadas',
  TAMBOR: 'Instrumento de percussão tocado com as mãos ou baquetas',
  SAMBA: 'Ritmo musical brasileiro símbolo do carnaval',
  FORRO: 'Estilo musical animado típico do Nordeste',
  RITMO: 'Cadência que organiza o tempo na música',
  MELODIA: 'Sequência de notas que se pode cantarolar',
  ACORDE: 'Conjunto de notas tocadas ao mesmo tempo',
  CORAL: 'Grupo de pessoas que cantam juntas em harmonia',
  CANTO: 'Arte de produzir música com a própria voz',
  TECLA: 'Peça pressionada no piano ou no computador',
  VIOLINO: 'Instrumento de cordas tocado com um arco',
  BAIXO: 'Instrumento de cordas responsável pelos sons graves',
  // Corpo Humano
  CABECA: 'Parte superior do corpo onde ficam os olhos e a mente',
  OLHO: 'Órgão responsável pela visão',
  NARIZ: 'Órgão do olfato por onde respiramos',
  BOCA: 'Abertura usada para falar e saborear alimentos',
  ORELHA: 'Parte externa responsável por captar os sons',
  OMBRO: 'Articulação que liga o braço ao tronco',
  BRACO: 'Membro superior entre o ombro e a mão',
  MAO: 'Parte do corpo com cinco dedos usada para segurar',
  DEDO: 'Extremidade móvel da mão ou do pé',
  PERNA: 'Membro inferior usado para caminhar e correr',
  JOELHO: 'Articulação que dobra no meio da perna',
  CORACAO: 'Órgão que bombeia o sangue pelo corpo',
  PULMAO: 'Órgão essencial para a respiração',
  CEREBRO: 'Centro de comando do pensamento e memória',
  DENTE: 'Estrutura branca usada para mastigar',
  PELE: 'Maior órgão do corpo, que reveste e protege',
  // Transportes
  CARRO: 'Veículo de quatro rodas para estradas e ruas',
  AVIAO: 'Meio de transporte aéreo com asas e turbinas',
  NAVIO: 'Grande embarcação que cruza oceanos',
  TREM: 'Veículo longo que anda sobre trilhos',
  METRO: 'Trem urbano que costuma circular sob a terra',
  ONIBUS: 'Veículo grande que transporta muitos passageiros',
  MOTO: 'Veículo ágil de duas rodas com motor',
  BARCO: 'Embarcação usada em rios, lagos ou mar',
  BALAO: 'Aeronave leve que flutua com ar quente',
  BONDE: 'Veículo histórico sobre trilhos urbanos',
  CANOA: 'Embarcação estreita movida a remo',
  LANCHA: 'Embarcação rápida com motor',
  CAMINHAO: 'Veículo grande feito para transportar cargas',
  TAXI: 'Carro de transporte individual sob chamada',
  IATE: 'Embarcação elegante usada para lazer',
  JATO: 'Avião muito veloz com propulsão a reação',
  // Casa
  SOFA: 'Móvel acolchoado onde nos sentamos na sala',
  MESA: 'Móvel de tampo plano usado para refeições ou estudo',
  CAMA: 'Móvel onde dormimos à noite',
  PORTA: 'Abertura com dobradiças que dá acesso ao cômodo',
  JANELA: 'Abertura na parede que deixa entrar luz e ar',
  FOGAO: 'Eletrodoméstico usado para cozinhar alimentos',
  CADEIRA: 'Assento individual com encosto',
  ESPELHO: 'Superfície de vidro que reflete a imagem',
  TAPETE: 'Peça de tecido colocada no chão para decorar',
  CORTINA: 'Tecido pendurado na janela para controlar a luz',
  QUADRO: 'Moldura com pintura ou foto para a parede',
  LAMPADA: 'Objeto que ilumina os ambientes à noite',
  ARMARIO: 'Móvel fechado usado para guardar roupas ou louças',
  ESTANTE: 'Móvel com prateleiras para livros e objetos',
  VARANDA: 'Área aberta e coberta ligada à casa',
  QUINTAL: 'Área externa atrás ou em volta da casa',
};

export function getHangmanConfig(difficulty: Difficulty): HangmanConfig {
  switch (difficulty) {
    case 'easy':
      return { wordsPerMatch: 3, hintsPerMatch: 3, minLength: 4, maxLength: 6 };
    case 'normal':
      return { wordsPerMatch: 4, hintsPerMatch: 2, minLength: 5, maxLength: 7 };
    case 'hard':
      return { wordsPerMatch: 5, hintsPerMatch: 2, minLength: 6, maxLength: 8 };
    case 'extraHard':
      return { wordsPerMatch: 5, hintsPerMatch: 1, minLength: 6, maxLength: 9 };
  }
}

/** Constrói o banco completo sem emojis e sem palavras duplicadas (por forma normalizada). */
export function getAllHangmanWords(): HangmanWordEntry[] {
  const seen = new Set<string>();
  const out: HangmanWordEntry[] = [];

  for (const theme of WORDSEARCH_THEMES) {
    for (const rawWord of theme.words) {
      const display = rawWord.trim().toUpperCase();
      const normalized = normalizePtBr(display);
      if (normalized.length < 3 || normalized.length > 10 || !/^[A-Z]+$/.test(normalized)) {
        continue;
      }
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      out.push({
        display,
        normalized,
        category: theme.name,
        clue: WORD_CLUES_PT_BR[normalized] ?? `Termo relacionado a ${theme.name.toLowerCase()}`,
      });
    }
  }
  return out;
}

export function buildHangmanPool(difficulty: Difficulty): HangmanWordEntry[] {
  const cfg = getHangmanConfig(difficulty);
  const all = getAllHangmanWords();
  const filtered = all.filter(
    (w) => w.normalized.length >= cfg.minLength && w.normalized.length <= cfg.maxLength,
  );
  // Garante pool amplo mesmo se o filtro ficar estreito
  return filtered.length >= cfg.wordsPerMatch ? filtered : all;
}

export function getCurrentHangmanWord(state: HangmanState): HangmanWordEntry {
  return state.words[Math.min(state.roundIndex, state.words.length - 1)];
}

export function createHangmanMatch(
  difficulty: Difficulty,
  level: number,
  seedSalt = 0,
): HangmanState {
  const cfg = getHangmanConfig(difficulty);
  const pool = [...buildHangmanPool(difficulty)];
  const rng = createSeededRng(
    hashStringToSeed(`hangman:${difficulty}:${level}:${seedSalt}`),
  );

  // Embaralha determinístico (Fisher-Yates)
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  // Prefere variedade de categorias na série
  const chosen: HangmanWordEntry[] = [];
  const usedCategories = new Set<string>();
  for (const entry of pool) {
    if (chosen.length >= cfg.wordsPerMatch) break;
    if (!usedCategories.has(entry.category)) {
      chosen.push(entry);
      usedCategories.add(entry.category);
    }
  }
  for (const entry of pool) {
    if (chosen.length >= cfg.wordsPerMatch) break;
    if (!chosen.some((c) => c.normalized === entry.normalized)) {
      chosen.push(entry);
    }
  }

  return {
    difficulty,
    level,
    words: chosen,
    roundIndex: 0,
    guessedLetters: [],
    hintedLetters: [],
    mistakes: 0,
    maxMistakes: HANGMAN_MAX_MISTAKES,
    hintsLeft: cfg.hintsPerMatch,
    roundStatus: 'playing',
    matchStatus: 'playing',
    score: 0,
    wordsSolved: 0,
    totalMistakes: 0,
  };
}

export function getHangmanDisplayChars(
  word: HangmanWordEntry,
  guessedLetters: readonly string[],
  hintedLetters: readonly string[] = [],
  revealAll = false,
): HangmanDisplayChar[] {
  const guessed = new Set(guessedLetters.map((l) => normalizePtBr(l)));
  const hinted = new Set(hintedLetters.map((l) => normalizePtBr(l)));

  const displayChars = Array.from(word.display);
  const normalizedChars = Array.from(word.normalized);

  return displayChars.map((ch, idx) => {
    const norm = normalizedChars[idx] ?? normalizePtBr(ch);
    return {
      display: ch,
      normalized: norm,
      revealed: revealAll || guessed.has(norm),
      hinted: hinted.has(norm),
    };
  });
}

function isWordCompletelyRevealed(
  word: HangmanWordEntry,
  guessedLetters: readonly string[],
): boolean {
  const guessed = new Set(guessedLetters);
  for (const ch of word.normalized) {
    if (!guessed.has(ch)) return false;
  }
  return true;
}

export interface HangmanGuessResult {
  state: HangmanState;
  hit: boolean;
  ignored: boolean;
  letter: string;
}

export function guessHangmanLetter(
  state: HangmanState,
  rawLetter: string,
): HangmanGuessResult {
  const letter = normalizePtBr(rawLetter).slice(0, 1);
  if (
    state.matchStatus !== 'playing' ||
    state.roundStatus !== 'playing' ||
    !/^[A-Z]$/.test(letter) ||
    state.guessedLetters.includes(letter)
  ) {
    return { state, hit: false, ignored: true, letter };
  }

  const word = getCurrentHangmanWord(state);
  const guessedLetters = [...state.guessedLetters, letter];
  const hit = word.normalized.includes(letter);

  if (hit) {
    const solved = isWordCompletelyRevealed(word, guessedLetters);
    const matchesCount = [...word.normalized].filter((c) => c === letter).length;
    const bonusPoints = solved
      ? 120 + (state.maxMistakes - state.mistakes) * 20
      : matchesCount * 15;
    const wordsSolved = solved ? state.wordsSolved + 1 : state.wordsSolved;
    const isFinalRound = state.roundIndex >= state.words.length - 1;

    return {
      hit: true,
      ignored: false,
      letter,
      state: {
        ...state,
        guessedLetters,
        score: state.score + bonusPoints,
        wordsSolved,
        roundStatus: solved ? 'won' : 'playing',
        matchStatus: solved && isFinalRound ? 'won' : 'playing',
      },
    };
  }

  const mistakes = state.mistakes + 1;
  const lost = mistakes >= state.maxMistakes;
  return {
    hit: false,
    ignored: false,
    letter,
    state: {
      ...state,
      guessedLetters,
      mistakes,
      totalMistakes: state.totalMistakes + 1,
      roundStatus: lost ? 'lost' : 'playing',
      matchStatus: lost ? 'lost' : 'playing',
    },
  };
}

export function useHangmanHint(state: HangmanState): {
  state: HangmanState;
  revealedLetter: string | null;
} {
  if (
    state.matchStatus !== 'playing' ||
    state.roundStatus !== 'playing' ||
    state.hintsLeft <= 0
  ) {
    return { state, revealedLetter: null };
  }

  const word = getCurrentHangmanWord(state);
  const unrevealed = Array.from(new Set(word.normalized.split(''))).filter(
    (ch) => !state.guessedLetters.includes(ch),
  );
  if (unrevealed.length === 0) {
    return { state, revealedLetter: null };
  }

  const revealedLetter = unrevealed[0];
  const guessedLetters = [...state.guessedLetters, revealedLetter];
  const hintedLetters = [...state.hintedLetters, revealedLetter];
  const solved = isWordCompletelyRevealed(word, guessedLetters);
  const isFinalRound = state.roundIndex >= state.words.length - 1;

  return {
    revealedLetter,
    state: {
      ...state,
      guessedLetters,
      hintedLetters,
      hintsLeft: state.hintsLeft - 1,
      wordsSolved: solved ? state.wordsSolved + 1 : state.wordsSolved,
      score: Math.max(0, state.score - 20) + (solved ? 80 : 0),
      roundStatus: solved ? 'won' : 'playing',
      matchStatus: solved && isFinalRound ? 'won' : 'playing',
    },
  };
}

export function advanceHangmanRound(state: HangmanState): HangmanState {
  if (state.roundStatus !== 'won') return state;
  if (state.roundIndex >= state.words.length - 1) {
    return { ...state, matchStatus: 'won' };
  }
  return {
    ...state,
    roundIndex: state.roundIndex + 1,
    guessedLetters: [],
    hintedLetters: [],
    mistakes: 0,
    roundStatus: 'playing',
  };
}

export function computeHangmanStars(state: HangmanState): number {
  if (state.matchStatus !== 'won') return 0;
  const maxTotal = state.words.length * state.maxMistakes;
  const ratio = state.totalMistakes / Math.max(1, maxTotal);
  if (ratio <= 0.15) return 3;
  if (ratio <= 0.35) return 2;
  return 1;
}
