import { useEffect } from 'react';
import { Hand, Lightbulb } from 'lucide-react';
import type { GameId } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { audioEngine } from '../../utils/audio';
import { triggerHaptic } from '../../utils/haptics';
import { getGamePlugin } from '../registry';

interface CoachMarkOverlayProps {
  gameId: GameId;
}

/**
 * Tutorial automático de 1ª partida: exibido uma única vez por jogo,
 * lendo `plugin.coachTip` e persistindo `coachSeen` em gamePrefs.
 */
export function CoachMarkOverlay({ gameId }: CoachMarkOverlayProps) {
  const seen = useGameStore((s) => s.getGamePref(gameId, 'coachSeen', false));
  const setGamePref = useGameStore((s) => s.setGamePref);

  const dismiss = () => {
    audioEngine.playTap();
    triggerHaptic(12);
    setGamePref(gameId, 'coachSeen', true);
  };

  useEffect(() => {
    if (seen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGamePref(gameId, 'coachSeen', true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [seen, gameId, setGamePref]);

  if (seen) return null;

  const plugin = getGamePlugin(gameId);
  const { headline, steps, gestureHint } = plugin.coachTip;

  return (
    <div
      data-coach-mark="true"
      role="dialog"
      aria-modal="true"
      aria-label={`Dica rápida de ${plugin.metadata.title}`}
      className="absolute inset-0 z-40 flex items-end justify-center bg-slate-950/45 p-4 pb-safe backdrop-blur-xs sm:items-center"
    >
      <div className="milkfed-card w-full max-w-sm rounded-3xl border p-4 shadow-xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B00] px-3 py-1 text-xs font-black text-white uppercase">
          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          Dica Rápida • 1ª Partida
        </span>
        <h2 className="milkfed-text-primary mt-2.5 text-xl font-black tracking-tight">{headline}</h2>
        <ol className="mt-2.5 space-y-2">
          {steps.map((step, idx) => (
            <li key={step} className="flex items-start gap-2.5 text-base font-semibold leading-snug">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-black text-white dark:bg-[#FFE600] dark:text-slate-950">
                {idx + 1}
              </span>
              <span className="milkfed-text-primary">{step}</span>
            </li>
          ))}
        </ol>
        <p className="milkfed-muted mt-3 flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold">
          <Hand className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{gestureHint}</span>
        </p>
        <button
          type="button"
          data-coach-dismiss-btn="true"
          onClick={dismiss}
          className="arcade-btn-3d mt-3.5 flex min-h-[52px] w-full items-center justify-center rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-5 py-3 text-base font-black text-white shadow-sm"
        >
          Entendi, vamos jogar!
        </button>
      </div>
    </div>
  );
}
