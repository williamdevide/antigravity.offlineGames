import { AnimatePresence, motion } from 'framer-motion';
import type { LudoColor, LudoPieceStyle } from './engine';

interface LudoPieceSvgProps {
  styleType: LudoPieceStyle;
  fill: string;
  ring: string;
  px: number;
  py: number;
  sizeScale?: number;
  isAnimating?: boolean;
  canClick?: boolean;
  stackCount?: number;
  showShield?: boolean;
}

/**
 * Arte vetorial nítida das peças temáticas do Ludo (Humano, Carro, Avião, Bicicleta)
 * dimensionada para preencher ~85% de uma célula 1x1 quando `sizeScale = 1`.
 * Suporta selo de pilha (×N) e escudo protetor (🛡️) quando há 2+ peças iguais.
 */
export function LudoPieceSvg({
  styleType,
  fill,
  ring,
  px,
  py,
  sizeScale = 1,
  isAnimating = false,
  canClick = false,
  stackCount = 1,
  showShield = false,
}: LudoPieceSvgProps) {
  const interactiveScale = isAnimating ? 1.2 : canClick ? 1.09 : 1;
  const finalScale = sizeScale * interactiveScale;

  return (
    <g
      data-ludo-piece-style={styleType}
      transform={`translate(${px}, ${py}) scale(${finalScale})`}
      style={{ transition: 'transform 130ms ease-out' }}
    >
      {/* Sombra de contato marcante */}
      <ellipse cx="0" cy="0.39" rx="0.39" ry="0.13" fill="rgba(15, 23, 42, 0.34)" />

      {styleType === 'human' && (
        <g>
          {/* Peão estilo pessoa / coroa preenchendo bem o bloco */}
          <path
            d="M -0.36,0.36 C -0.36,0.06 -0.20,-0.04 0,-0.04 C 0.20,-0.04 0.36,0.06 0.36,0.36 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.095"
            strokeLinejoin="round"
          />
          <path
            d="M -0.24,0.26 L 0.24,0.26"
            stroke={ring}
            strokeWidth="0.075"
            strokeLinecap="round"
          />
          <circle cx="0" cy="-0.22" r="0.21" fill={fill} stroke="#FFFFFF" strokeWidth="0.09" />
          <circle cx="-0.06" cy="-0.26" r="0.06" fill="rgba(255,255,255,0.45)" />
          <circle cx="0" cy="-0.21" r="0.075" fill={ring} opacity="0.88" />
        </g>
      )}

      {styleType === 'car' && (
        <g>
          {/* Carro esportivo robusto */}
          <rect
            x="-0.43"
            y="-0.15"
            width="0.86"
            height="0.43"
            rx="0.15"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.085"
          />
          <path
            d="M -0.27,-0.15 L -0.15,-0.38 L 0.17,-0.38 L 0.29,-0.15 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.08"
            strokeLinejoin="round"
          />
          <path
            d="M -0.20,-0.16 L -0.11,-0.31 L 0.13,-0.31 L 0.22,-0.16 Z"
            fill="#E0F2FE"
          />
          {/* Farol e faixa esportiva */}
          <line x1="-0.30" y1="0.06" x2="0.30" y2="0.06" stroke={ring} strokeWidth="0.065" strokeLinecap="round" />
          <circle cx="-0.24" cy="0.29" r="0.125" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.05" />
          <circle cx="0.24" cy="0.29" r="0.125" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.05" />
          <circle cx="-0.24" cy="0.29" r="0.045" fill="#E2E8F0" />
          <circle cx="0.24" cy="0.29" r="0.045" fill="#E2E8F0" />
        </g>
      )}

      {styleType === 'plane' && (
        <g>
          {/* Avião a jato com asas delta largas */}
          <path
            d="M 0,-0.44 L 0.13,-0.13 L 0.44,0.09 L 0.44,0.22 L 0.12,0.11 L 0.10,0.31 L 0.25,0.40 L 0.25,0.45 L 0,0.38 L -0.25,0.45 L -0.25,0.40 L -0.10,0.31 L -0.12,0.11 L -0.44,0.22 L -0.44,0.09 L -0.13,-0.13 Z"
            fill={fill}
            stroke="#FFFFFF"
            strokeWidth="0.08"
            strokeLinejoin="round"
          />
          <ellipse cx="0" cy="-0.17" rx="0.075" ry="0.145" fill="#E0F2FE" />
          <line x1="0" y1="0.03" x2="0" y2="0.31" stroke={ring} strokeWidth="0.07" strokeLinecap="round" />
        </g>
      )}

      {styleType === 'bike' && (
        <g>
          {/* Bicicleta robusta de alto contraste */}
          <circle cx="-0.26" cy="0.21" r="0.185" fill="#FFFFFF" stroke={ring} strokeWidth="0.085" />
          <circle cx="0.26" cy="0.21" r="0.185" fill="#FFFFFF" stroke={ring} strokeWidth="0.085" />
          <circle cx="-0.26" cy="0.21" r="0.06" fill={fill} />
          <circle cx="0.26" cy="0.21" r="0.06" fill={fill} />
          <path
            d="M -0.26,0.21 L -0.05,-0.16 L 0.20,-0.16 L 0.01,0.21 Z M 0.17,-0.28 L 0.26,0.21 M -0.10,-0.23 L 0.03,-0.23"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M -0.26,0.21 L -0.05,-0.16 L 0.20,-0.16 L 0.01,0.21 Z M 0.17,-0.28 L 0.26,0.21 M -0.10,-0.23 L 0.03,-0.23"
            fill="none"
            stroke={fill}
            strokeWidth="0.085"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Escudo vetorial quando 2+ peças iguais estão protegidas juntas na pista */}
      {showShield && (
        <g data-ludo-shield="true" transform="translate(-0.33, -0.32)">
          <path
            d="M 0,-0.16 L 0.15,-0.10 L 0.13,0.06 C 0.11,0.14 0,0.20 0,0.20 C 0,0.20 -0.11,0.14 -0.13,0.06 L -0.15,-0.10 Z"
            fill="#FACC15"
            stroke="#0F172A"
            strokeWidth="0.045"
            strokeLinejoin="round"
          />
          <path
            d="M -0.05,0.01 L -0.01,0.06 L 0.07,-0.04"
            fill="none"
            stroke="#0F172A"
            strokeWidth="0.045"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Selo de contagem quando várias peças iguais dividem a mesma casa */}
      {stackCount > 1 && (
        <g data-ludo-stack-badge={stackCount} transform="translate(0.32, -0.31)">
          <circle cx="0" cy="0" r="0.19" fill="#0F172A" stroke="#FFFFFF" strokeWidth="0.045" />
          <text
            x="0"
            y="0.065"
            textAnchor="middle"
            fontSize="0.21"
            fontWeight="900"
            fill="#FFE600"
          >
            {stackCount}
          </text>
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

const LUDO_COLOR_ACCENTS: Record<LudoColor, { bg: string; badge: string }> = {
  red: { bg: 'border-rose-500 bg-rose-950/85', badge: 'bg-rose-500 text-white' },
  green: { bg: 'border-emerald-500 bg-emerald-950/85', badge: 'bg-emerald-500 text-white' },
  yellow: { bg: 'border-amber-400 bg-amber-950/85', badge: 'bg-amber-400 text-slate-950' },
  blue: { bg: 'border-sky-500 bg-sky-950/85', badge: 'bg-sky-500 text-white' },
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

  const badgeText =
    value === 6
      ? 'Tirou 6! (+1 jogada)'
      : value === 1
        ? 'Tirou 1! (Sai do castelo)'
        : `Tirou ${value}`;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          data-ludo-dice-stage="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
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
              transition={{ duration: rolling ? 0.42 : 0.22, ease: 'easeOut' }}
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
                  value === 6
                    ? 'bg-[#FFE600] text-slate-950'
                    : value === 1
                      ? 'bg-emerald-400 text-slate-950'
                      : accent.badge
                }`}
              >
                {badgeText}
              </motion.span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
