import { motion } from 'framer-motion';
import { KeyRound, Lock, Snowflake, Sparkles } from 'lucide-react';
import {
  isLayerHidden,
  isTubeComplete,
  SORT_COLORS,
  TUBE_CAPACITY,
  type ColorSortState,
  type TubeSpecialState,
} from './engine';

export interface PourAnimationInfo {
  key: number;
  fromIdx: number;
  toIdx: number;
  fromLeft: number;
  fromTop: number;
  pourLeft: number;
  pourTop: number;
  tubeWidth: number;
  tubeHeight: number;
  targetTopX: number;
  targetTopY: number;
  targetBottomY: number;
  tiltDeg: number;
  colorId: number;
  movedCount: number;
  afterFromTube: number[];
  afterFromSpecial: TubeSpecialState;
}

interface LiquidTubeViewProps {
  tubeIdx: number;
  tube: number[];
  special: TubeSpecialState;
  colorState: ColorSortState;
  completedCount: number;
  selected: boolean;
  isValidDest: boolean;
  isHintTarget: boolean;
  isPouringSource?: boolean;
  isReceiving?: boolean;
  sizePreset: 'lg' | 'md' | 'sm';
  arcOffsetPx?: number;
  onClick?: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}

const SIZE_CLASSES = {
  lg: 'h-40 w-13 sm:h-44 sm:w-14',
  md: 'h-36 w-12 sm:h-40 sm:w-13',
  sm: 'h-32 w-10.5 sm:h-36 sm:w-11.5',
} as const;

export function LiquidTubeView({
  tubeIdx,
  tube,
  special,
  colorState,
  completedCount,
  selected,
  isValidDest,
  isHintTarget,
  isPouringSource = false,
  isReceiving = false,
  sizePreset,
  arcOffsetPx = 0,
  onClick,
  buttonRef,
}: LiquidTubeViewProps) {
  const isCloth = special.clothUnlockAt !== undefined;
  const isFrozen = (special.frozenMovesLeft ?? 0) > 0;
  const isLocked = special.lockedKeyColor !== undefined;
  const isRestricted = special.restrictedColor !== undefined;
  const blocked = isCloth || isFrozen || isLocked;
  const complete = !blocked && isTubeComplete(tube);

  const restrictedMeta =
    special.restrictedColor !== undefined
      ? SORT_COLORS[special.restrictedColor] ?? SORT_COLORS[0]
      : null;
  const keyColorMeta =
    special.lockedKeyColor !== undefined
      ? SORT_COLORS[special.lockedKeyColor] ?? SORT_COLORS[0]
      : null;

  const tubeWidthClass = SIZE_CLASSES[sizePreset];
  const topSlotIdx = tube.length - 1;

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      data-colorsort-tube={tubeIdx}
      data-tube-cloth={isCloth ? 'true' : undefined}
      data-tube-frozen={isFrozen ? 'true' : undefined}
      data-tube-restricted={isRestricted ? 'true' : undefined}
      data-tube-locked={isLocked ? 'true' : undefined}
      onClick={onClick}
      animate={{
        y: (selected ? -16 : 0) + arcOffsetPx,
        scale: isReceiving ? [1, 1.05, 1] : 1,
        opacity: isPouringSource ? 0.16 : 1,
      }}
      transition={
        isReceiving
          ? { duration: 0.45, ease: 'easeOut' }
          : { type: 'spring', stiffness: 420, damping: 24 }
      }
      style={{
        borderColor: isRestricted && restrictedMeta ? restrictedMeta.hex : undefined,
      }}
      className={`group relative flex flex-col justify-end ${tubeWidthClass} overflow-visible select-none`}
    >
      {/* Boca alargada realista do tubo de ensaio */}
      <div
        className={`relative z-20 mx-[-3px] h-2.5 shrink-0 rounded-full border-2 shadow-xs transition-colors ${
          selected
            ? 'border-[#FF6B00] bg-amber-100/95'
            : isValidDest
              ? 'border-emerald-500 bg-emerald-50/95'
              : complete
                ? 'border-amber-400 bg-amber-100/95'
                : 'border-slate-300/95 bg-white/80 dark:border-slate-500 dark:bg-slate-700/85'
        }`}
        style={
          isRestricted && restrictedMeta
            ? { borderColor: restrictedMeta.hex, backgroundColor: `${restrictedMeta.highlight}66` }
            : undefined
        }
      />

      {/* Selo superior quando tubo completo ou restrito */}
      {complete && (
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="pointer-events-none absolute -top-3.5 left-1/2 z-30 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md ring-2 ring-white"
        >
          <Sparkles className="h-3 w-3" />
        </motion.span>
      )}

      {/* Corpo de vidro do tubo */}
      <div
        className={`relative flex min-h-0 w-full flex-1 flex-col-reverse overflow-hidden rounded-b-full border-x-[3.5px] border-b-[4px] p-1 backdrop-blur-xs transition-shadow ${
          selected
            ? 'border-[#FF6B00] bg-white/85 shadow-[0_12px_26px_rgba(255,107,0,0.4)] dark:bg-slate-800/85'
            : isHintTarget
              ? 'border-amber-400 bg-white/80 ring-4 ring-amber-300/65 dark:bg-slate-800/80'
              : isValidDest
                ? 'border-emerald-500 bg-white/80 ring-2 ring-emerald-400/60 dark:bg-slate-800/80'
                : complete
                  ? 'border-amber-400 bg-white/85 shadow-[0_6px_16px_rgba(245,158,11,0.35)] dark:bg-slate-800/85'
                  : 'border-slate-300/95 bg-white/65 shadow-inner dark:border-slate-500 dark:bg-slate-800/65'
        }`}
        style={
          isRestricted && restrictedMeta && !selected
            ? { borderColor: restrictedMeta.hex, boxShadow: `0 0 12px ${restrictedMeta.hex}55` }
            : undefined
        }
      >
        {/* Reflexos especulares curvos do vidro */}
        <div className="pointer-events-none absolute top-1.5 bottom-3 left-1 z-20 w-1 rounded-full bg-white/55" />
        <div className="pointer-events-none absolute top-3 bottom-5 right-1 z-20 w-[2px] rounded-full bg-white/30" />

        {/* Camadas de líquido */}
        {Array.from({ length: TUBE_CAPACITY }).map((_, slotIdx) => {
          const colorId = tube[slotIdx];
          if (colorId === undefined) {
            return <div key={slotIdx} className="h-1/4 w-full" />;
          }

          const hidden = isLayerHidden(colorState, tubeIdx, slotIdx);
          if (hidden) {
            return (
              <div
                key={slotIdx}
                data-mystery-slot={`${tubeIdx}-${slotIdx}`}
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(135deg, #1E293B 0px, #1E293B 5px, #334155 5px, #334155 10px)',
                }}
                className={`relative flex h-1/4 w-full items-center justify-center border-t border-slate-500/50 ${
                  slotIdx === 0 ? 'rounded-b-full' : ''
                }`}
              >
                <span className="text-sm font-black text-amber-300 drop-shadow-xs">?</span>
              </div>
            );
          }

          const meta = SORT_COLORS[colorId] ?? SORT_COLORS[0];
          const isTopLayer = slotIdx === topSlotIdx;
          const sameAbove = !isTopLayer && tube[slotIdx + 1] === colorId;

          return (
            <div
              key={slotIdx}
              style={{
                background: `linear-gradient(90deg, ${meta.deep} 0%, ${meta.hex} 38%, ${meta.highlight} 68%, ${meta.hex} 100%)`,
              }}
              className={`relative h-1/4 w-full transition-all duration-200 ${
                slotIdx === 0 ? 'rounded-b-full' : ''
              } ${!sameAbove && !isTopLayer ? 'border-t border-white/25' : ''}`}
            >
              {/* Menisco ondulado animado apenas na superfície superior do líquido */}
              {isTopLayer && (
                <svg
                  viewBox="0 0 60 12"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute -top-[6px] left-0 z-10 h-[8px] w-full overflow-visible"
                >
                  <motion.path
                    d="M0,6 Q15,3.8 30,6 T60,6 L60,12 L0,12 Z"
                    initial={{ d: 'M0,6 Q15,3.8 30,6 T60,6 L60,12 L0,12 Z' }}
                    animate={
                      selected || isReceiving
                        ? {
                            d: [
                              'M0,6 Q15,1 30,6 T60,6 L60,12 L0,12 Z',
                              'M0,6 Q15,11 30,6 T60,6 L60,12 L0,12 Z',
                              'M0,6 Q15,1 30,6 T60,6 L60,12 L0,12 Z',
                            ],
                          }
                        : {
                            d: [
                              'M0,6 Q15,3.8 30,6 T60,6 L60,12 L0,12 Z',
                              'M0,6 Q15,8.2 30,6 T60,6 L60,12 L0,12 Z',
                              'M0,6 Q15,3.8 30,6 T60,6 L60,12 L0,12 Z',
                            ],
                          }
                    }
                    transition={{
                      duration: selected || isReceiving ? 0.55 : 2.1,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    fill={meta.hex}
                  />
                  <ellipse cx="30" cy="6.2" rx="28" ry="2.2" fill={meta.highlight} opacity="0.55" />
                </svg>
              )}

              {/* Bolhinha sutil dentro do fluido */}
              {slotIdx % 2 === 0 && (
                <motion.span
                  animate={{ y: [3, -6, 3], opacity: [0.35, 0.75, 0.35] }}
                  transition={{ duration: 2.2 + slotIdx * 0.3, repeat: Infinity }}
                  className="pointer-events-none absolute bottom-1.5 right-2 h-1.5 w-1.5 rounded-full bg-white/65"
                />
              )}
            </div>
          );
        })}

        {/* Emblema interno para tubo vazio de Cor Exclusiva */}
        {isRestricted && restrictedMeta && tube.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 p-1">
            <span
              style={{
                background: `radial-gradient(circle at 35% 30%, ${restrictedMeta.highlight}, ${restrictedMeta.hex})`,
              }}
              className="h-5 w-5 rounded-full border-2 border-white shadow-md"
            />
            <span className="rounded bg-slate-950/80 px-1 py-0.5 text-center text-[10px] leading-tight font-black text-white uppercase">
              Só
              <br />
              {restrictedMeta.name.slice(0, 4)}
            </span>
          </div>
        )}

        {/* Sobreposição 1: Pano protetor cobrindo todo o tubo */}
        {isCloth && (
          <div
            style={{
              background:
                'repeating-linear-gradient(160deg, #991B1B 0px, #991B1B 8px, #7F1D1D 8px, #7F1D1D 14px)',
            }}
            className="absolute inset-0 z-25 flex flex-col items-center justify-center rounded-b-full border-t-4 border-amber-300/80 px-1 text-center text-white shadow-inner"
          >
            <span className="text-lg drop-shadow-xs">🧣</span>
            <span className="mt-1 rounded-full bg-amber-300 px-1.5 py-0.5 text-xs font-black text-slate-950 shadow-xs">
              {completedCount}/{special.clothUnlockAt}
            </span>
          </div>
        )}

        {/* Sobreposição 2: Gelo trincado cobrindo o tubo */}
        {isFrozen && (
          <div className="pointer-events-none absolute inset-0 z-25 flex flex-col items-center justify-center rounded-b-full bg-sky-200/58 backdrop-blur-[1.5px] ring-2 ring-inset ring-white/75">
            <svg viewBox="0 0 40 100" className="absolute inset-0 h-full w-full opacity-75">
              <path
                d="M6,18 L20,34 L12,50 L27,70 L18,90"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              {(special.frozenMovesLeft ?? 3) <= 2 && (
                <path
                  d="M32,22 L19,44 L30,62"
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              )}
            </svg>
            <span className="relative z-10 flex items-center gap-0.5 rounded-full bg-sky-900/90 px-2 py-0.5 text-xs font-black text-sky-100 shadow-md ring-1 ring-white/60">
              <Snowflake className="h-3 w-3" />
              <span>{special.frozenMovesLeft}</span>
            </span>
          </div>
        )}

        {/* Sobreposição 3: Correntes + Cadeado vinculado a uma cor chave */}
        {isLocked && keyColorMeta && (
          <div className="pointer-events-none absolute inset-0 z-25 flex flex-col items-center justify-center rounded-b-full bg-slate-950/60 backdrop-blur-[1px]">
            <div className="absolute inset-x-0 top-1/3 h-2 -rotate-12 border-y border-slate-400 bg-slate-600/85" />
            <div className="absolute inset-x-0 top-1/2 h-2 rotate-12 border-y border-slate-400 bg-slate-600/85" />
            <div
              style={{ borderColor: keyColorMeta.highlight, backgroundColor: keyColorMeta.hex }}
              className="relative z-10 flex flex-col items-center rounded-xl border-2 px-1.5 py-1 text-white shadow-lg"
            >
              <Lock className="h-3.5 w-3.5" />
              <KeyRound className="mt-0.5 h-3 w-3 opacity-90" />
            </div>
          </div>
        )}
      </div>

      {/* Selo inferior de cor exclusiva quando parcialmente cheio */}
      {isRestricted && restrictedMeta && tube.length > 0 && !complete && (
        <span
          style={{ backgroundColor: restrictedMeta.hex }}
          className="mt-1 self-center rounded-full px-1.5 py-0.5 text-center text-[10px] leading-tight font-black whitespace-nowrap text-white uppercase shadow-xs"
        >
          Só {restrictedMeta.name.slice(0, 4)}
        </span>
      )}
    </motion.button>
  );
}

interface PourAnimationOverlayProps {
  anim: PourAnimationInfo;
  colorState: ColorSortState;
}

/**
 * Overlay animado do tubo fonte voando até o alvo, inclinando para derramar
 * e criando um jato contínuo de líquido até preencher o tubo destino.
 */
export function PourAnimationOverlay({
  anim,
  colorState,
}: PourAnimationOverlayProps) {
  const meta = SORT_COLORS[anim.colorId] ?? SORT_COLORS[0];
  const widthPx = anim.tubeWidth;
  const heightPx = anim.tubeHeight;
  const streamHeight = Math.max(40, anim.targetBottomY - anim.targetTopY + 8);

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-visible">
      {/* Jato de tinta líquido caindo da boca inclinada até dentro do tubo destino */}
      <motion.div
        data-colorsort-pour-stream="true"
        style={{
          left: anim.targetTopX - 4,
          top: anim.targetTopY - 8,
          width: 8,
          height: streamHeight,
          transformOrigin: 'top center',
          background: `linear-gradient(180deg, ${meta.highlight} 0%, ${meta.hex} 45%, ${meta.deep} 100%)`,
          boxShadow: `0 0 10px ${meta.hex}88`,
        }}
        initial={{ scaleY: 0, opacity: 0 }}
        animate={{
          scaleY: [0, 0, 1, 1, 0, 0],
          opacity: [0, 0, 1, 1, 0, 0],
        }}
        transition={{
          duration: 0.66,
          times: [0, 0.2, 0.28, 0.74, 0.84, 1],
          ease: 'easeInOut',
        }}
        className="absolute rounded-full"
      />

      {/* Gotículas de respingo ao atingir o líquido no alvo */}
      <motion.span
        style={{ left: anim.targetTopX - 3, top: anim.targetTopY + 8, backgroundColor: meta.highlight }}
        initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
        animate={{ opacity: [0, 0.9, 0], scale: [0.5, 1.3, 0.6], x: -10, y: -12 }}
        transition={{ duration: 0.42, delay: 0.22 }}
        className="absolute h-2 w-2 rounded-full"
      />
      <motion.span
        style={{ left: anim.targetTopX + 2, top: anim.targetTopY + 8, backgroundColor: meta.highlight }}
        initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
        animate={{ opacity: [0, 0.9, 0], scale: [0.5, 1.2, 0.6], x: 10, y: -14 }}
        transition={{ duration: 0.42, delay: 0.26 }}
        className="absolute h-2 w-2 rounded-full"
      />

      {/* Clone voador e inclinado com pivô na boca do tubo alinhado à boca do alvo */}
      <motion.div
        key={anim.key}
        data-colorsort-pouring-tube="true"
        style={{
          width: widthPx,
          height: heightPx,
          transformOrigin: 'center 10px',
        }}
        initial={{
          x: anim.fromLeft,
          y: anim.fromTop,
          rotate: 0,
        }}
        animate={{
          x: [anim.fromLeft, anim.pourLeft, anim.pourLeft, anim.fromLeft],
          y: [anim.fromTop, anim.pourTop, anim.pourTop, anim.fromTop],
          rotate: [0, anim.tiltDeg, anim.tiltDeg, 0],
        }}
        transition={{
          duration: 0.66,
          times: [0, 0.24, 0.76, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute top-0 left-0"
      >
        <div className="pointer-events-none flex h-full w-full flex-col justify-end drop-shadow-[0_14px_24px_rgba(15,23,42,0.5)]">
          <div className="h-2.5 w-full rounded-full border-2 border-[#FF6B00] bg-amber-100" />
          <div className="relative flex min-h-0 flex-1 flex-col-reverse overflow-hidden rounded-b-full border-x-[3.5px] border-b-[4px] border-[#FF6B00] bg-white/85 p-1">
            <div className="pointer-events-none absolute top-1.5 bottom-3 left-1 z-20 w-1 rounded-full bg-white/55" />
            {Array.from({ length: TUBE_CAPACITY }).map((_, slotIdx) => {
              const cId = anim.afterFromTube[slotIdx];
              if (cId === undefined) return <div key={slotIdx} className="h-1/4 w-full" />;
              const hidden = isLayerHidden(
                { ...colorState, tubes: [anim.afterFromTube], specials: [anim.afterFromSpecial] },
                0,
                slotIdx,
              );
              if (hidden) {
                return (
                  <div
                    key={slotIdx}
                    className="flex h-1/4 w-full items-center justify-center bg-slate-700 text-sm font-black text-amber-300"
                  >
                    ?
                  </div>
                );
              }
              const layerMeta = SORT_COLORS[cId] ?? SORT_COLORS[0];
              return (
                <div
                  key={slotIdx}
                  style={{
                    background: `linear-gradient(90deg, ${layerMeta.deep}, ${layerMeta.hex}, ${layerMeta.highlight})`,
                  }}
                  className={`h-1/4 w-full ${slotIdx === 0 ? 'rounded-b-full' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
