import { AnimatePresence, motion } from 'framer-motion';
import type { BackgammonPlayer } from './engine';

interface BackgammonCheckerProps {
  owner: BackgammonPlayer;
  countLabel?: number;
  isMovable?: boolean;
  isSelected?: boolean;
  isFloating?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const CHECKER_SIZE_CLASSES = {
  sm: 'h-3.5 w-3.5 text-xs',
  md: 'h-6 w-6 sm:h-7 sm:w-7 text-xs',
  lg: 'h-8 w-8 text-[13px]',
} as const;

/**
 * Peça de gamão torneada com anéis concêntricos, brilho especular
 * e sombra de relevo (marfim/madrepérola para 'w', ébano/bronze para 'b').
 */
export function BackgammonChecker({
  owner,
  countLabel,
  isMovable = false,
  isSelected = false,
  isFloating = false,
  size = 'md',
}: BackgammonCheckerProps) {
  const isWhite = owner === 'w';

  const outerBackground = isWhite
    ? 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #FAF0DC 46%, #DFC8A2 82%, #B58D54 100%)'
    : 'radial-gradient(circle at 32% 28%, #475569 0%, #1E293B 42%, #0F172A 80%, #020617 100%)';

  const innerRingBorder = isWhite ? 'rgba(180, 125, 58, 0.42)' : 'rgba(217, 169, 98, 0.36)';
  const centerGrooveBg = isWhite
    ? 'radial-gradient(circle at 60% 65%, #FFFDF8 0%, #EFE0C4 70%, #D9BC8C 100%)'
    : 'radial-gradient(circle at 60% 65%, #334155 0%, #111827 72%, #020617 100%)';

  return (
    <span
      style={{
        background: outerBackground,
        boxShadow: isFloating
          ? '0 10px 18px rgba(2, 6, 23, 0.6), inset 0 1px 1.5px rgba(255,255,255,0.45)'
          : '0 2.5px 4px rgba(15, 23, 42, 0.5), inset 0 1px 1px rgba(255,255,255,0.35)',
        transform: isSelected ? 'translateY(-2px) scale(1.1)' : undefined,
      }}
      className={`relative flex shrink-0 items-center justify-center rounded-full border transition-transform duration-150 select-none ${
        CHECKER_SIZE_CLASSES[size]
      } ${
        isWhite ? 'border-[#8B5E2B] text-[#3B2312]' : 'border-[#090D16] text-[#FDE68A]'
      } ${
        isSelected
          ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#5C2D12]'
          : isMovable
            ? 'ring-2 ring-[#FFE600] shadow-[0_0_8px_rgba(255,230,0,0.65)]'
            : ''
      }`}
    >
      {/* Sulco concêntrico interno esculpido no torno */}
      <span
        style={{
          borderColor: innerRingBorder,
          background: centerGrooveBg,
        }}
        className="pointer-events-none absolute inset-[16%] rounded-full border shadow-inner"
      />
      {/* Reflexo especular superior em meia-lua */}
      <span className="pointer-events-none absolute top-[10%] left-[18%] h-[22%] w-[46%] rounded-full bg-white/35 blur-[0.4px]" />
      {countLabel !== undefined && countLabel > 1 && (
        <span className="relative z-10 font-black leading-none drop-shadow-xs">
          {countLabel}
        </span>
      )}
    </span>
  );
}

// Matriz 3x3 padrão de pontinhos (pips) para faces 1..6
const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface BackgammonDieProps {
  value: number;
  tone?: BackgammonPlayer;
  used?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const DIE_SIZE_CLASSES = {
  sm: 'h-6 w-6 rounded-md p-1 gap-[1.5px] border-b-[3px]',
  md: 'h-9 w-9 rounded-lg p-1.5 gap-[2px] border-b-4',
  lg: 'h-12 w-12 rounded-xl p-2 gap-[2.5px] border-b-[5px]',
} as const;

const PIP_DOT_CLASSES = {
  sm: 'h-1 w-1',
  md: 'h-1.5 w-1.5',
  lg: 'h-2 w-2',
} as const;

/**
 * Dado 3D chanfrado com pintas (pips) autênticas de 1 a 6.
 */
export function BackgammonDie({
  value,
  tone = 'w',
  used = false,
  size = 'sm',
  className = '',
}: BackgammonDieProps) {
  const safeVal = Math.max(1, Math.min(6, Math.round(value)));
  const activePips = PIP_LAYOUTS[safeVal] ?? PIP_LAYOUTS[1];
  const isWhite = tone === 'w';

  return (
    <span
      aria-label={`Dado ${safeVal}${used ? ' usado' : ''}`}
      className={`relative grid grid-cols-3 grid-rows-3 place-items-center border transition-opacity duration-200 ${
        DIE_SIZE_CLASSES[size]
      } ${
        isWhite
          ? 'border-[#D6C3A5] border-b-[#B59B74] bg-gradient-to-br from-[#FFFDF9] via-[#FAF0DF] to-[#E9D7BA] shadow-md'
          : 'border-[#475569] border-b-[#020617] bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#0F172A] shadow-md'
      } ${used ? 'opacity-35 grayscale' : ''} ${className}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = activePips.includes(idx);
        return (
          <span
            key={idx}
            className={`rounded-full ${PIP_DOT_CLASSES[size]} ${
              active
                ? isWhite
                  ? safeVal === 1
                    ? 'bg-[#9A3412] shadow-inner'
                    : 'bg-[#29170B] shadow-inner'
                  : safeVal === 1
                    ? 'bg-[#F59E0B] shadow-[0_0_4px_rgba(245,158,11,0.7)]'
                    : 'bg-[#FDE68A]'
                : 'opacity-0'
            }`}
          />
        );
      })}
    </span>
  );
}

interface DiceRollStageProps {
  visible: boolean;
  rolling: boolean;
  displayDice: [number, number];
  turn: BackgammonPlayer;
  isDoubles: boolean;
}

/**
 * Palco animado sobre o tabuleiro mostrando os dados quicando, girando
 * e assentando no feltro/madeira antes da jogada.
 */
export function DiceRollStage({
  visible,
  rolling,
  displayDice,
  turn,
  isDoubles,
}: DiceRollStageProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          data-backgammon-dice-stage="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/20 backdrop-blur-[1px]"
        >
          <div className="flex items-center gap-5 rounded-3xl border border-amber-300/35 bg-[#2A1205]/85 px-6 py-4 shadow-2xl">
            {displayDice.map((val, idx) => (
              <div key={idx} className="relative flex flex-col items-center">
                <motion.div
                  animate={
                    rolling
                      ? {
                          x: idx === 0 ? [-28, 12, -8, 4, 0] : [26, -10, 8, -4, 0],
                          y: [0, -26, 4, -14, 0, -5, 0],
                          rotate: idx === 0 ? [0, 145, 290, 395, 360] : [0, -155, -280, -380, -360],
                          scale: [0.82, 1.18, 0.94, 1.08, 1],
                        }
                      : {
                          x: 0,
                          y: [0, -4, 0],
                          rotate: idx === 0 ? -5 : 6,
                          scale: [1.14, 0.95, 1],
                        }
                  }
                  transition={{
                    duration: rolling ? 0.54 : 0.28,
                    ease: 'easeOut',
                  }}
                >
                  <BackgammonDie value={val} tone={turn} size="lg" />
                </motion.div>
                <motion.span
                  animate={
                    rolling
                      ? { scaleX: [0.7, 0.5, 1.05, 0.75, 1], opacity: [0.3, 0.2, 0.55, 0.35, 0.6] }
                      : { scaleX: 1, opacity: 0.6 }
                  }
                  transition={{ duration: rolling ? 0.54 : 0.25 }}
                  className="mt-1.5 h-2 w-10 rounded-full bg-black/70 blur-[2px]"
                />
              </div>
            ))}
          </div>

          {!rolling && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`mt-2 rounded-full px-3.5 py-1 text-[13px] font-black tracking-wide uppercase shadow-lg sm:text-sm ${
                isDoubles
                  ? 'bg-[#FFE600] text-[#29170B]'
                  : 'bg-[#1E293B]/95 text-amber-100 ring-1 ring-amber-300/40'
              }`}
            >
              {isDoubles
                ? `Dupla de ${displayDice[0]}! (4 lances)`
                : `Dados: ${displayDice[0]} e ${displayDice[1]}`}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
