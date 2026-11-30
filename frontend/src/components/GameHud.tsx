import { ChevronLeft, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DIFFICULTY_LABELS, type Difficulty } from '../types/game';
import { useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';

interface GameHudProps {
  title: string;
  levelLabel: string;
  difficulty?: Difficulty;
  difficultyLabelOverride?: string;
  onBack: () => void;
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
  onBack,
  onRestart,
  extraRight,
}: GameHudProps) {
  const { soundEnabled, toggleSound } = useGameStore();

  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/85 px-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          aria-label="Voltar ao menu"
          onClick={() => {
            audioEngine.playTap();
            onBack();
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {title}
            </h1>
            {difficulty && (
              <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${DIFF_BADGE[difficulty]}`}>
                {difficultyLabelOverride ?? DIFFICULTY_LABELS[difficulty]}
              </span>
            )}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {levelLabel}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {extraRight}
        <button
          type="button"
          aria-label={soundEnabled ? 'Silenciar áudio' : 'Ativar áudio'}
          onClick={() => {
            toggleSound();
            audioEngine.playTap();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
        </button>

        <button
          type="button"
          aria-label="Reiniciar partida"
          onClick={() => {
            audioEngine.playTap();
            onRestart();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
