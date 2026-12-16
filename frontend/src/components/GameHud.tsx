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
  easy: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  normal: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  hard: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  extraHard: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300',
};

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
    <header className="flex h-14 shrink-0 items-center justify-between gap-1 border-b border-slate-200/70 bg-white/90 px-2 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/90 sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <button
          type="button"
          aria-label="Voltar ao menu"
          onClick={() => {
            audioEngine.playTap();
            onBack();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4C5B6] bg-[#FAF6F1] text-[#2C2420] active:scale-95 dark:border-[#2E3445] dark:bg-[#1E222D] dark:text-[#F0F4F8]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h1 className="truncate text-sm font-black text-[#2C2420] dark:text-white sm:text-base">
              {title}
            </h1>
            {difficulty && (
              <span
                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${DIFF_BADGE[difficulty]}`}
              >
                {difficultyLabelOverride ?? DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <p className="truncate text-xs font-bold text-[#5F524C] dark:text-slate-300">
            {levelLabel}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {extraRight}
        <button
          type="button"
          aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
          onClick={() => {
            toggleSound();
            audioEngine.playTap();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4C5B6] bg-[#FAF6F1] text-[#2C2420] active:scale-95 dark:border-[#2E3445] dark:bg-[#1E222D] dark:text-[#F0F4F8]"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-400" />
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-300 bg-indigo-50 text-indigo-700 active:scale-95 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-300 bg-rose-50 text-rose-600 active:scale-95 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400"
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
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4C5B6] bg-[#FAF6F1] text-[#2C2420] active:scale-95 dark:border-[#2E3445] dark:bg-[#1E222D] dark:text-[#F0F4F8]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
