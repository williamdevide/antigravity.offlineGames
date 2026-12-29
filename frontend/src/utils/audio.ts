import type { GameId } from '../types/game';

/**
 * Sintetizador procedural retrô via Web Audio API.
 * Gera trilhas chiptune 8-bit/16-bit exclusivas (Hub/Casa e todos os jogos),
 * além de todos os efeitos sonoros (SFX), totalmente offline.
 */

export type BaseMusicTrackId =
  | 'hub'
  | 'house'
  | 'arrows'
  | 'battleship'
  | 'spider'
  | 'soccer'
  | 'chess'
  | 'checkers'
  | 'sudoku'
  | 'colorsort'
  | 'ludo'
  | 'backgammon'
  | 'cards'
  | 'words'
  | 'arcade'
  | 'logic'
  | 'tabletop'
  | 'reflex'
  | 'zen';

export type MusicTrackId =
  | GameId
  | 'hub'
  | 'house'
  | 'cards'
  | 'words'
  | 'arcade'
  | 'logic'
  | 'tabletop'
  | 'reflex'
  | 'zen';

interface ChiptuneTrack {
  stepMs: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  lead: readonly (number | null)[];
  bass: readonly (number | null)[];
  accentEvery?: number;
}

// Conversão de nota MIDI para frequência em Hz (ex.: 60 = C4)
const m = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const R = null;

// Notas MIDI de referência para composições limpas e harmônicas
const C3 = m(48),
  D3 = m(50),
  E3 = m(52),
  F3 = m(53),
  Fs3 = m(54),
  G3 = m(55),
  A3 = m(57),
  Bb3 = m(58),
  B3 = m(59);
const C4 = m(60),
  D4 = m(62),
  E4 = m(64),
  F4 = m(65),
  G4 = m(67),
  A4 = m(69),
  Bb4 = m(70),
  B4 = m(71);
const C5 = m(72),
  D5 = m(74),
  Eb5 = m(75),
  E5 = m(76),
  F5 = m(77),
  Fs5 = m(78),
  G5 = m(79),
  A5 = m(81),
  C6 = m(84);

const TRACKS: Record<BaseMusicTrackId, ChiptuneTrack> = {
  // Tema alegre estilo Fliperama / SNES (C maior clássico chiclete)
  hub: {
    stepMs: 145,
    leadWave: 'square',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      E5, R, G5, C6, R, G5, E5, R,
      D5, R, F5, A5, G5, F5, E5, R,
      C5, E5, G5, E5, A5, R, G5, R,
      F5, E5, D5, E5, D5, R, G4, R,
      E5, R, G5, C6, R, G5, A5, R,
      G5, F5, E5, D5, C5, R, E5, R,
      F5, A5, G5, E5, D5, F5, E5, D5,
      C5, R, G5, R, C5, R, R, R,
    ],
    bass: [
      C3, R, G3, R, C3, R, G3, R,
      F3, R, C3, R, G3, R, G3, R,
      A3, R, E3, R, F3, R, C3, R,
      D3, R, G3, R, G3, R, G3, R,
      C3, R, G3, R, C3, R, E3, R,
      F3, R, D3, R, G3, R, E3, R,
      F3, R, C3, R, G3, R, G3, R,
      C3, R, G3, R, C3, R, R, R,
    ],
  },

  // Minha Casa: variação aconchegante em triangle suave
  house: {
    stepMs: 165,
    leadWave: 'triangle',
    bassWave: 'sine',
    lead: [
      G4, C5, E5, G5, E5, R, C5, R,
      A4, C5, F5, E5, D5, R, G4, R,
      E4, G4, C5, E5, G5, R, E5, R,
      D5, F5, E5, D5, C5, R, R, R,
    ],
    bass: [
      C3, R, G3, R, E3, R, G3, R,
      F3, R, C3, R, G3, R, D3, R,
      A3, R, E3, R, C3, R, G3, R,
      F3, R, G3, R, C3, R, G3, R,
    ],
  },

  // Setas: groove puzzle saltitante (estilo Tetris / Dr. Mario)
  arrows: {
    stepMs: 135,
    leadWave: 'square',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      A4, R, E5, C5, D5, R, B4, C5,
      A4, E4, A4, C5, E5, R, D5, C5,
      B4, R, C5, D5, E5, R, C5, R,
      A4, R, A4, R, G4, R, E4, R,
      D5, R, F5, A5, R, G5, F5, E5,
      C5, R, E5, G5, R, F5, E5, D5,
      B4, C5, D5, E5, C5, R, A4, R,
      A4, R, E5, R, A4, R, R, R,
    ],
    bass: [
      A3, R, E3, R, G3, R, D3, R,
      A3, R, E3, R, C3, R, G3, R,
      E3, R, G3, R, C3, R, E3, R,
      A3, R, E3, R, G3, R, E3, R,
      D3, R, A3, R, F3, R, C3, R,
      C3, R, G3, R, G3, R, D3, R,
      E3, R, G3, R, A3, R, E3, R,
      A3, R, E3, R, A3, R, R, R,
    ],
  },

  // Batalha Naval: marcha heroica 8-bit em mar aberto (D menor épico)
  battleship: {
    stepMs: 150,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    accentEvery: 4,
    lead: [
      D4, R, D4, F4, A4, R, G4, F4,
      E4, R, C4, E4, G4, R, R, R,
      D4, F4, A4, R, C5, Bb4, A4, G4,
      A4, R, E4, R, A4, R, R, R,
      Bb4, R, Bb4, A4, G4, F4, E4, D4,
      C4, E4, G4, Bb4, A4, R, G4, R,
      F4, G4, A4, D5, A4, R, E4, R,
      D4, R, A4, R, D4, R, R, R,
    ],
    bass: [
      D3, D3, A3, R, D3, D3, A3, R,
      C3, C3, G3, R, C3, C3, G3, R,
      Bb3, Bb3, F3, R, G3, R, A3, R,
      D3, R, A3, R, A3, R, R, R,
      G3, G3, D3, R, Bb3, R, G3, R,
      C3, C3, G3, R, A3, R, E3, R,
      D3, R, F3, R, A3, R, A3, R,
      D3, R, A3, R, D3, R, R, R,
    ],
  },

  // Paciência Spider: Ragtime retrô animado
  spider: {
    stepMs: 140,
    leadWave: 'triangle',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      C5, Eb5, E5, G5, E5, G5, E5, C5,
      D5, Fs5, G5, R, G4, R, R, R,
      A4, C5, Eb5, E5, G5, E5, D5, C5,
      D5, R, G5, R, D5, R, R, R,
      E5, G5, A5, G5, E5, C5, D5, E5,
      F5, A5, G5, F5, E5, R, C5, R,
      D5, E5, F5, Fs5, G5, E5, D5, B4,
      C5, R, G5, R, C5, R, R, R,
    ],
    bass: [
      C3, R, G3, R, C3, R, G3, R,
      G3, R, D3, R, G3, R, D3, R,
      F3, R, Fs3, R, C3, R, G3, R,
      G3, R, D3, R, G3, R, B3, R,
      C3, R, G3, R, C3, R, Bb3, R,
      A3, R, F3, R, G3, R, C3, R,
      F3, R, G3, R, G3, R, G3, R,
      C3, R, G3, R, C3, R, R, R,
    ],
  },

  // Futebol de Botão: hino arcade de estádio 16-bit energético
  soccer: {
    stepMs: 125,
    leadWave: 'square',
    bassWave: 'sawtooth',
    accentEvery: 2,
    lead: [
      G4, C5, E5, G5, R, E5, G5, A5,
      G5, R, E5, C5, D5, R, R, R,
      G4, B4, D5, F5, R, D5, F5, G5,
      E5, R, D5, C5, G4, R, R, R,
      C5, E5, G5, C6, R, A5, G5, F5,
      E5, G5, C5, E5, D5, R, R, R,
      F5, A5, G5, E5, D5, F5, E5, D5,
      C5, G5, C5, R, C5, R, R, R,
    ],
    bass: [
      C3, C3, G3, R, C3, C3, G3, R,
      C3, R, E3, R, G3, G3, D3, R,
      G3, G3, D3, R, G3, G3, B3, R,
      C3, R, G3, R, C3, R, G3, R,
      A3, A3, E3, R, F3, F3, C3, R,
      C3, C3, G3, R, G3, R, D3, R,
      F3, R, G3, R, G3, R, G3, R,
      C3, G3, C3, R, C3, R, R, R,
    ],
  },

  // Xadrez: tema neoclássico solene 8-bit em Lá menor
  chess: {
    stepMs: 175,
    leadWave: 'triangle',
    bassWave: 'sine',
    lead: [
      A4, C5, E5, A5, R, G5, E5, C5,
      D5, F5, A5, G5, E5, R, R, R,
      B4, D5, F5, E5, C5, A4, B4, D5,
      E5, C5, B4, A4, A4, R, R, R,
    ],
    bass: [
      A3, R, E3, R, A3, R, E3, R,
      D3, R, A3, R, E3, R, B3, R,
      G3, R, D3, R, A3, R, F3, R,
      E3, R, E3, R, A3, R, R, R,
    ],
  },

  // Damas: ritmo cadenciado de salão em Sol maior
  checkers: {
    stepMs: 155,
    leadWave: 'triangle',
    bassWave: 'triangle',
    accentEvery: 4,
    lead: [
      G4, B4, D5, G5, R, E5, D5, B4,
      C5, E5, G5, E5, D5, R, R, R,
      A4, C5, E5, G5, F5, D5, B4, G4,
      A4, B4, C5, D5, G4, R, R, R,
    ],
    bass: [
      G3, R, D3, R, G3, R, D3, R,
      C3, R, G3, R, G3, R, D3, R,
      A3, R, E3, R, D3, R, G3, R,
      D3, R, D3, R, G3, R, R, R,
    ],
  },

  // Sudoku: minimalista contemplativo em Fá maior
  sudoku: {
    stepMs: 190,
    leadWave: 'sine',
    bassWave: 'triangle',
    lead: [
      F4, A4, C5, E5, C5, R, A4, R,
      G4, Bb4, D5, F5, D5, R, Bb4, R,
      A4, C5, F5, E5, D5, C5, Bb4, A4,
      G4, A4, C5, G4, F4, R, R, R,
    ],
    bass: [
      F3, R, C3, R, F3, R, C3, R,
      Bb3, R, F3, R, G3, R, D3, R,
      F3, R, A3, R, Bb3, R, C3, R,
      C3, R, G3, R, F3, R, R, R,
    ],
  },

  // Ordene as Cores: gotas cristalinas saltitantes em Dó maior
  colorsort: {
    stepMs: 145,
    leadWave: 'sine',
    bassWave: 'triangle',
    accentEvery: 4,
    lead: [
      C5, E5, G5, C6, G5, E5, C5, R,
      D5, F5, A5, G5, F5, D5, R, R,
      E5, G5, C6, A5, G5, E5, D5, C5,
      G4, B4, D5, F5, E5, R, C5, R,
    ],
    bass: [
      C3, R, G3, R, C3, R, G3, R,
      D3, R, A3, R, G3, R, D3, R,
      C3, R, E3, R, F3, R, C3, R,
      G3, R, D3, R, C3, R, R, R,
    ],
  },

  // Ludo: fanfarra festiva de tabuleiro em Sib maior / Sol
  ludo: {
    stepMs: 135,
    leadWave: 'square',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      G4, G4, B4, D5, R, G5, D5, B4,
      C5, C5, E5, G5, R, E5, C5, R,
      A4, C5, D5, F5, E5, D5, C5, B4,
      A4, D5, G5, R, G4, R, R, R,
    ],
    bass: [
      G3, R, D3, R, G3, R, D3, R,
      C3, R, G3, R, C3, R, G3, R,
      D3, R, A3, R, D3, R, G3, R,
      D3, R, G3, R, G3, R, R, R,
    ],
  },

  // Gamão: cadência mediterrânea quente em Ré menor harmônico
  backgammon: {
    stepMs: 160,
    leadWave: 'triangle',
    bassWave: 'sine',
    accentEvery: 4,
    lead: [
      D4, F4, A4, D5, C5, Bb4, A4, R,
      G4, Bb4, D5, C5, Bb4, A4, G4, R,
      F4, A4, D5, F5, E5, D5, C5, Bb4,
      A4, G4, F4, E4, D4, R, R, R,
    ],
    bass: [
      D3, R, A3, R, D3, R, A3, R,
      G3, R, D3, R, G3, R, A3, R,
      F3, R, C3, R, Bb3, R, A3, R,
      A3, R, E3, R, D3, R, R, R,
    ],
  },

  // Cartas: swing alegre de salão para Klondike, FreeCell, Pirâmide, Truco e Cores & Números
  cards: {
    stepMs: 145,
    leadWave: 'triangle',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      E5, R, G5, A5, G5, E5, C5, R,
      D5, R, F5, G5, F5, D5, B4, R,
      C5, E5, G5, C6, A5, G5, E5, D5,
      C5, R, G4, R, C5, R, R, R,
    ],
    bass: [
      C3, R, G3, R, E3, R, G3, R,
      G3, R, D3, R, F3, R, D3, R,
      A3, R, E3, R, F3, R, G3, R,
      C3, R, G3, R, C3, R, R, R,
    ],
  },

  // Palavras: melodia acolhedora e inspiradora para Termo e Caça-Palavras
  words: {
    stepMs: 170,
    leadWave: 'sine',
    bassWave: 'triangle',
    lead: [
      G4, B4, D5, G5, E5, R, D5, R,
      C5, E5, G5, F5, E5, D5, C5, R,
      A4, C5, E5, G5, F5, E5, D5, B4,
      C5, D5, E5, D5, G4, R, R, R,
    ],
    bass: [
      G3, R, D3, R, E3, R, B3, R,
      C3, R, G3, R, C3, R, G3, R,
      A3, R, E3, R, D3, R, G3, R,
      C3, R, D3, R, G3, R, R, R,
    ],
  },

  // Arcade: groove vibrante 16-bit para 2048 e Block Blast
  arcade: {
    stepMs: 130,
    leadWave: 'square',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      C5, E5, G5, C6, R, G5, E5, G5,
      A5, R, G5, F5, E5, D5, C5, R,
      F5, A5, C6, A5, G5, E5, C5, E5,
      D5, F5, G5, B4, C5, R, R, R,
    ],
    bass: [
      C3, C3, G3, R, C3, R, E3, R,
      F3, F3, C3, R, G3, R, D3, R,
      F3, R, C3, R, C3, R, E3, R,
      G3, R, D3, R, C3, R, R, R,
    ],
  },

  // Lógica: timbres cristalinos e cadenciados para Campo Minado, Nonogram e Flow
  logic: {
    stepMs: 155,
    leadWave: 'triangle',
    bassWave: 'sine',
    accentEvery: 4,
    lead: [
      A4, E5, D5, C5, E5, R, G5, E5,
      F5, E5, D5, C5, B4, R, E4, R,
      C5, G5, F5, E5, D5, F5, E5, D5,
      C5, B4, A4, E5, A4, R, R, R,
    ],
    bass: [
      A3, R, E3, R, G3, R, D3, R,
      F3, R, C3, R, E3, R, B3, R,
      C3, R, G3, R, D3, R, A3, R,
      E3, R, G3, R, A3, R, R, R,
    ],
  },

  // Tabuleiros: melodia aconchegante e tática para os clássicos de mesa
  tabletop: {
    stepMs: 160,
    leadWave: 'triangle',
    bassWave: 'sine',
    accentEvery: 4,
    lead: [
      C5, R, E5, D5, C5, G4, A4, R,
      F4, A4, C5, E5, D5, R, B4, R,
      E5, D5, C5, A4, G4, C5, D5, E5,
      F5, E5, D5, B4, C5, R, R, R,
    ],
    bass: [
      C3, R, G3, R, E3, R, G3, R,
      F3, R, C3, R, G3, R, D3, R,
      A3, R, E3, R, C3, R, G3, R,
      F3, R, G3, R, C3, R, R, R,
    ],
  },

  // Reflexo: groove arcade enérgico 16-bit para jogos de ação e reação
  reflex: {
    stepMs: 120,
    leadWave: 'square',
    bassWave: 'triangle',
    accentEvery: 2,
    lead: [
      E5, G5, A5, R, G5, E5, D5, E5,
      C5, E5, G5, A5, G5, R, E5, R,
      F5, A5, C6, R, A5, G5, F5, E5,
      D5, F5, G5, B4, C5, R, R, R,
    ],
    bass: [
      C3, C3, G3, R, A3, A3, E3, R,
      C3, R, G3, R, E3, R, C3, R,
      F3, F3, C3, R, D3, D3, A3, R,
      G3, R, D3, R, C3, R, R, R,
    ],
  },

  // Zen: melodia meditativa suave em sine/triangle para os puzzles contemplativos
  zen: {
    stepMs: 185,
    leadWave: 'sine',
    bassWave: 'triangle',
    lead: [
      E4, R, G4, A4, C5, R, A4, G4,
      E4, R, D4, E4, G4, R, R, R,
      A4, R, C5, D5, E5, R, D5, C5,
      A4, G4, E4, D4, C4, R, R, R,
      F4, R, A4, C5, E5, R, C5, A4,
      G4, R, B4, D5, G5, R, D5, B4,
      A4, R, G4, E4, D4, R, E4, G4,
      E4, R, D4, C4, C4, R, R, R,
    ],
    bass: [
      C3, R, R, R, G3, R, R, R,
      A3, R, R, R, E3, R, R, R,
      F3, R, R, R, C3, R, R, R,
      G3, R, R, R, C3, R, R, R,
      F3, R, R, R, C3, R, R, R,
      G3, R, R, R, D3, R, R, R,
      A3, R, R, R, G3, R, R, R,
      C3, R, R, R, C3, R, R, R,
    ],
  },
};

const TRACK_ALIASES: Partial<Record<MusicTrackId, BaseMusicTrackId>> = {
  klondike: 'cards',
  freecell: 'cards',
  pyramid: 'cards',
  truco: 'cards',
  colorcards: 'cards',
  termo: 'words',
  wordsearch: 'words',
  game2048: 'arcade',
  blockblast: 'arcade',
  minesweeper: 'logic',
  nonogram: 'logic',
  flow: 'logic',
  domino: 'tabletop',
  connect4: 'tabletop',
  reversi: 'tabletop',
  gomoku: 'tabletop',
  tictactoe: 'tabletop',
  mancala: 'tabletop',
  dotsandboxes: 'tabletop',
  snake: 'reflex',
  brickbreaker: 'reflex',
  flappy: 'reflex',
  airhockey: 'reflex',
  memory: 'reflex',
  simon: 'reflex',
  whack: 'reflex',
  kakuro: 'zen',
  kenken: 'zen',
  mahjong: 'zen',
  pegsolitaire: 'zen',
  tangram: 'zen',
  sokoban: 'zen',
  hexapuzzle: 'zen',
  sliding15: 'zen',
  buraco: 'cards',
  blackjack: 'cards',
  hearts: 'cards',
  hangman: 'words',
  anagram: 'words',
  crossword: 'words',
};

function resolveTrack(trackId: MusicTrackId): ChiptuneTrack {
  const mappedId = TRACK_ALIASES[trackId] ?? (trackId as BaseMusicTrackId);
  return TRACKS[mappedId] ?? TRACKS.hub;
}

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private sfxVolume = 0.8;
  private musicVolume = 0.35;
  private musicTimer: number | null = null;
  private currentTrack: MusicTrackId = 'hub';
  private stepIndex = 0;
  private paused = false;
  private visibilityHooked = false;

  private hookVisibilityListener(): void {
    if (this.visibilityHooked || typeof document === 'undefined') return;
    this.visibilityHooked = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopMusic();
      } else {
        this.startMusicIfAllowed();
      }
    });
  }

  public getTrack(): MusicTrackId {
    return this.currentTrack;
  }

  public setTrack(track: MusicTrackId): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    if (this.musicTimer !== null) {
      this.stopMusic();
      this.startMusicIfAllowed();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.stopMusic();
    } else {
      this.startMusicIfAllowed();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled || this.musicVolume <= 0) {
      this.stopMusic();
    } else {
      this.startMusicIfAllowed();
    }
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (!this.enabled || this.musicVolume <= 0) {
      this.stopMusic();
    } else {
      this.startMusicIfAllowed();
    }
  }

  public syncSettings(enabled: boolean, sfxVolume: number, musicVolume: number): void {
    this.enabled = enabled;
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (!this.enabled || this.musicVolume <= 0) {
      this.stopMusic();
    } else if (this.ctx && this.ctx.state === 'running') {
      this.startMusicIfAllowed();
    }
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if ((!this.enabled && !allowWhenMuted) || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlockAndStartMusic(): void {
    this.hookVisibilityListener();
    this.ensureContext();
    this.startMusicIfAllowed();
  }

  public startMusicIfAllowed(): void {
    if (this.paused || !this.enabled || this.musicVolume <= 0 || typeof window === 'undefined') {
      this.stopMusic();
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.musicTimer !== null) return;

    this.hookVisibilityListener();
    const track = resolveTrack(this.currentTrack);

    const playStep = () => {
      if (!this.enabled || this.musicVolume <= 0) {
        this.stopMusic();
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;

      const activeTrack = resolveTrack(this.currentTrack);
      const idx = this.stepIndex % activeTrack.lead.length;
      this.stepIndex += 1;

      const leadFreq = activeTrack.lead[idx];
      const bassFreq = activeTrack.bass[idx % activeTrack.bass.length];
      const stepSec = activeTrack.stepMs / 1000;
      const now = ctx.currentTime;

      if (leadFreq) {
        this.scheduleMusicNote(
          ctx,
          leadFreq,
          activeTrack.leadWave,
          now,
          stepSec * 0.85,
          0.026 * this.musicVolume,
        );
      }
      if (bassFreq) {
        this.scheduleMusicNote(
          ctx,
          bassFreq,
          activeTrack.bassWave,
          now,
          stepSec * 0.92,
          0.022 * this.musicVolume,
        );
      }
      if (activeTrack.accentEvery && idx % activeTrack.accentEvery === 1) {
        // Pulso rítmico chiptune suave
        this.scheduleMusicNote(ctx, 1320, 'triangle', now, 0.028, 0.007 * this.musicVolume);
      }
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, track.stepMs);
  }

  private scheduleMusicNote(
    ctx: AudioContext,
    freq: number,
    wave: OscillatorType,
    startAt: number,
    duration: number,
    peak: number,
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, startAt);

      const safePeak = Math.max(0.0002, peak);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(safePeak, startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.015);
    } catch {
      // Ignora falhas de áudio em ambientes restritos
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0,
  ): void {
    if (!this.enabled || this.sfxVolume <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const scaledPeak = Math.max(0.0002, gainPeak * this.sfxVolume);
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignora falhas de áudio em ambientes restritos
    }
  }

  private noiseBurst(
    duration: number,
    centerFreq: number,
    q: number,
    gainPeak = 0.08,
    delay = 0,
  ): void {
    if (!this.enabled || this.sfxVolume <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const sampleCount = Math.max(64, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = Math.max(80, centerFreq);
      filter.Q.value = Math.max(0.5, q);

      const scaledPeak = Math.max(0.0002, gainPeak * this.sfxVolume);
      const now = ctx.currentTime + delay;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.015);
    } catch {
      // Ignora falhas de áudio em ambientes restritos
    }
  }

  public playTap(): void {
    this.tone(520, 680, 0.055, 'triangle', 0.08);
  }

  public playTone(freq: number, durationMs = 240, wave: OscillatorType = 'sine'): void {
    if (!this.enabled || this.sfxVolume <= 0.005) return;
    this.tone(freq, freq, Math.max(0.02, durationMs / 1000), wave, 0.14);
  }

  public playSlide(): void {
    this.tone(420, 920, 0.14, 'sine', 0.12);
  }

  public playError(): void {
    this.tone(190, 120, 0.18, 'sawtooth', 0.11);
  }

  public playHint(): void {
    this.tone(587, 880, 0.16, 'sine', 0.1);
  }

  public playSplash(): void {
    this.tone(360, 140, 0.16, 'sine', 0.1);
  }

  public playExplosion(): void {
    this.tone(240, 65, 0.22, 'sawtooth', 0.15);
    this.tone(150, 50, 0.26, 'square', 0.08, 0.03);
  }

  public playSink(): void {
    this.tone(280, 70, 0.3, 'sawtooth', 0.16);
    this.tone(520, 780, 0.16, 'triangle', 0.12, 0.18);
  }

  public playCardFlip(): void {
    this.tone(440, 620, 0.045, 'triangle', 0.07);
  }

  public playCardPlace(): void {
    this.tone(330, 440, 0.06, 'sine', 0.08);
  }

  public playSequenceComplete(): void {
    this.tone(523, 523, 0.1, 'triangle', 0.11, 0);
    this.tone(659, 659, 0.1, 'triangle', 0.11, 0.08);
    this.tone(784, 1046, 0.22, 'triangle', 0.13, 0.16);
  }

  public playKick(intensity = 1): void {
    const vol = Math.min(0.18, Math.max(0.05, 0.12 * intensity));
    this.tone(220, 95, 0.09, 'triangle', vol);
  }

  public playBallBounce(intensity = 1): void {
    const vol = Math.min(0.12, Math.max(0.03, 0.08 * intensity));
    this.tone(480, 320, 0.05, 'sine', vol);
  }

  public playGoal(): void {
    this.tone(523, 523, 0.12, 'triangle', 0.14, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.14, 0.1);
    this.tone(784, 784, 0.12, 'triangle', 0.14, 0.2);
    this.tone(1046, 1046, 0.35, 'sine', 0.16, 0.3);
  }

  public playPurchase(): void {
    this.tone(587, 587, 0.07, 'square', 0.09, 0);
    this.tone(784, 784, 0.07, 'square', 0.09, 0.06);
    this.tone(987, 1318, 0.18, 'triangle', 0.12, 0.12);
  }

  public playEquip(): void {
    this.tone(523, 784, 0.1, 'triangle', 0.1);
  }

  public playVictory(): void {
    this.tone(523, 523, 0.11, 'triangle', 0.13, 0);
    this.tone(659, 659, 0.11, 'triangle', 0.13, 0.09);
    this.tone(784, 784, 0.11, 'triangle', 0.13, 0.18);
    this.tone(1046, 1174, 0.28, 'sine', 0.15, 0.27);
  }

  public playPour(movedCount = 1): void {
    const count = Math.max(1, Math.min(4, movedCount));
    const jitter = 0.94 + Math.random() * 0.12;

    // Fluxo contínuo de líquido caindo no vidro com frequência ascendente conforme enche
    const flowSlices = [
      { delay: 0.0, freq: 680 * jitter, dur: 0.16, vol: 0.055 },
      { delay: 0.12, freq: 900 * jitter, dur: 0.17, vol: 0.075 },
      { delay: 0.25, freq: 1180 * jitter, dur: 0.16, vol: 0.08 },
      { delay: 0.38, freq: 1460 * jitter, dur: 0.15, vol: 0.06 },
    ];
    for (const s of flowSlices) {
      this.noiseBurst(s.dur, s.freq, 2.2, s.vol, s.delay);
    }

    // Borbulhas ("glug-glug") subindo em tom à medida que a coluna líquida sobe
    const bubbleCount = 4 + count;
    for (let i = 0; i < bubbleCount; i += 1) {
      const progress = i / Math.max(1, bubbleCount - 1);
      const t = 0.04 + progress * 0.42 + (Math.random() - 0.5) * 0.015;
      const fStart = (300 + progress * 460) * jitter;
      const fEnd = fStart * 1.48;
      this.tone(fStart, fEnd, 0.042, 'sine', 0.075 + progress * 0.035, Math.max(0, t));
    }
  }

  public playUnlockSpecial(): void {
    this.noiseBurst(0.045, 3400, 3.0, 0.065, 0.01);
    this.tone(660, 990, 0.09, 'triangle', 0.1, 0);
    this.tone(990, 1320, 0.15, 'sine', 0.11, 0.07);
  }

  public playDice(): void {
    // 7 batidas escalonadas com variação sutil simulando 2 dados quicando no tabuleiro de madeira
    const hits = [
      { delay: 0, freq: 3100, wood: 350, noiseVol: 0.095, woodVol: 0.085 },
      { delay: 0.055, freq: 2700, wood: 315, noiseVol: 0.09, woodVol: 0.08 },
      { delay: 0.115, freq: 3300, wood: 375, noiseVol: 0.085, woodVol: 0.075 },
      { delay: 0.185, freq: 2450, wood: 295, noiseVol: 0.08, woodVol: 0.075 },
      { delay: 0.265, freq: 2850, wood: 325, noiseVol: 0.075, woodVol: 0.08 },
      { delay: 0.365, freq: 2250, wood: 265, noiseVol: 0.1, woodVol: 0.105 },
      { delay: 0.475, freq: 2100, wood: 245, noiseVol: 0.09, woodVol: 0.11 },
    ];
    for (const h of hits) {
      const jitter = 0.94 + Math.random() * 0.12;
      const tJitter = h.delay + (h.delay > 0 ? (Math.random() - 0.5) * 0.012 : 0);
      this.noiseBurst(0.025, h.freq * jitter, 2.4, h.noiseVol, Math.max(0, tJitter));
      this.tone(
        h.wood * jitter,
        h.wood * 0.48 * jitter,
        0.036,
        'triangle',
        h.woodVol,
        Math.max(0, tJitter),
      );
    }
  }

  public playPieceMove(isHit = false): void {
    const jitter = 0.94 + Math.random() * 0.12;
    // Deslize suave sobre o feltro/madeira no início do voo
    this.noiseBurst(0.07, 1150 * jitter, 1.6, 0.045, 0);
    // Batida firme da ficha torneada ao pousar na ponta (~220ms)
    this.tone(285 * jitter, 125 * jitter, 0.058, 'triangle', 0.13, 0.22);
    this.noiseBurst(0.026, 2500 * jitter, 2.5, 0.11, 0.22);
    if (isHit) {
      // Impacto de captura madeira-com-madeira + ficha chegando na barra central
      this.tone(440 * jitter, 175 * jitter, 0.09, 'sawtooth', 0.09, 0.24);
      this.tone(220 * jitter, 110 * jitter, 0.06, 'triangle', 0.11, 0.36);
      this.noiseBurst(0.025, 1900 * jitter, 2.0, 0.08, 0.36);
    }
  }

  public playCapture(): void {
    this.tone(360, 140, 0.13, 'sawtooth', 0.11, 0);
    this.tone(520, 260, 0.09, 'triangle', 0.09, 0.04);
  }

  public playDefeat(): void {
    this.tone(392, 349, 0.16, 'triangle', 0.12, 0);
    this.tone(330, 261, 0.28, 'sine', 0.12, 0.15);
  }
}

export const audioEngine = new ProceduralAudioEngine();
