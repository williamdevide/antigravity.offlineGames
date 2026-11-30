import { motion } from 'framer-motion';
import {
  Moon,
  Play,
  Star,
  Sun,
  Trophy,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAMES_CATALOG, type GameId } from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';
import { hasAnySessionForGame } from '../utils/sessionStorage';

interface HubScreenProps {
  onSelectGame: (gameId: GameId) => void;
}

export function HubScreen({ onSelectGame }: HubScreenProps) {
  const { theme, toggleTheme, soundEnabled, toggleSound, hapticsEnabled, toggleHaptics, progress } =
    useGameStore();

  const totalStars = Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.stars +
      gameDiffs.normal.stars +
      gameDiffs.hard.stars +
      (gameDiffs.extraHard?.stars ?? 0),
    0,
  );

  const totalWins = Object.values(progress).reduce(
    (sum, gameDiffs) =>
      sum +
      gameDiffs.easy.wins +
      gameDiffs.normal.wins +
      gameDiffs.hard.wins +
      (gameDiffs.extraHard?.wins ?? 0),
    0,
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-slate-50 px-3.5 pt-2.5 pb-3 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Header do Hub */}
      <header className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between py-1">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-500 text-white shadow-md">
            <Trophy className="h-4.5 w-4.5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight leading-none">
              Offline Arcade
            </h1>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Suíte Mobile 60fps • 100% Offline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
            onClick={() => {
              toggleSound();
              audioEngine.playTap();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
          </button>

          <button
            type="button"
            aria-label={hapticsEnabled ? 'Desativar vibração' : 'Ativar vibração'}
            onClick={() => {
              toggleHaptics();
              audioEngine.playTap();
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-xs active:scale-95 ${
              hapticsEnabled
                ? 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                : 'border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600'
            }`}
          >
            <Vibrate className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label={theme === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'}
            onClick={() => {
              toggleTheme();
              audioEngine.playTap();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Banner de Progresso Resumido */}
      <div className="mx-auto mt-2 flex w-full max-w-md shrink-0 items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {totalStars} Estrelas
          </span>
        </div>
        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="font-bold text-slate-800 dark:text-slate-100">{totalWins}</span> Vitórias
        </div>
        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
          PWA PRONTO
        </span>
      </div>

      {/* Grid 2x2 Full-Bleed Poster Cards */}
      <main className="mx-auto mt-2.5 grid min-h-0 w-full max-w-md flex-1 grid-cols-2 grid-rows-2 gap-2.5">
        {GAMES_CATALOG.map((game, index) => {
          const gameProgress = progress[game.id];
          const maxLevel = Math.max(
            gameProgress.easy.level,
            gameProgress.normal.level,
            gameProgress.hard.level,
            gameProgress.extraHard?.level ?? 1,
          );
          const gameStars =
            gameProgress.easy.stars +
            gameProgress.normal.stars +
            gameProgress.hard.stars +
            (gameProgress.extraHard?.stars ?? 0);
          const hasSavedMatch = hasAnySessionForGame(game.id);

          return (
            <motion.button
              key={game.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.22 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                audioEngine.playTap();
                onSelectGame(game.id);
              }}
              className="arcade-card-shadow group relative flex min-h-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/60 bg-slate-900 p-3 text-left ring-1 ring-slate-200/80 dark:border-slate-700/60 dark:ring-slate-800"
            >
              {/* Capa ocupando 100% do card */}
              <img
                src={game.coverUrl}
                alt={`Capa do jogo ${game.title}`}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Gradiente superior discreto + gradiente inferior rico para legibilidade */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-950/55 via-slate-950/15 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent" />

              {/* Topo: Subtítulo ou Status "Em andamento" + Estrelas em Glassmorphism */}
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                {hasSavedMatch ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm backdrop-blur-xs">
                    <Play className="h-2.5 w-2.5 fill-white" />
                    <span>Em andamento</span>
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-950/55 px-2 py-0.5 text-[10px] font-bold text-white/95 backdrop-blur-xs">
                    {game.subtitle}
                  </span>
                )}

                <div className="flex shrink-0 items-center gap-1 rounded-full bg-slate-950/60 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  <span>{gameStars}</span>
                </div>
              </div>

              {/* Base: Título branco nítido, Nível e CTA */}
              <div className="relative z-10">
                <h2 className="text-base font-extrabold leading-tight text-white drop-shadow-xs">
                  {game.title}
                </h2>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-white/85">
                    Nível {maxLevel}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-xs ${
                      hasSavedMatch
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/95 text-slate-900'
                    }`}
                  >
                    {hasSavedMatch ? 'Continuar →' : 'Jogar →'}
                  </span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </main>
    </div>
  );
}
