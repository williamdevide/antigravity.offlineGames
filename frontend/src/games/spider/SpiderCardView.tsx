import { useId } from 'react';
import { formatRank, isRedSuit, SUIT_SYMBOLS, type SpiderCard } from './engine';

interface SpiderCardViewProps {
  card: SpiderCard;
  heightPx: number;
  compact?: boolean;
  movable?: boolean;
  dimmed?: boolean;
  elevated?: boolean;
  topPx?: number;
  zIndex?: number;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}

/**
 * Carta vetorial no estilo Cassino Clássico Luxo:
 * face marfim com moldura dourada, ilustrações nobres (A/J/Q/K) e verso Azul-Real & Ouro.
 */
export function SpiderCardView({
  card,
  heightPx,
  compact = false,
  movable = false,
  dimmed = false,
  elevated = false,
  topPx,
  zIndex,
  onPointerDown,
}: SpiderCardViewProps) {
  const uid = useId().replace(/:/g, '');
  const backPatternId = `casino-back-${uid}`;
  const red = isRedSuit(card.suit);
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const rankLabel = formatRank(card.rank);
  const showBottomCorner = heightPx >= 86;

  const inkColor = red ? 'text-[#BE123C]' : 'text-[#0F172A]';

  const renderCenterArt = () => {
    if (card.rank === 13) {
      // Rei (K): Coroa dourada real + naipe
      return (
        <div className="flex flex-col items-center justify-center">
          <svg
            viewBox="0 0 48 34"
            className={compact ? 'h-4 w-5' : 'h-6 w-8 sm:h-8 sm:w-10'}
            aria-hidden="true"
          >
            <path
              d="M5 27L3 10L14 18L24 5L34 18L45 10L43 27H5Z"
              fill="#D97706"
              stroke="#92400E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect x="6" y="28" width="36" height="3.5" rx="1.5" fill="#B45309" />
            <circle cx="24" cy="4.5" r="2.2" fill="#FDE68A" />
            <circle cx="3" cy="9" r="1.8" fill="#FDE68A" />
            <circle cx="45" cy="9" r="1.8" fill="#FDE68A" />
          </svg>
          <span className={`${compact ? 'text-xs' : 'text-sm sm:text-base'} font-bold leading-none ${inkColor}`}>
            {suitSymbol}
          </span>
        </div>
      );
    }

    if (card.rank === 12) {
      // Dama (Q): Tiara ornamentada dourada + naipe
      return (
        <div className="flex flex-col items-center justify-center">
          <svg
            viewBox="0 0 48 34"
            className={compact ? 'h-4 w-5' : 'h-6 w-8 sm:h-8 sm:w-10'}
            aria-hidden="true"
          >
            <path
              d="M7 26C7 17 13 11 24 6C35 11 41 17 41 26H7Z"
              fill="#F59E0B"
              stroke="#92400E"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="17" r="3" fill={red ? '#BE123C' : '#1E3A8A'} />
            <rect x="8" y="27" width="32" height="3" rx="1.5" fill="#B45309" />
          </svg>
          <span className={`${compact ? 'text-xs' : 'text-sm sm:text-base'} font-bold leading-none ${inkColor}`}>
            {suitSymbol}
          </span>
        </div>
      );
    }

    if (card.rank === 11) {
      // Valete (J): Brasão nobre dourado + naipe
      return (
        <div className="flex flex-col items-center justify-center">
          <svg
            viewBox="0 0 40 40"
            className={compact ? 'h-4 w-4' : 'h-6 w-6 sm:h-7 sm:w-7'}
            aria-hidden="true"
          >
            <path
              d="M8 7H32V19C32 27.5 20 34 20 34C20 34 8 27.5 8 19V7Z"
              fill="#FBBF24"
              stroke="#92400E"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M20 11V29M13 17H27" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className={`${compact ? 'text-xs' : 'text-sm sm:text-base'} font-bold leading-none ${inkColor}`}>
            {suitSymbol}
          </span>
        </div>
      );
    }

    if (card.rank === 1) {
      // Ás (A): Emblema central em medalhão dourado
      return (
        <div className="flex items-center justify-center rounded-full border border-amber-600/45 bg-amber-100/60 px-2 py-1 shadow-inner">
          <span className={`${compact ? 'text-lg' : 'text-2xl sm:text-3xl'} leading-none ${inkColor}`}>
            {suitSymbol}
          </span>
        </div>
      );
    }

    return (
      <span
        className={`${compact ? 'text-lg' : 'text-2xl sm:text-3xl'} leading-none opacity-90 ${inkColor}`}
      >
        {suitSymbol}
      </span>
    );
  };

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
          dimmed ? 'opacity-20' : 'opacity-100'
        }`}
      >
        <div className="relative h-full w-full overflow-hidden rounded-lg border border-amber-200/55">
          <svg className="h-full w-full" aria-hidden="true">
            <defs>
              <pattern
                id={backPatternId}
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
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
      className={`absolute inset-x-0 overflow-hidden rounded-xl border bg-gradient-to-b from-[#FFFDF8] via-[#FCF7EC] to-[#F3E9D2] transition-opacity select-none ${
        elevated
          ? 'border-amber-400 shadow-2xl ring-2 ring-amber-300/70'
          : 'border-[#D6C7A9] shadow-[0_3px_8px_rgba(15,23,42,0.28)]'
      } ${movable ? 'cursor-grab active:cursor-grabbing' : ''} ${dimmed ? 'opacity-20' : 'opacity-100'}`}
    >
      {/* Moldura interna fina estilo cassino */}
      <div className="relative flex h-full w-full flex-col justify-between rounded-[9px] border border-amber-700/20 p-1 sm:p-1.5">
        {/* Topo da carta: sempre legível mesmo empilhada */}
        <div className={`flex items-center justify-between leading-none ${inkColor}`}>
          <span
            className={`font-black tracking-tight ${
              compact ? 'text-[11px]' : 'text-xs sm:text-sm'
            }`}
          >
            {rankLabel}
          </span>
          <span className={compact ? 'text-[11px]' : 'text-xs sm:text-sm'}>{suitSymbol}</span>
        </div>

        {/* Ilustração central nobre */}
        <div className="flex flex-1 items-center justify-center py-0.5">{renderCenterArt()}</div>

        {/* Rodapé espelhado em cartas médias/grandes */}
        {showBottomCorner && (
          <div className={`flex rotate-180 items-center justify-between leading-none opacity-85 ${inkColor}`}>
            <span className={compact ? 'text-[10px] font-black' : 'text-[11px] font-black sm:text-xs'}>
              {rankLabel}
            </span>
            <span className={compact ? 'text-[10px]' : 'text-[11px] sm:text-xs'}>{suitSymbol}</span>
          </div>
        )}
      </div>
    </div>
  );
}
