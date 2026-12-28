import { audioEngine } from '../../utils/audio';
import { triggerHaptic } from '../../utils/haptics';

/** Padrões de vibração prontos para todos os jogos (ms). */
export const HAPTIC_PRESETS = {
  tap: 8,
  select: 12,
  combo: [14, 28, 18],
  error: [24, 40, 24],
  victory: [16, 40, 20, 40, 28],
  drop: 14,
} as const satisfies Record<string, number | readonly number[]>;

export type FeelKind = keyof typeof HAPTIC_PRESETS;

const FEEL_SOUNDS: Record<FeelKind, () => void> = {
  tap: () => audioEngine.playTap(),
  select: () => audioEngine.playTap(),
  combo: () => audioEngine.playSequenceComplete(),
  error: () => audioEngine.playError(),
  victory: () => audioEngine.playVictory(),
  drop: () => audioEngine.playCardPlace(),
};

/** Combina háptico + som do `audioEngine`; nunca lança (seguro em Node/SSR). */
export function playFeel(kind: FeelKind): void {
  try {
    const pattern = HAPTIC_PRESETS[kind];
    triggerHaptic(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // háptico indisponível
  }
  try {
    FEEL_SOUNDS[kind]();
  } catch {
    // áudio indisponível (Node/SSR/autoplay bloqueado)
  }
}

export type MasteryTierId = 'none' | 'bronze' | 'silver' | 'gold' | 'legend';

export interface GameMasteryTier {
  tier: MasteryTierId;
  label: string;
  nextTarget: number | null;
  colorClass: string;
}

const MASTERY_STEPS: readonly (Omit<GameMasteryTier, 'nextTarget'> & { min: number })[] = [
  { tier: 'none', label: 'Sem selo', min: 0, colorClass: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  { tier: 'bronze', label: 'Bronze', min: 1, colorClass: 'bg-orange-200 text-orange-900 dark:bg-orange-950/70 dark:text-orange-200' },
  { tier: 'silver', label: 'Prata', min: 5, colorClass: 'bg-slate-300 text-slate-900 dark:bg-slate-700 dark:text-slate-100' },
  { tier: 'gold', label: 'Ouro', min: 15, colorClass: 'bg-amber-300 text-amber-950 dark:bg-amber-500/80 dark:text-amber-950' },
  { tier: 'legend', label: 'Lendário', min: 30, colorClass: 'bg-violet-600 text-white dark:bg-violet-500' },
];

/** Selo de maestria por total de vitórias: 0 / 1+ Bronze / 5+ Prata / 15+ Ouro / 30+ Lendário. */
export function getGameMasteryTier(totalWins: number): GameMasteryTier {
  const wins = Number.isFinite(totalWins) ? Math.max(0, Math.floor(totalWins)) : 0;
  let idx = 0;
  for (let i = 0; i < MASTERY_STEPS.length; i += 1) {
    if (wins >= MASTERY_STEPS[i].min) idx = i;
  }
  const { tier, label, colorClass } = MASTERY_STEPS[idx];
  const next = MASTERY_STEPS[idx + 1];
  return { tier, label, nextTarget: next ? next.min : null, colorClass };
}
