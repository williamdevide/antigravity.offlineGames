import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Play, Shield, Skull, Sparkles, Star, Users, X } from 'lucide-react';
import {
  GAMES_CATALOG,
  getDifficultyLabelForGame,
  type Difficulty,
  type GameId,
} from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { buildSessionKey, hasGameSession } from '../utils/sessionStorage';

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
    icon: <Sparkles className="h-4.5 w-4.5 text-emerald-500" />,
    ring: 'hover:border-emerald-400 dark:hover:border-emerald-500',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  normal: {
    subtitle: 'Desafio equilibrado',
    icon: <Shield className="h-4.5 w-4.5 text-sky-500" />,
    ring: 'hover:border-sky-400 dark:hover:border-sky-500',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  },
  hard: {
    subtitle: 'Estratégia máxima e alta precisão',
    icon: <Flame className="h-4.5 w-4.5 text-rose-500" />,
    ring: 'hover:border-rose-400 dark:hover:border-rose-500',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
  extraHard: {
    subtitle: 'Mestre absoluto • Grade gigante 25×25',
    icon: <Skull className="h-4.5 w-4.5 text-purple-600 dark:text-purple-400" />,
    ring: 'hover:border-purple-500 dark:hover:border-purple-400',
    badge: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300',
  },
};

const ARROWS_DIFF_SUBTITLES: Record<Difficulty, string> = {
  easy: 'Grade 10×10 • Mais caminhos livres',
  normal: 'Grade 15×15 • Bloqueios intermediários',
  hard: 'Grade 20×20 • Poucas saídas livres',
  extraHard: 'Grade 25×25 • Funil extremo',
};

const BATTLESHIP_DIFF_SUBTITLES: Record<Difficulty, string> = {
  easy: 'Grade 10×10 • 7 navios • IA Recruta',
  normal: 'Grade 15×15 • 10 navios • IA Caçadora',
  hard: 'Grade 20×20 • 13 navios • IA Mapa de Calor',
  extraHard: 'Grade 25×25 • 16 navios • IA Almirante',
};

const SPIDER_DIFF_SUBTITLES: Record<Difficulty, string> = {
  easy: '8 montes na mesa • 1 naipe (♠)',
  normal: '7 montes na mesa • 2 naipes (♠ ♥)',
  hard: '6 montes na mesa • 3 naipes (♠ ♥ ♣)',
  extraHard: '5 montes na mesa • 4 naipes (♠ ♥ ♣ ♦)',
};

export function DifficultyModal({ gameId, onClose, onStart }: DifficultyModalProps) {
  const { progress, soccerExtraTurnOnHit, toggleSoccerExtraTurn } = useGameStore();
  const game = GAMES_CATALOG.find((g) => g.id === gameId);
  const hasSoccer2pSession = gameId === 'soccer' && hasGameSession(buildSessionKey('soccer', '2p'));

  return (
    <AnimatePresence>
      {game && gameId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:items-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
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
                className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950/60 text-white backdrop-blur-xs active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-2.5 left-4 right-4">
                <span className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${game.badgeColor}`}>
                  {game.subtitle}
                </span>
                <h2 className="mt-0.5 text-lg font-extrabold text-white">
                  {game.title}
                </h2>
              </div>
            </div>

            <div className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Escolha a dificuldade para continuar sua progressão.
              </p>

              <div className="mt-3 flex flex-col gap-2">
                {game.availableDifficulties.map((diff) => {
                  const record = progress[gameId][diff];
                  const meta = DIFF_META[diff];
                  const subtitle =
                    gameId === 'arrows'
                      ? ARROWS_DIFF_SUBTITLES[diff]
                      : gameId === 'battleship'
                        ? BATTLESHIP_DIFF_SUBTITLES[diff]
                        : gameId === 'spider'
                          ? SPIDER_DIFF_SUBTITLES[diff]
                          : meta.subtitle;
                  const inProgress = hasGameSession(buildSessionKey(gameId, diff));

                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        audioEngine.playTap();
                        onStart(gameId, diff, '1p');
                      }}
                      className={`flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-left transition-all active:scale-[0.98] dark:border-slate-800 dark:bg-slate-950/60 ${meta.ring}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs dark:bg-slate-900">
                          {meta.icon}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {getDifficultyLabelForGame(gameId, diff)}
                            </span>
                            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                              Nível {record.level}
                            </span>
                            {inProgress && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                <Play className="h-2.5 w-2.5 fill-current" />
                                Em andamento
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>{record.stars}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Opções extras exclusivas do Futebol de Botão 3x3 */}
              {gameId === 'soccer' && (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playTap();
                      onStart('soccer', 'normal', '2p');
                    }}
                    className="flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-white shadow-md active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2.5">
                      <Users className="h-5 w-5" />
                      <div className="text-left">
                        <div className="flex items-center gap-1.5 text-sm font-extrabold">
                          <span>Modo 2P Local (Pass-and-Play)</span>
                          {hasSoccer2pSession && (
                            <span className="rounded-md bg-white/25 px-1.5 py-0.5 text-[10px] font-bold">
                              Em andamento
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-emerald-100">
                          Desafie um amigo no mesmo celular até 3 gols
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold">{hasSoccer2pSession ? 'Continuar →' : 'Jogar →'}</span>
                  </button>

                  <label className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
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
