import { AnimatePresence, motion } from 'framer-motion';
import {
  Flame,
  Maximize2,
  Play,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  GAMES_CATALOG,
  getDifficultyLabelForGame,
  type Difficulty,
  type GameId,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { buildSessionKey, hasGameSession } from '../utils/sessionStorage';
import { getGridDimensionsForDifficulty } from '../games/arrows/engine';
import { getBattleshipGridDimensions } from '../games/battleship/engine';

interface DifficultyModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onStart: (gameId: GameId, difficulty: Difficulty, mode?: '1p' | '2p') => void;
}

const DIFF_META: Record<
  Difficulty,
  { subtitle: string; icon: React.ReactNode; ring: string; badge: string }
> = {
  easy: {
    subtitle: 'Ritmo leve para aquecer',
    icon: <Sparkles className="h-5 w-5 text-emerald-500" />,
    ring: 'hover:border-emerald-400 dark:hover:border-emerald-500',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  normal: {
    subtitle: 'Desafio equilibrado',
    icon: <Shield className="h-5 w-5 text-sky-500" />,
    ring: 'hover:border-sky-400 dark:hover:border-sky-500',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  },
  hard: {
    subtitle: 'Estratégia máxima e alta precisão',
    icon: <Flame className="h-5 w-5 text-rose-500" />,
    ring: 'hover:border-rose-400 dark:hover:border-rose-500',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
  extraHard: {
    subtitle: 'Mestre absoluto • Grade gigante',
    icon: <Skull className="h-5 w-5 text-purple-600 dark:text-purple-400" />,
    ring: 'hover:border-purple-500 dark:hover:border-purple-400',
    badge: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300',
  },
};

const ARROWS_HINT_TEXT: Record<Difficulty, string> = {
  easy: 'Mais caminhos livres',
  normal: 'Bloqueios intermediários',
  hard: 'Poucas saídas livres',
  extraHard: 'Funil extremo',
};

const BATTLESHIP_HINT_TEXT: Record<Difficulty, string> = {
  easy: '7 navios • IA Recruta',
  normal: '10 navios • IA Caçadora',
  hard: '13 navios • IA Mapa de Calor',
  extraHard: '16 navios • IA Almirante',
};

const SPIDER_DIFF_SUBTITLES: Record<Difficulty, string> = {
  easy: '8 montes na mesa • 1 naipe (♠)',
  normal: '7 montes na mesa • 2 naipes (♠ ♥)',
  hard: '6 montes na mesa • 3 naipes (♠ ♥ ♣)',
  extraHard: '5 montes na mesa • 4 naipes (♠ ♥ ♣ ♦)',
};

const SOCCER_DIFF_SUBTITLES: Record<Difficulty, string> = {
  easy: '3×3 em campo • IA Recruta',
  normal: '3×3 em campo • IA Tática',
  hard: '4×4 em campo • IA Avançada (Tabelas)',
  extraHard: '5×5 em campo • IA Campeã Mundial',
};

export function DifficultyModal({ gameId, onClose, onStart }: DifficultyModalProps) {
  const {
    progress,
    gridFormatMode,
    setGridFormatMode,
    soccerExtraTurnOnHit,
    toggleSoccerExtraTurn,
  } = useGameStore();
  const game = GAMES_CATALOG.find((g) => g.id === gameId);
  const hasSoccer2pSession = gameId === 'soccer' && hasGameSession(buildSessionKey('soccer', '2p'));
  const supportsGridFormat = gameId === 'arrows' || gameId === 'battleship';

  return (
    <AnimatePresence>
      {game && gameId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-2.5 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="pb-safe max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Banner de Capa */}
            <div className="relative h-28 w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
              <img
                src={game.coverUrl}
                alt={`Capa ${game.title}`}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
              <button
                type="button"
                aria-label="Fechar seletor"
                onClick={onClose}
                className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950/65 text-white backdrop-blur-xs active:scale-95"
              >
                <X className="h-4.5 w-4.5" />
              </button>
              <div className="absolute bottom-2.5 left-4 right-4">
                <span className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${game.badgeColor}`}>
                  {game.subtitle}
                </span>
                <h2 className="mt-0.5 text-xl font-extrabold text-white">
                  {game.title}
                </h2>
              </div>
            </div>

            <div className="p-4">
              {/* Seletor de formato Retrato Mobile vs Quadrada Clássica */}
              {supportsGridFormat && (
                <div className="mb-3 rounded-2xl border border-slate-200 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                  <p className="mb-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    Formato da Grade
                  </p>
                  <div data-grid-format-picker="true" className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-grid-format="portrait"
                      onClick={() => {
                        audioEngine.playTap();
                        setGridFormatMode('portrait');
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                        gridFormatMode === 'portrait'
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-xs dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-4 w-4 shrink-0" />
                      <span>Retrato (10×15+)</span>
                    </button>

                    <button
                      type="button"
                      data-grid-format="square"
                      onClick={() => {
                        audioEngine.playTap();
                        setGridFormatMode('square');
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-extrabold transition-all active:scale-95 ${
                        gridFormatMode === 'square'
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-xs dark:border-indigo-400 dark:bg-indigo-950/70 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <Maximize2 className="h-4 w-4 shrink-0" />
                      <span>Quadrada (10×10+)</span>
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Escolha a dificuldade para iniciar ou continuar.
              </p>

              <div className="mt-2.5 flex flex-col gap-2">
                {game.availableDifficulties.map((diff) => {
                  const record = progress[gameId][diff];
                  const meta = DIFF_META[diff];
                  let subtitle = meta.subtitle;
                  if (gameId === 'arrows') {
                    const d = getGridDimensionsForDifficulty(diff, gridFormatMode);
                    subtitle = `Grade ${d.cols}×${d.rows} • ${ARROWS_HINT_TEXT[diff]}`;
                  } else if (gameId === 'battleship') {
                    const d = getBattleshipGridDimensions(diff, gridFormatMode);
                    subtitle = `Grade ${d.cols}×${d.rows} • ${BATTLESHIP_HINT_TEXT[diff]}`;
                  } else if (gameId === 'spider') {
                    subtitle = SPIDER_DIFF_SUBTITLES[diff];
                  } else if (gameId === 'soccer') {
                    subtitle = SOCCER_DIFF_SUBTITLES[diff];
                  }

                  const sessionVariant = supportsGridFormat ? `${diff}-${gridFormatMode}` : diff;
                  const inProgress = hasGameSession(buildSessionKey(gameId, sessionVariant));

                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        audioEngine.playTap();
                        onStart(gameId, diff, '1p');
                      }}
                      className={`flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/85 px-3.5 py-3 text-left transition-all active:scale-[0.98] dark:border-slate-800 dark:bg-slate-950/60 ${meta.ring}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs dark:bg-slate-900">
                          {meta.icon}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                              {getDifficultyLabelForGame(gameId, diff)}
                            </span>
                            <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                              Nível {record.level}
                            </span>
                            {inProgress && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                <Play className="h-2.5 w-2.5 fill-current" />
                                Em andamento
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                            {subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-extrabold text-slate-700 dark:text-slate-200 sm:text-sm">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span>{record.stars}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Opções extras exclusivas do Futebol de Botão */}
              {gameId === 'soccer' && (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playTap();
                      onStart('soccer', 'normal', '2p');
                    }}
                    className="flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-3 text-white shadow-md active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2.5">
                      <Users className="h-5 w-5" />
                      <div className="text-left">
                        <div className="flex items-center gap-1.5 text-sm font-extrabold">
                          <span>Modo 2P Local (Pass-and-Play)</span>
                          {hasSoccer2pSession && (
                            <span className="rounded-md bg-white/25 px-1.5 py-0.5 text-[11px] font-bold">
                              Em andamento
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-emerald-100">
                          Escolha as duas seleções e enfrente um amigo
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold">{hasSoccer2pSession ? 'Continuar →' : 'Jogar →'}</span>
                  </button>

                  <label className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    <span>Tacada extra ao acertar a bola sem falta</span>
                    <input
                      type="checkbox"
                      checked={soccerExtraTurnOnHit}
                      onChange={toggleSoccerExtraTurn}
                      className="h-4 w-4 accent-emerald-500"
                    />
                  </label>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
