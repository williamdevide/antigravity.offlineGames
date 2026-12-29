import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  ChevronLeft,
  Heart,
  HelpCircle,
  Play,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  getDifficultyLabelForGame,
  type Difficulty,
  type GameId,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { getGameMasteryTier } from '../games/shared/gameFeel';
import { audioEngine } from '../utils/audio';
import {
  buildSessionKey,
  hasGameSession,
  subscribeSessionsChange,
} from '../utils/sessionStorage';
import {
  getGamePlugin,
  preloadGame,
  type DifficultyModalContext,
} from '../games/registry';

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

/**
 * Tela cheia de Seleção de Dificuldade e Modo inspirada na Foto 3:
 * Hero com capa e resumo + botão (?) de regras, card central com Mascote reativo,
 * slider tátil de 4 níveis, controles contextuais via GamePlugin e botões grandes de ação.
 */
export function DifficultyModal({ gameId, onClose, onStart }: DifficultyModalProps) {
  const {
    progress,
    gridFormatMode,
    ludoHumans,
    ludoBots,
    ludoQuickMode,
    gamePrefs,
    favoriteGames,
    toggleFavoriteGame,
  } = useGameStore();

  const [selectedDiff, setSelectedDiff] = useState<Difficulty>('normal');
  const [showRules, setShowRules] = useState(false);
  const [, setSessionsVersion] = useState(0);

  useEffect(() => {
    setShowRules(false);
    setSelectedDiff('normal');
    if (gameId) {
      preloadGame(gameId);
    }
  }, [gameId]);

  useEffect(() => {
    return subscribeSessionsChange(() => {
      setSessionsVersion((v) => v + 1);
    });
  }, []);

  if (!gameId) return null;

  const plugin = getGamePlugin(gameId);
  const game = plugin.metadata;
  const ConfigPanel = plugin.ConfigPanel;

  const modalContext: DifficultyModalContext = {
    gridFormatMode,
    ludoHumans,
    ludoBots,
    ludoQuickMode,
    gamePrefs,
  };

  const diffIndex = DIFF_ORDER.indexOf(selectedDiff);
  const visual = DIFF_VISUAL[selectedDiff];
  const record = progress[gameId][selectedDiff];
  const hideDifficultyCard = plugin.hideDifficultyCard?.(modalContext) ?? false;
  const sessionVariant = plugin.getSessionVariant(selectedDiff, modalContext);
  const inProgress1P = hasGameSession(buildSessionKey(gameId, sessionVariant));
  const showSeparate2PButton = Boolean(game.supportsLocal2P && !game.supportsMultiLocal);
  const inProgress2P = showSeparate2PButton
    ? hasGameSession(buildSessionKey(gameId, '2p'))
    : false;
  const isFavorite = favoriteGames.includes(gameId);
  const totalGameStars =
    progress[gameId].easy.stars +
    progress[gameId].normal.stars +
    progress[gameId].hard.stars +
    progress[gameId].extraHard.stars;
  const diffRecords = DIFF_ORDER.map((d) => progress[gameId][d]);
  const totalWins = diffRecords.reduce((sum, r) => sum + r.wins, 0);
  const maxLevel = Math.max(...diffRecords.map((r) => r.level));
  const bestScore = Math.max(...diffRecords.map((r) => r.bestScore));
  const mastery = getGameMasteryTier(totalWins);

  const primaryActionLabel = plugin.getPrimaryActionLabel
    ? plugin.getPrimaryActionLabel({ ...modalContext, inProgress1P })
    : game.supportsLocal2P
      ? inProgress1P
        ? 'Continuar vs. Robô'
        : 'Jogue vs. Robô'
      : inProgress1P
        ? 'Continuar Partida'
        : 'Jogar Agora';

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

              <h2 className="min-w-0 flex-1 text-center text-xl leading-tight font-black tracking-tight uppercase sm:text-2xl">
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
                {hideDifficultyCard ? (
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
                        {plugin.getDifficultySubtitle(selectedDiff, { gridFormatMode })}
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

          {/* Controles contextuais do jogo via Registry */}
          {ConfigPanel && <ConfigPanel />}

          {/* Estatísticas & Maestria do jogo */}
          <div
            data-difficulty-stats-card="true"
            className="milkfed-card shrink-0 rounded-3xl border px-4 py-3 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-black uppercase text-violet-700 dark:text-[#FFE600]">
                Seu Histórico & Maestria
              </h4>
              <span
                data-difficulty-mastery-badge={mastery.tier}
                className={`rounded-full px-3 py-0.5 text-[13px] font-black uppercase ${mastery.colorClass}`}
              >
                {mastery.label}
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm font-bold">
              <div className="flex items-center justify-between gap-2">
                <dt className="milkfed-text-secondary">Vitórias</dt>
                <dd className="milkfed-text-primary font-mono font-black">{totalWins}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="milkfed-text-secondary">Nível máx.</dt>
                <dd className="milkfed-text-primary font-mono font-black">{maxLevel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="milkfed-text-secondary">Estrelas</dt>
                <dd className="milkfed-text-primary inline-flex items-center gap-1 font-mono font-black">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {totalGameStars}
                </dd>
              </div>
              {bestScore > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="milkfed-text-secondary">Melhor pontuação</dt>
                  <dd className="milkfed-text-primary font-mono font-black">{bestScore}</dd>
                </div>
              )}
            </dl>
            {mastery.nextTarget !== null && (
              <p className="milkfed-text-secondary mt-1.5 text-[13px] font-bold">
                Próximo selo com {mastery.nextTarget} {mastery.nextTarget === 1 ? 'vitória' : 'vitórias'}
              </p>
            )}
          </div>

          {/* Botões principais na base inspirados na Foto 3 */}
          <div className="mt-auto flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              data-start-1p-btn="true"
              onClick={() => {
                audioEngine.playTap();
                if (game.supportsMultiLocal) {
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
              {game.supportsMultiLocal ? (
                ludoBots > 0 ? <Bot className="h-6 w-6" /> : <Users className="h-6 w-6" />
              ) : game.supportsLocal2P ? (
                <Bot className="h-6 w-6" />
              ) : (
                <Play className="h-5 w-5 fill-white" />
              )}
              <span>{primaryActionLabel}</span>
            </button>

            {showSeparate2PButton && (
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
