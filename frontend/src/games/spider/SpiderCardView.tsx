import { useId } from 'react';
import { formatRank, SUIT_SYMBOLS, type SpiderCard } from './engine';

interface SpiderCardViewProps {
  card: SpiderCard;
  heightPx: number;
  compact?: boolean;
  movable?: boolean;
  dimmed?: boolean;
  invisible?: boolean;
  elevated?: boolean;
  topPx?: number;
  zIndex?: number;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

/**
 * Carta real do Paciência Spider:
 * frente com as 52 ilustrações clássicas reais em WebP (Reis, Damas, Valetes, Ases e números)
 * e verso ornamentado em Azul-Real & Ouro.
 */
export function SpiderCardView({
  card,
  heightPx,
  movable = false,
  dimmed = false,
  invisible = false,
  elevated = false,
  topPx,
  zIndex,
  onPointerDown,
}: SpiderCardViewProps) {
  const uid = useId().replace(/:/g, '');
  const backPatternId = `casino-back-${uid}`;

  if (!card.faceUp) {
    return (
      <div
        onPointerDown={onPointerDown}
        style={{
          height: `${heightPx}px`,
          ...(topPx !== undefined ? { top: `${topPx}px` } : {}),
          ...(zIndex !== undefined ? { zIndex } : {}),
        }}
        className={`absolute inset-x-0 overflow-hidden rounded-xl border border-amber-300/65 bg-gradient-to-br from-[#1E3A8A] via-[#172554] to-[#0F172A] p-[3px] shadow-md transition-opacity select-none ${
          invisible ? 'pointer-events-none opacity-0' : dimmed ? 'opacity-20' : 'opacity-100'
        }`}
      >
        <div className="relative h-full w-full overflow-hidden rounded-lg border border-amber-200/55">
          <svg className="h-full w-full" aria-hidden="true">
            <defs>
              <pattern id={backPatternId} width="10" height="10" patternUnits="userSpaceOnUse">
                <path
                  d="M5 0L10 5L5 10L0 5Z"
                  fill="none"
                  stroke="#FCD34D"
                  strokeOpacity="0.32"
                  strokeWidth="0.9"
                />
                <circle cx="5" cy="5" r="1.1" fill="#FDE68A" fillOpacity="0.4" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${backPatternId})`} />
          </svg>
          <div className="pointer-events-none absolute inset-1 rounded-md border border-amber-300/35" />
        </div>
      </div>
    );
  }

  return (
    <div
      onPointerDown={onPointerDown}
      data-spider-card="true"
      style={{
        height: `${heightPx}px`,
        ...(topPx !== undefined ? { top: `${topPx}px` } : {}),
        ...(zIndex !== undefined ? { zIndex } : {}),
      }}
      className={`absolute inset-x-0 overflow-hidden rounded-xl border bg-white transition-opacity select-none ${
        elevated
          ? 'border-amber-400 shadow-2xl ring-2 ring-amber-300/80'
          : 'border-slate-300/95 shadow-[0_3px_8px_rgba(15,23,42,0.3)]'
      } ${movable ? 'cursor-grab active:cursor-grabbing' : ''} ${
        invisible ? 'pointer-events-none opacity-0' : dimmed ? 'opacity-20' : 'opacity-100'
      }`}
    >
      <img
        src={`/cards/${card.suit}-${card.rank}.webp`}
        alt={`${formatRank(card.rank)}${SUIT_SYMBOLS[card.suit]}`}
        draggable={false}
        className="pointer-events-none h-full w-full object-fill"
      />
    </div>
  );
}
