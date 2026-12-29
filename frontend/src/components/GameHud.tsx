import { ChevronLeft, Flag, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_LABELS, type Difficulty } from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';

interface GameHudProps {
  title: string;
  levelLabel: string;
  difficulty?: Difficulty;
  difficultyLabelOverride?: string;
  paused?: boolean;
  showMatchControls?: boolean;
  onBack: () => void;
  onPause?: () => void;
  onSurrender?: () => void;
  onRestart: () => void;
  extraRight?: React.ReactNode;
}

const DIFF_BADGE: Record<Difficulty, string> = {
  easy: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  normal: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  hard: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  extraHard: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300',
};

const TACTILE_HUD_BTN =
  'milkfed-elevated milkfed-text-primary flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl border border-b-2 shadow-xs transition-transform active:translate-y-0.5 active:scale-95';

export function GameHud({
  title,
  levelLabel,
  difficulty,
  difficultyLabelOverride,
  paused = false,
  showMatchControls,
  onBack,
  onPause,
  onSurrender,
  onRestart,
  extraRight,
}: GameHudProps) {
  const { soundEnabled, toggleSound } = useGameStore();
  const displayControls = showMatchControls ?? Boolean(onPause || onSurrender);

  return (
    <header className="milkfed-card pt-safe flex shrink-0 flex-col gap-1 border-b px-2 pb-2 backdrop-blur-md sm:min-h-14 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-3">
      {/* Linha 1 (mobile) / Linha única (sm+) */}
      <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            aria-label="Voltar ao menu"
            onClick={() => {
              audioEngine.playTap();
              onBack();
            }}
            className={TACTILE_HUD_BTN}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="milkfed-text-primary truncate text-base leading-tight font-black sm:text-lg">
                {title}
              </h1>
              {difficulty && (
                <span
                  className={`hidden shrink-0 rounded-md px-2 py-0.5 text-xs font-black sm:inline-flex ${DIFF_BADGE[difficulty]}`}
                >
                  {difficultyLabelOverride ?? DIFFICULTY_LABELS[difficulty]}
                </span>
              )}
            </div>
            <p className="milkfed-text-secondary hidden truncate text-sm font-bold sm:block">
              {levelLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {extraRight}
          <button
            type="button"
            aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
            onClick={() => {
              toggleSound();
              audioEngine.playTap();
            }}
            className={TACTILE_HUD_BTN}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="milkfed-text-secondary h-4 w-4 opacity-60" />
            )}
          </button>

          {displayControls && onPause && (
            <button
              type="button"
              data-hud-pause-btn="true"
              aria-label={paused ? 'Continuar partida' : 'Pausar partida'}
              onClick={() => {
                audioEngine.playTap();
                onPause();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-indigo-300 border-b-2 border-b-indigo-400 bg-indigo-50 text-indigo-700 shadow-xs transition-transform active:translate-y-0.5 active:scale-95 sm:h-10 sm:w-10 dark:border-indigo-800 dark:border-b-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              {paused ? (
                <Play className="h-4 w-4 fill-current" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          )}

          {displayControls && onSurrender && (
            <button
              type="button"
              data-hud-surrender-btn="true"
              aria-label="Sair da partida"
              onClick={() => {
                audioEngine.playTap();
                onSurrender();
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-rose-300 border-b-2 border-b-rose-400 bg-rose-50 text-rose-600 shadow-xs transition-transform active:translate-y-0.5 active:scale-95 sm:h-10 sm:w-10 dark:border-rose-900/60 dark:border-b-rose-950 dark:bg-rose-950/50 dark:text-rose-400"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            aria-label="Reiniciar partida"
            onClick={() => {
              audioEngine.playTap();
              onRestart();
            }}
            className={TACTILE_HUD_BTN}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Linha 2 (somente mobile < sm): badge + levelLabel legíveis sem truncar */}
      {(difficulty || levelLabel) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-11 sm:hidden">
          {difficulty && (
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-black ${DIFF_BADGE[difficulty]}`}
            >
              {difficultyLabelOverride ?? DIFFICULTY_LABELS[difficulty]}
            </span>
          )}
          <p className="milkfed-text-secondary text-[13px] leading-snug font-bold">
            {levelLabel}
          </p>
        </div>
      )}
    </header>
  );
}
