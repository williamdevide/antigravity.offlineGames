import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bike,
  Bot,
  Car,
  ChevronLeft,
  Heart,
  HelpCircle,
  Maximize2,
  Plane,
  Play,
  Smartphone,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  GAMES_CATALOG,
  getDifficultyLabelForGame,
  type CheckersVariant,
  type Difficulty,
  type GameId,
} from '../types/game';
import type { LudoPieceStyle } from '../games/ludo/engine';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { buildSessionKey, hasGameSession } from '../utils/sessionStorage';
import { getGridDimensionsForDifficulty } from '../games/arrows/engine';
import { getBattleshipGridDimensions } from '../games/battleship/engine';

interface DifficultyModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onStart: (
    gameId: GameId,
    difficulty: Difficulty,
    mode?: '1p' | '2p',
    ludoConfig?: { humans: 1 | 2 | 3 | 4; bots: 0 | 1 | 2 | 3; quickMode: boolean },
  ) => void;
}

const DIFF_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'extraHard'];

const DIFF_VISUAL: Record<
  Difficulty,
  { colorHex: string; titleClass: string; badgeBg: string; trackFill: string }
> = {
  easy: {
    colorHex: '#10B981',
    titleClass: 'text-emerald-700 dark:text-emerald-400',
    badgeBg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
    trackFill: '#10B981',
  },
  normal: {
    colorHex: '#0EA5E9',
    titleClass: 'text-sky-700 dark:text-sky-400',
    badgeBg: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-200',
    trackFill: '#0EA5E9',
  },
  hard: {
    colorHex: '#EF4444',
    titleClass: 'text-rose-600 dark:text-rose-400',
    badgeBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200',
    trackFill: '#EF4444',
  },
  extraHard: {
    colorHex: '#8B5CF6',
    titleClass: 'text-violet-700 dark:text-violet-400',
    badgeBg: 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200',
    trackFill: '#8B5CF6',
  },
};

function DifficultyMascot({ difficulty }: { difficulty: Difficulty }) {
  const color = DIFF_VISUAL[difficulty].colorHex;
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-20 w-20 drop-shadow-md"
      aria-hidden="true"
    >
      <circle cx="44" cy="46" r="34" fill="#FFFFFF" stroke={color} strokeWidth="5" />
      <circle cx="44" cy="46" r="28" fill={color} />
      {difficulty === 'easy' && (
        <>
          <circle cx="34" cy="42" r="4" fill="#0F172A" />
          <circle cx="54" cy="42" r="4" fill="#0F172A" />
          <path d="M 33 53 Q 44 63 55 53" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {difficulty === 'normal' && (
        <>
          <circle cx="34" cy="43" r="4" fill="#0F172A" />
          <circle cx="54" cy="43" r="4" fill="#0F172A" />
          <line x1="35" y1="56" x2="53" y2="56" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {difficulty === 'hard' && (
        <>
          <path d="M 22 25 Q 26 14 34 22" fill="none" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          <path d="M 66 25 Q 62 14 54 22" fill="none" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          <line x1="28" y1="36" x2="39" y2="41" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="60" y1="36" x2="49" y2="41" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="34" cy="44" r="3.6" fill="#0F172A" />
          <circle cx="54" cy="44" r="3.6" fill="#0F172A" />
          <path d="M 34 57 Q 46 53 55 58" fill="none" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {difficulty === 'extraHard' && (
        <>
          <polygon points="28,22 36,12 44,20 52,12 60,22" fill="#FACC15" stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="27" y1="35" x2="39" y2="41" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
          <line x1="61" y1="35" x2="49" y2="41" stroke="#0F172A" strokeWidth="4" strokeLinecap="round" />
          <circle cx="34" cy="44" r="3.8" fill="#FEF08A" />
          <circle cx="54" cy="44" r="3.8" fill="#FEF08A" />
          <path d="M 32 58 Q 44 51 56 58" fill="none" stroke="#0F172A" strokeWidth="3.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function FlagMini({ variant }: { variant: CheckersVariant }) {
  if (variant === 'br') {
    return (
      <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0 rounded-sm shadow-2xs" aria-hidden="true">
        <rect width="28" height="20" rx="3" fill="#009C3B" />
        <polygon points="14,2 25,10 14,18 3,10" fill="#FFDF00" />
        <circle cx="14" cy="10" r="4" fill="#002776" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0 rounded-sm shadow-2xs" aria-hidden="true">
      <rect width="28" height="20" rx="3" fill="#FFFFFF" />
      <rect y="0" width="28" height="3" fill="#B22234" />
      <rect y="6" width="28" height="3" fill="#B22234" />
      <rect y="12" width="28" height="3" fill="#B22234" />
      <rect y="17" width="28" height="3" fill="#B22234" />
      <rect width="12" height="11" rx="1" fill="#3C3B6E" />
    </svg>
  );
}

function getDiffSubtitle(
  gameId: GameId,
  diff: Difficulty,
  gridFormatMode: 'portrait' | 'square',
): string {
  if (gameId === 'arrows') {
    const d = getGridDimensionsForDifficulty(diff, gridFormatMode);
    const desc: Record<Difficulty, string> = {
      easy: 'Mais caminhos livres',
      normal: 'Bloqueios intermediários',
      hard: 'Poucas saídas livres',
      extraHard: 'Funil extremo',
    };
    return `Grade ${d.cols}×${d.rows} • ${desc[diff]}`;
  }
  if (gameId === 'battleship') {
    const d = getBattleshipGridDimensions(diff, gridFormatMode);
    const desc: Record<Difficulty, string> = {
      easy: '7 navios • IA Recruta',
      normal: '10 navios • IA Caçadora',
      hard: '13 navios • IA Mapa de Calor',
      extraHard: '16 navios • IA Almirante',
    };
    return `Grade ${d.cols}×${d.rows} • ${desc[diff]}`;
  }
  if (gameId === 'spider') {
    return {
      easy: '8 montes na mesa • 1 naipe (♠)',
      normal: '7 montes na mesa • 2 naipes (♠ ♥)',
      hard: '6 montes na mesa • 3 naipes (♠ ♥ ♣)',
      extraHard: '5 montes na mesa • 4 naipes (♠ ♥ ♣ ♦)',
    }[diff];
  }
  if (gameId === 'soccer') {
    return {
      easy: '3×3 em campo • IA Recruta',
      normal: '3×3 em campo • IA Tática',
      hard: '4×4 em campo • IA Avançada',
      extraHard: '5×5 em campo • IA Campeã Mundial',
    }[diff];
  }
  if (gameId === 'chess') {
    return {
      easy: 'IA Iniciante • ideal para treinar',
      normal: 'IA Tática • calcula respostas',
      hard: 'IA Mestre • busca profunda Alpha-Beta',
      extraHard: 'IA Grande Mestre • desafio máximo',
    }[diff];
  }
  if (gameId === 'checkers') {
    return {
      easy: 'IA Recruta • ritmo tranquilo',
      normal: 'IA Estratégica • protege damas',
      hard: 'IA Competitiva • calcula cadeias',
      extraHard: 'IA Campeã • leitura profunda',
    }[diff];
  }
  if (gameId === 'sudoku') {
    return {
      easy: '~42 pistas • solução única',
      normal: '~34 pistas • dedução moderada',
      hard: '~28 pistas • alta dedução',
      extraHard: '~23 pistas • nível mestre',
    }[diff];
  }
  if (gameId === 'colorsort') {
    return {
      easy: '4 cores + 2 tubos vazios',
      normal: '6 cores + 2 tubos vazios',
      hard: '8 cores + 2 tubos vazios',
      extraHard: '10 cores + 2 tubos vazios',
    }[diff];
  }
  if (gameId === 'ludo') {
    return {
      easy: 'Bots casuais na pista',
      normal: 'Bots equilibrados • capturam alvos',
      hard: 'Bots agressivos • protegem estrelas',
      extraHard: 'Bots mestres • tática implacável',
    }[diff];
  }
  return {
    easy: 'IA calma • foco em avançar',
    normal: 'IA equilibrada • fecha pontos',
    hard: 'IA tática • caça pedras isoladas',
    extraHard: 'IA especialista • leitura de pip-count',
  }[diff];
}

/**
 * Tela cheia de Seleção de Dificuldade e Modo inspirada na Foto 3:
 * Hero com capa e resumo + botão (?) de regras, card central com Mascote reativo,
 * slider tátil de 4 níveis, controles contextuais e botões grandes de ação.
 */
export function DifficultyModal({ gameId, onClose, onStart }: DifficultyModalProps) {
  const {
    progress,
    gridFormatMode,
    setGridFormatMode,
    soccerExtraTurnOnHit,
    toggleSoccerExtraTurn,
    checkersVariant,
    setCheckersVariant,
    ludoPieceStyle,
    setLudoPieceStyle,
    ludoHumans,
    ludoBots,
    setLudoMatchCounts,
    ludoQuickMode,
    setLudoQuickMode,
    favoriteGames,
    toggleFavoriteGame,
  } = useGameStore();

  const [selectedDiff, setSelectedDiff] = useState<Difficulty>('normal');
  const [showRules, setShowRules] = useState(false);

  const game = GAMES_CATALOG.find((g) => g.id === gameId);

  useEffect(() => {
    setShowRules(false);
    setSelectedDiff('normal');
  }, [gameId]);

  if (!game || !gameId) return null;

  const diffIndex = DIFF_ORDER.indexOf(selectedDiff);
  const visual = DIFF_VISUAL[selectedDiff];
  const record = progress[gameId][selectedDiff];
  const supportsGridFormat = gameId === 'arrows' || gameId === 'battleship';
  const ludoHasBots = ludoBots > 0;
  const sessionVariant =
    gameId === 'ludo'
      ? `h${ludoHumans}-b${ludoBots}-${ludoHasBots ? selectedDiff : 'local'}-${ludoQuickMode ? 'quick' : 'classic'}`
      : supportsGridFormat
        ? `${selectedDiff}-${gridFormatMode}`
        : selectedDiff;
  const inProgress1P = hasGameSession(buildSessionKey(gameId, sessionVariant));
  const inProgress2P =
    game.supportsLocal2P && gameId !== 'ludo'
      ? hasGameSession(buildSessionKey(gameId, '2p'))
      : false;
  const isFavorite = favoriteGames.includes(gameId);
  const totalGameStars =
    progress[gameId].easy.stars +
    progress[gameId].normal.stars +
    progress[gameId].hard.stars +
    progress[gameId].extraHard.stars;

  return (
    <AnimatePresence>
      <motion.div
        data-difficulty-screen="true"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 18 }}
        transition={{ duration: 0.2 }}
        className="milkfed-bg pb-safe fixed inset-0 z-50 flex flex-col overflow-hidden"
      >
        {/* Hero superior com capa do jogo e botão ? */}
        <div className="relative shrink-0 overflow-hidden bg-slate-900 px-4 pt-3 pb-5 text-white">
          <img
            src={game.coverUrl}
            alt={`Capa ${game.title}`}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/65 to-slate-950/90" />

          <div className="relative z-10 mx-auto max-w-md">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Voltar ao hub"
                onClick={() => {
                  audioEngine.playTap();
                  onClose();
                }}
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-xs active:scale-95"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>

              <h2 className="truncate text-2xl font-black tracking-tight uppercase">
                {game.title}
              </h2>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  data-difficulty-favorite-btn="true"
                  aria-label={isFavorite ? `Remover ${game.title} dos favoritos` : `Favoritar ${game.title}`}
                  aria-pressed={isFavorite}
                  onClick={() => {
                    audioEngine.playTap();
                    toggleFavoriteGame(gameId);
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-all active:scale-90 ${
                    isFavorite
                      ? 'border-rose-400 bg-rose-500 text-white shadow-md'
                      : 'border-white/25 bg-white/15 text-white'
                  }`}
                >
                  <Heart className={`h-4.5 w-4.5 ${isFavorite ? 'fill-white' : ''}`} />
                </button>
                <div className="flex items-center gap-1.5 rounded-full bg-slate-950/65 px-3 py-1.5 text-base font-black">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span>{totalGameStars}</span>
                </div>
              </div>
            </div>

            <p className="mt-2.5 text-center text-base font-semibold leading-snug text-slate-100">
              {game.description}
            </p>
          </div>
        </div>

        {/* Corpo principal rolável */}
        <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {/* Card Mascote + Slider de Dificuldade */}
          <div className="milkfed-card relative flex h-[26rem] shrink-0 flex-col items-center overflow-hidden rounded-3xl border px-4 pt-5 pb-4 shadow-sm">
            <button
              type="button"
              data-difficulty-rules-btn="true"
              aria-label="Ver regras rápidas"
              onClick={() => {
                audioEngine.playTap();
                setShowRules((r) => !r);
              }}
              className="absolute top-3.5 right-3.5 z-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-sm active:scale-95 dark:bg-[#FF6B00] dark:text-slate-950"
            >
              {showRules ? <X className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
            </button>

            {showRules ? (
              <div
                data-difficulty-rules-panel="true"
                className="h-full w-full overflow-y-auto py-1 pr-12 text-left"
              >
                <p className="text-base font-black uppercase text-violet-700 dark:text-[#FFE600]">
                  Regras Rápidas
                </p>
                <ul className="mt-2.5 space-y-2 text-base font-semibold leading-snug">
                  {game.rulesBullets.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#FF6B00]" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                {gameId === 'ludo' && ludoBots === 0 ? (
                  <div className="w-full py-1 text-center">
                    <h3 className="text-xl font-black uppercase text-violet-700 dark:text-[#FFE600]">
                      Mesa Local ({ludoHumans} Amigos)
                    </h3>
                    <p className="mt-1 text-sm font-bold text-[#5F524C] dark:text-slate-300">
                      Sem robôs na partida • adicione robôs abaixo se quiser IA
                    </p>
                  </div>
                ) : (
                  <>
                    <motion.div
                      key={selectedDiff}
                      initial={{ scale: 0.88, opacity: 0.7 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                    >
                      <DifficultyMascot difficulty={selectedDiff} />
                    </motion.div>

                    <h3 className={`mt-2 text-3xl font-black tracking-tight uppercase ${visual.titleClass}`}>
                      {getDifficultyLabelForGame(gameId, selectedDiff)}
                    </h3>

                    <div className="mt-1 flex min-h-[3.25rem] flex-wrap content-center items-center justify-center gap-2">
                      <span className={`rounded-xl px-3 py-0.5 text-sm font-extrabold ${visual.badgeBg}`}>
                        Nível {record.level}
                      </span>
                      <span className="text-sm font-bold text-[#5F524C] dark:text-slate-300">
                        {getDiffSubtitle(gameId, selectedDiff, gridFormatMode)}
                      </span>
                    </div>

                    {/* Slot de altura fixa: evita o card mudar de tamanho com/sem partida salva */}
                    <div className="mt-2 flex h-9 items-center justify-center">
                      {inProgress1P && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-sm font-black text-emerald-800 dark:text-emerald-300">
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Partida salva em andamento
                        </span>
                      )}
                    </div>

                    {/* Slider Tátil de 4 posições */}
                    <div className="mt-4 w-full px-1">
                      <input
                        type="range"
                        data-difficulty-slider="true"
                        aria-label="Selecionar nível de dificuldade"
                        min={0}
                        max={3}
                        step={1}
                        value={diffIndex}
                        onChange={(e) => {
                          const next = DIFF_ORDER[Number(e.target.value)] ?? 'normal';
                          audioEngine.playTap();
                          setSelectedDiff(next);
                        }}
                        style={{
                          background: `linear-gradient(90deg, ${visual.trackFill} ${(diffIndex / 3) * 100}%, #D4C5B6 ${(diffIndex / 3) * 100}%)`,
                        }}
                        className="arcade-slider w-full cursor-pointer"
                      />

                      <div className="mt-2.5 grid grid-cols-4 gap-1">
                        {DIFF_ORDER.map((d) => {
                          const active = d === selectedDiff;
                          return (
                            <button
                              key={d}
                              type="button"
                              data-diff-btn={d}
                              onClick={() => {
                                audioEngine.playTap();
                                setSelectedDiff(d);
                              }}
                              className={`min-h-[46px] rounded-2xl px-1 py-1 text-sm font-extrabold transition-all active:scale-95 ${
                                active
                                  ? 'bg-[#2C2420] text-white shadow-xs dark:bg-[#FFE600] dark:text-slate-950'
                                  : 'text-[#5F524C] hover:bg-black/5 dark:text-slate-400'
                              }`}
                            >
                              {getDifficultyLabelForGame(gameId, d)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {/* Controles contextuais */}
          {supportsGridFormat && (
            <div className="milkfed-card rounded-3xl border p-3.5">
              <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
                Formato da Grade
              </p>
              <div data-grid-format-picker="true" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-grid-format="portrait"
                  onClick={() => {
                    audioEngine.playTap();
                    setGridFormatMode('portrait');
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
                    gridFormatMode === 'portrait'
                      ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>Retrato</span>
                </button>
                <button
                  type="button"
                  data-grid-format="square"
                  onClick={() => {
                    audioEngine.playTap();
                    setGridFormatMode('square');
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
                    gridFormatMode === 'square'
                      ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  <Maximize2 className="h-4 w-4 shrink-0" />
                  <span>Quadrada</span>
                </button>
              </div>
            </div>
          )}

          {gameId === 'checkers' && (
            <div className="milkfed-card rounded-3xl border p-3.5">
              <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
                Regra das Damas (salva automaticamente)
              </p>
              <div data-checkers-variant-picker="true" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-checkers-variant="br"
                  onClick={() => {
                    audioEngine.playTap();
                    setCheckersVariant('br');
                  }}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
                    checkersVariant === 'br'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/40 dark:border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  <FlagMini variant="br" />
                  <span>Brasileiras</span>
                </button>
                <button
                  type="button"
                  data-checkers-variant="us"
                  onClick={() => {
                    audioEngine.playTap();
                    setCheckersVariant('us');
                  }}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-base font-extrabold transition-all active:scale-95 ${
                    checkersVariant === 'us'
                      ? 'border-sky-600 bg-sky-50 text-sky-900 ring-2 ring-sky-400/40 dark:border-sky-400 dark:bg-sky-950/70 dark:text-sky-200'
                      : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                  }`}
                >
                  <FlagMini variant="us" />
                  <span>Americanas</span>
                </button>
              </div>
            </div>
          )}

          {gameId === 'ludo' && (
            <div className="flex flex-col gap-3">
              {/* Tipo de Peça (vale para todos na partida) */}
              <div className="milkfed-card rounded-3xl border p-3.5">
                <p className="mb-2 text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
                  Estilo das Peças
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'human', label: 'Humano', Icon: User },
                      { id: 'car', label: 'Carro', Icon: Car },
                      { id: 'plane', label: 'Avião', Icon: Plane },
                      { id: 'bike', label: 'Bicicleta', Icon: Bike },
                    ] as { id: LudoPieceStyle; label: string; Icon: typeof User }[]
                  ).map(({ id, label, Icon }) => {
                    const active = ludoPieceStyle === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-ludo-piece-style={id}
                        onClick={() => {
                          audioEngine.playTap();
                          setLudoPieceStyle(id);
                        }}
                        className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-1.5 text-[11px] font-extrabold transition-all active:scale-95 ${
                          active
                            ? 'border-[#FF6B00] bg-amber-50 text-[#2C2420] ring-2 ring-[#FF6B00]/40 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                            : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mesa: Você sempre Vermelho + Amigos + Robôs (total 2..4) */}
              <div className="milkfed-card flex flex-col gap-2.5 rounded-3xl border p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-black uppercase text-[#5F524C] dark:text-slate-300">
                    Mesa do Ludo ({ludoHumans + ludoBots}/4 jogadores)
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Você: Vermelho (inf. esq.)
                  </span>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-bold text-[#5F524C] dark:text-slate-400">
                    Amigos adicionais
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([0, 1, 2, 3] as const).map((friends) => {
                      const active = ludoHumans - 1 === friends;
                      return (
                        <button
                          key={friends}
                          type="button"
                          data-ludo-friends-btn={friends}
                          onClick={() => {
                            audioEngine.playTap();
                            const nextHumans = friends + 1;
                            const maxBots = Math.min(3, 4 - nextHumans);
                            const minBots = nextHumans === 1 ? 1 : 0;
                            const clampedBots = Math.max(minBots, Math.min(maxBots, ludoBots));
                            setLudoMatchCounts(nextHumans, clampedBots);
                          }}
                          className={`min-h-[40px] rounded-2xl border text-sm font-extrabold transition-all active:scale-95 ${
                            active
                              ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                              : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                          }`}
                        >
                          {friends === 0 ? 'Só você' : `+${friends} ${friends === 1 ? 'Amigo' : 'Amigos'}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-bold text-[#5F524C] dark:text-slate-400">
                    Robôs (IA)
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([0, 1, 2, 3] as const).map((botsCount) => {
                      const maxBotsForHumans = 4 - ludoHumans;
                      const minBotsForHumans = ludoHumans === 1 ? 1 : 0;
                      const allowed = botsCount >= minBotsForHumans && botsCount <= maxBotsForHumans;
                      const active = ludoBots === botsCount;
                      return (
                        <button
                          key={botsCount}
                          type="button"
                          data-ludo-bots-btn={botsCount}
                          onClick={() => {
                            audioEngine.playTap();
                            let nextHumans = ludoHumans;
                            if (nextHumans + botsCount > 4) {
                              nextHumans = Math.max(1, 4 - botsCount) as 1 | 2 | 3 | 4;
                            }
                            if (nextHumans + botsCount < 2) {
                              nextHumans = 2;
                            }
                            setLudoMatchCounts(nextHumans, botsCount);
                          }}
                          className={`min-h-[40px] rounded-2xl border text-sm font-extrabold transition-all active:scale-95 ${
                            active
                              ? 'border-[#FF6B00] bg-amber-50 text-[#C2410C] dark:border-[#FF6B00] dark:bg-[#1E222D] dark:text-[#FFE600]'
                              : allowed
                                ? 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                                : 'milkfed-elevated text-[#5F524C]/55 opacity-70 dark:text-slate-500'
                          }`}
                        >
                          {botsCount === 0 ? '0 Robô' : `${botsCount} ${botsCount === 1 ? 'Robô' : 'Robôs'}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-bold text-[#5F524C] dark:text-slate-400">
                    Ritmo de Partida
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-ludo-mode-btn="classic"
                      onClick={() => {
                        audioEngine.playTap();
                        setLudoQuickMode(false);
                      }}
                      className={`min-h-[42px] rounded-2xl border px-2 text-sm font-extrabold transition-all active:scale-95 ${
                        !ludoQuickMode
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                          : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                      }`}
                    >
                      Clássico (no castelo)
                    </button>
                    <button
                      type="button"
                      data-ludo-mode-btn="quick"
                      onClick={() => {
                        audioEngine.playTap();
                        setLudoQuickMode(true);
                      }}
                      className={`min-h-[42px] rounded-2xl border px-2 text-sm font-extrabold transition-all active:scale-95 ${
                        ludoQuickMode
                          ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-[#FFE600] dark:bg-[#1E222D] dark:text-[#FFE600]'
                          : 'milkfed-elevated text-[#5F524C] dark:text-slate-300'
                      }`}
                    >
                      Rápido (1 peça fora)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {gameId === 'soccer' && (
            <label className="milkfed-card flex min-h-[48px] cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 text-base font-bold">
              <span>Tacada extra ao acertar a bola</span>
              <input
                type="checkbox"
                checked={soccerExtraTurnOnHit}
                onChange={toggleSoccerExtraTurn}
                className="h-5 w-5 accent-emerald-600"
              />
            </label>
          )}

          {/* Botões principais na base inspirados na Foto 3 */}
          <div className="mt-auto flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              data-start-1p-btn="true"
              onClick={() => {
                audioEngine.playTap();
                if (gameId === 'ludo') {
                  onStart(gameId, selectedDiff, ludoBots > 0 ? '1p' : '2p', {
                    humans: ludoHumans,
                    bots: ludoBots,
                    quickMode: ludoQuickMode,
                  });
                } else {
                  onStart(gameId, selectedDiff, '1p');
                }
              }}
              className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-[#FF6B00] px-5 py-3 text-lg font-black text-white uppercase shadow-lg active:scale-[0.98]"
            >
              {gameId === 'ludo' ? (
                ludoBots > 0 ? <Bot className="h-6 w-6" /> : <Users className="h-6 w-6" />
              ) : game.supportsLocal2P ? (
                <Bot className="h-6 w-6" />
              ) : (
                <Play className="h-5 w-5 fill-white" />
              )}
              <span>
                {gameId === 'ludo'
                  ? inProgress1P
                    ? `Continuar (${ludoHumans}H + ${ludoBots}B)`
                    : ludoBots === 0
                      ? `Jogar com ${ludoHumans} Amigos`
                      : ludoHumans === 1
                        ? `Jogar vs. ${ludoBots} ${ludoBots === 1 ? 'Robô' : 'Robôs'}`
                        : `Jogar (${ludoHumans} Amigos + ${ludoBots} ${ludoBots === 1 ? 'Robô' : 'Robôs'})`
                  : game.supportsLocal2P
                    ? inProgress1P
                      ? 'Continuar vs. Robô'
                      : 'Jogue vs. Robô'
                    : inProgress1P
                      ? 'Continuar Partida'
                      : 'Jogar Agora'}
              </span>
            </button>

            {game.supportsLocal2P && gameId !== 'ludo' && (
              <button
                type="button"
                data-start-2p-btn="true"
                onClick={() => {
                  audioEngine.playTap();
                  onStart(gameId, selectedDiff, '2p');
                }}
                className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-violet-600 px-5 py-3 text-lg font-black text-white uppercase shadow-lg active:scale-[0.98]"
              >
                <Users className="h-6 w-6" />
                <span>{inProgress2P ? 'Continuar vs. Amigo' : 'Jogue vs. Amigo'}</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
