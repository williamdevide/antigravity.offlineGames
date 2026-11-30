import { useId } from 'react';
import type { Orientation, ShipClass } from './engine';

interface ShipSvgProps {
  shipId: string;
  shipClass?: ShipClass;
  length: number;
  orientation: Orientation;
  variant: 'player' | 'enemy';
  sunk?: boolean;
  className?: string;
}

/**
 * Renderiza navio vetorial profissional top-down (azul para jogador, vermelho para inimigo)
 * preservando proporção exata em orientação horizontal ou vertical.
 */
export function ShipSvg({
  shipId,
  shipClass,
  length,
  orientation,
  variant,
  sunk = false,
  className = 'h-full w-full',
}: ShipSvgProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `hull-${variant}-${uid}`;
  const deckGradId = `deck-${variant}-${uid}`;
  // Suporta múltiplos navios da mesma classe (ex: submarine-1, submarine-2)
  const shipType = shipClass ?? shipId.split('-')[0];

  const w = length * 100;
  const h = 100;
  const isVertical = orientation === 'V';

  const colors =
    variant === 'player'
      ? {
          hullDark: '#1E3A8A',
          hullMid: '#2563EB',
          hullLight: '#60A5FA',
          deck: '#1D4ED8',
          accent: '#DBEAFE',
          stroke: '#93C5FD',
        }
      : {
          hullDark: '#7F1D1D',
          hullMid: '#DC2626',
          hullLight: '#F87171',
          deck: '#B91C1C',
          accent: '#FEE2E2',
          stroke: '#FCA5A5',
        };

  const renderHullDetails = () => {
    if (shipType === 'carrier') {
      return (
        <>
          {/* Casco largo de Porta-Aviões */}
          <path
            d={`M 26 20 L ${w - 42} 14 L ${w - 14} 28 L ${w - 14} 72 L ${w - 42} 86 L 26 80 Q 12 50 26 20 Z`}
            fill={`url(#${gradId})`}
            stroke={colors.stroke}
            strokeWidth={3}
          />
          {/* Pista de pouso diagonal */}
          <polygon
            points={`36,28 ${w - 46},22 ${w - 28},36 ${w - 28},64 ${w - 46},78 36,72`}
            fill={colors.deck}
            opacity={0.85}
          />
          <line
            x1={48}
            y1={56}
            x2={w - 34}
            y2={42}
            stroke={colors.accent}
            strokeWidth={3}
            strokeDasharray="14 10"
          />
          {/* Ilha de comando lateral */}
          <rect
            x={w * 0.48}
            y={18}
            width={62}
            height={18}
            rx={5}
            fill={colors.accent}
            opacity={0.92}
          />
          <rect x={w * 0.54} y={22} width={22} height={10} rx={3} fill={colors.hullDark} />
        </>
      );
    }

    if (shipType === 'battleship') {
      return (
        <>
          {/* Casco Encouraçado */}
          <path
            d={`M 28 24 L ${w - 64} 18 Q ${w - 14} 50 ${w - 64} 82 L 28 76 Q 10 50 28 24 Z`}
            fill={`url(#${gradId})`}
            stroke={colors.stroke}
            strokeWidth={3}
          />
          <path
            d={`M 40 32 L ${w - 72} 28 Q ${w - 30} 50 ${w - 72} 72 L 40 68 Z`}
            fill={`url(#${deckGradId})`}
            opacity={0.75}
          />
          {/* Torre de artilharia dianteira */}
          <circle cx={w - 92} cy={50} r={14} fill={colors.accent} />
          <line x1={w - 92} y1={45} x2={w - 58} y2={45} stroke={colors.accent} strokeWidth={4} strokeLinecap="round" />
          <line x1={w - 92} y1={55} x2={w - 58} y2={55} stroke={colors.accent} strokeWidth={4} strokeLinecap="round" />
          {/* Ponte de comando central */}
          <rect x={w * 0.42} y={32} width={52} height={36} rx={8} fill={colors.accent} opacity={0.9} />
          <circle cx={w * 0.42 + 26} cy={50} r={9} fill={colors.hullDark} />
          {/* Torre traseira */}
          <circle cx={72} cy={50} r={13} fill={colors.accent} />
          <line x1={72} y1={46} x2={40} y2={46} stroke={colors.accent} strokeWidth={3.5} strokeLinecap="round" />
          <line x1={72} y1={54} x2={40} y2={54} stroke={colors.accent} strokeWidth={3.5} strokeLinecap="round" />
        </>
      );
    }

    if (shipType === 'submarine') {
      return (
        <>
          {/* Corpo hidrodinâmico de Submarino */}
          <rect
            x={16}
            y={26}
            width={w - 32}
            height={48}
            rx={24}
            fill={`url(#${gradId})`}
            stroke={colors.stroke}
            strokeWidth={3}
          />
          {/* Leme traseiro */}
          <rect x={22} y={18} width={16} height={64} rx={5} fill={colors.hullDark} stroke={colors.stroke} strokeWidth={2} />
          {/* Vela central e periscópio */}
          <rect x={w * 0.42} y={36} width={56} height={28} rx={14} fill={colors.accent} opacity={0.92} />
          <circle cx={w * 0.56} cy={50} r={6} fill={colors.hullDark} />
        </>
      );
    }

    if (shipType === 'cruiser') {
      return (
        <>
          {/* Casco Cruzador */}
          <path
            d={`M 24 25 L ${w - 54} 20 Q ${w - 12} 50 ${w - 54} 80 L 24 75 Q 10 50 24 25 Z`}
            fill={`url(#${gradId})`}
            stroke={colors.stroke}
            strokeWidth={3}
          />
          {/* Heliponto na popa */}
          <circle cx={56} cy={50} r={16} fill={colors.hullDark} stroke={colors.accent} strokeWidth={2} />
          <path d="M 50 43 V 57 M 62 43 V 57 M 50 50 H 62" stroke={colors.accent} strokeWidth={2.5} strokeLinecap="round" />
          {/* Superestrutura e radar */}
          <rect x={w * 0.42} y={32} width={56} height={36} rx={7} fill={colors.accent} opacity={0.9} />
          {/* Torre frontal */}
          <circle cx={w - 64} cy={50} r={11} fill={colors.accent} />
          <line x1={w - 64} y1={50} x2={w - 34} y2={50} stroke={colors.accent} strokeWidth={4} strokeLinecap="round" />
        </>
      );
    }

    // Contratorpedeiro (Destroyer) ou genérico ágil
    return (
      <>
        <path
          d={`M 20 26 L ${w - 46} 22 Q ${w - 10} 50 ${w - 46} 78 L 20 74 Q 10 50 20 26 Z`}
          fill={`url(#${gradId})`}
          stroke={colors.stroke}
          strokeWidth={3}
        />
        <rect x={w * 0.34} y={34} width={48} height={32} rx={8} fill={colors.accent} opacity={0.9} />
        <circle cx={w - 50} cy={50} r={9} fill={colors.accent} />
        <line x1={w - 50} y1={50} x2={w - 24} y2={50} stroke={colors.accent} strokeWidth={3.5} strokeLinecap="round" />
      </>
    );
  };

  return (
    <svg
      viewBox={isVertical ? `0 0 ${h} ${w}` : `0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      data-ship-variant={variant}
      data-ship-id={shipId}
      data-ship-orientation={orientation}
      className={`${className} ${sunk ? 'opacity-80 saturate-75' : ''} drop-shadow-xs select-none`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={colors.hullLight} />
          <stop offset="50%" stopColor={colors.hullMid} />
          <stop offset="100%" stopColor={colors.hullDark} />
        </linearGradient>
        <linearGradient id={deckGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={colors.hullDark} />
          <stop offset="100%" stopColor={colors.deck} />
        </linearGradient>
      </defs>

      {isVertical ? (
        <g transform={`translate(${h}, 0) rotate(90)`}>{renderHullDetails()}</g>
      ) : (
        renderHullDetails()
      )}
    </svg>
  );
}
