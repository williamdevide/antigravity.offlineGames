import { AnimatePresence, motion } from 'framer-motion';
import type { LudoColor, LudoPieceStyle } from './engine';

interface LudoPieceSvgProps {
  styleType: LudoPieceStyle;
  fill: string;
  ring: string;
  px: number;
  py: number;
  isAnimating?: boolean;
  canClick?: boolean;
}

/**
 * Arte vetorial nítida das peças temáticas do Ludo (Humano, Carro, Avião, Bicicleta)
 * renderizada dentro da grade SVG 15x15.
 */
export function LudoPieceSvg({
  styleType,
  fill,
  ring,
  px,
  py,
  isAnimating = false,
  canClick = false,
}: LudoPieceSvgProps) {
  const scale = isAnimating ? 1.24 : canClick ? 1.12 : 1;

  return (
    <g
      data-ludo-piece-style={styleType}
      transform={`translate(${px}, ${py}) scale(${scale})`}
      style={{ transition: 'transform 120ms ease-out' }}
    >
      {/* Sombra de contato */}
      <ellipse cx="0" cy="0.33" rx="0.31" ry="0.11" fill="rgba(15, 23, 42, 0.32)" />

      {styleType === 'human' && (
        <g>
          {/* Peão estilo pessoa / coroa */}
          <path
            d="M -0.26,0.28 C -0.26,0.06 -0.14,-0.02 0,-0.02 C 0.14,-0.02 0.26,0.06 0.26,0.28 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.08"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-0.17" r="0.16" fill={fill} stroke="#FFFFFF" strokeWidth="0.075" />
          <circle cx="0" cy="-0.17" r="0.06" fill={ring} opacity="0.8" />
          <path d="M -0.16,0.21 L 0.16,0.21" stroke={ring} strokeWidth="0.06" strokeLinecap="round" />
        </g>
      )}

      {styleType === 'car' && (
        <g>
          {/* Carro esportivo compacto */}
          <rect
            x="-0.33"
            y="-0.14"
            width="0.66"
            height="0.34"
            rx="0.12"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.07"
          />
          <path
            d="M -0.20,-0.14 L -0.11,-0.30 L 0.13,-0.30 L 0.22,-0.14 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.065"
            strokeLinejoin="round"
          />
          <path
            d="M -0.15,-0.15 L -0.08,-0.25 L 0.10,-0.25 L 0.17,-0.15 Z"
            fill="#E0F2FE"
          />
          <circle cx="-0.19" cy="0.22" r="0.10" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.04" />
          <circle cx="0.19" cy="0.22" r="0.10" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.04" />
          <circle cx="-0.19" cy="0.22" r="0.035" fill="#CBD5E1" />
          <circle cx="0.19" cy="0.22" r="0.035" fill="#CBD5E1" />
        </g>
      )}

      {styleType === 'plane' && (
        <g>
          {/* Avião com asas delta e cabine */}
          <path
            d="M 0,-0.38 L 0.11,-0.11 L 0.38,0.08 L 0.38,0.18 L 0.10,0.09 L 0.08,0.26 L 0.20,0.34 L 0.20,0.40 L 0,0.33 L -0.20,0.40 L -0.20,0.34 L -0.08,0.26 L -0.10,0.09 L -0.38,0.18 L -0.38,0.08 L -0.11,-0.11 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.07"
            strokeLinejoin="round"
          />
          <ellipse cx="0" cy="-0.14" rx="0.055" ry="0.12" fill="#E0F2FE" />
          <line x1="0" y1="0.02" x2="0" y2="0.25" stroke={ring} strokeWidth="0.055" strokeLinecap="round" />
        </g>
      )}

      {styleType === 'bike' && (
        <g>
          {/* Bicicleta estilizada de alto contraste */}
          <circle cx="-0.22" cy="0.16" r="0.15" fill="#FFFFFF" stroke={ring} strokeWidth="0.07" />
          <circle cx="0.22" cy="0.16" r="0.15" fill="#FFFFFF" stroke={ring} strokeWidth="0.07" />
          <circle cx="-0.22" cy="0.16" r="0.045" fill={fill} />
          <circle cx="0.22" cy="0.16" r="0.045" fill={fill} />
          <path
            d="M -0.22,0.16 L -0.04,-0.12 L 0.16,-0.12 L 0.01,0.16 Z M 0.14,-0.22 L 0.22,0.16 M -0.08,-0.18 L 0.02,-0.18"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M -0.22,0.16 L -0.04,-0.12 L 0.16,-0.12 L 0.01,0.16 Z M 0.14,-0.22 L 0.22,0.16 M -0.08,-0.18 L 0.02,-0.18"
            fill="none"
            stroke={fill}
            strokeWidth="0.065"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const LUDO_COLOR_ACCENTS: Record<LudoColor, { bg: string; label: string; badge: string }> = {
  red: { bg: 'border-rose-500 bg-rose-950/85', label: 'Vermelho (Você)', badge: 'bg-rose-500 text-white' },
  green: { bg: 'border-emerald-500 bg-emerald-950/85', label: 'Verde', badge: 'bg-emerald-500 text-white' },
  yellow: { bg: 'border-amber-400 bg-amber-950/85', label: 'Amarelo', badge: 'bg-amber-400 text-slate-950' },
  blue: { bg: 'border-sky-500 bg-sky-950/85', label: 'Azul', badge: 'bg-sky-500 text-white' },
};

interface LudoDieFaceProps {
  value: number;
  size?: 'sm' | 'lg';
}

export function LudoDieFace({ value, size = 'sm' }: LudoDieFaceProps) {
  const safeVal = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_LAYOUTS[safeVal] ?? PIP_LAYOUTS[1];

  return (
    <span
      aria-label={`Dado ${safeVal}`}
      className={`grid grid-cols-3 grid-rows-3 place-items-center border border-slate-300 bg-gradient-to-br from-white via-[#FAF5ED] to-[#E2D9C8] shadow-md ${
        size === 'lg'
          ? 'h-14 w-14 rounded-2xl border-b-[5px] border-b-slate-400 p-2.5 gap-1'
          : 'h-7 w-7 rounded-lg border-b-[3px] border-b-slate-400 p-1 gap-[1.5px]'
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = pips.includes(idx);
        return (
          <span
            key={idx}
            className={`rounded-full ${size === 'lg' ? 'h-2.5 w-2.5' : 'h-1 w-1'} ${
              active
                ? safeVal === 1 || safeVal === 6
                  ? 'bg-rose-600'
                  : 'bg-slate-900'
                : 'opacity-0'
            }`}
          />
        );
      })}
    </span>
  );
}

interface LudoDiceOverlayProps {
  visible: boolean;
  rolling: boolean;
  value: number;
  activeColor: LudoColor;
}

/**
 * Palco animado do dado rolando no centro do tabuleiro do Ludo.
 */
export function LudoDiceOverlay({
  visible,
  rolling,
  value,
  activeColor,
}: LudoDiceOverlayProps) {
  const accent = LUDO_COLOR_ACCENTS[activeColor];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          data-ludo-dice-stage="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/25 backdrop-blur-[1px]"
        >
          <div className={`flex flex-col items-center rounded-3xl border-2 px-6 py-4 shadow-2xl ${accent.bg}`}>
            <motion.div
              animate={
                rolling
                  ? {
                      y: [0, -24, 4, -12, 0],
                      rotate: [0, 150, 290, 405, 360],
                      scale: [0.85, 1.18, 0.94, 1.08, 1],
                    }
                  : {
                      y: [0, -4, 0],
                      rotate: 0,
                      scale: [1.16, 0.96, 1],
                    }
              }
              transition={{ duration: rolling ? 0.48 : 0.25, ease: 'easeOut' }}
            >
              <LudoDieFace value={value} size="lg" />
            </motion.div>

            <motion.span
              animate={
                rolling
                  ? { scaleX: [0.8, 0.5, 1], opacity: [0.4, 0.2, 0.6] }
                  : { scaleX: 1, opacity: 0.6 }
              }
              className="mt-2 h-2 w-12 rounded-full bg-black/70 blur-[2px]"
            />

            {!rolling && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-2 rounded-full px-3 py-0.5 text-xs font-black uppercase shadow-xs ${
                  value === 6 ? 'bg-[#FFE600] text-slate-950' : accent.badge
                }`}
              >
                {value === 6 ? 'Tirou 6! (+1 jogada)' : `Tirou ${value}`}
              </motion.span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
