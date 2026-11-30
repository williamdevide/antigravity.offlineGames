import type { TeamId } from './teams';

/**
 * Desenha a bandeira circular fiel da seleção diretamente no contexto 2D do Canvas.
 */
export function drawTeamFlagOnCanvas(
  ctx: CanvasRenderingContext2D,
  teamId: TeamId,
  cx: number,
  cy: number,
  radius: number,
): void {
  const x0 = cx - radius;
  const y0 = cy - radius;
  const d = radius * 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  if (teamId === 'bra') {
    ctx.fillStyle = '#009C3B';
    ctx.fillRect(x0, y0, d, d);
    ctx.fillStyle = '#FFDF00';
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.72);
    ctx.lineTo(cx + radius * 0.82, cy);
    ctx.lineTo(cx, cy + radius * 0.72);
    ctx.lineTo(cx - radius * 0.82, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#002776';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.2, radius * 0.09);
    ctx.beginPath();
    ctx.arc(cx - radius * 0.08, cy + radius * 0.3, radius * 0.45, -1.25, -0.35);
    ctx.stroke();
  } else if (teamId === 'arg') {
    ctx.fillStyle = '#74ACDF';
    ctx.fillRect(x0, y0, d, d);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, cy - radius * 0.34, d, radius * 0.68);
    ctx.fillStyle = '#F6B40E';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (teamId === 'ger') {
    const h3 = d / 3;
    ctx.fillStyle = '#111827';
    ctx.fillRect(x0, y0, d, h3);
    ctx.fillStyle = '#DD0000';
    ctx.fillRect(x0, y0 + h3, d, h3);
    ctx.fillStyle = '#FFCE00';
    ctx.fillRect(x0, y0 + h3 * 2, d, h3);
  } else if (teamId === 'eng') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, y0, d, d);
    ctx.fillStyle = '#CE1124';
    const bar = radius * 0.34;
    ctx.fillRect(cx - bar / 2, y0, bar, d);
    ctx.fillRect(x0, cy - bar / 2, d, bar);
  } else if (teamId === 'fra') {
    const w3 = d / 3;
    ctx.fillStyle = '#0055A4';
    ctx.fillRect(x0, y0, w3, d);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0 + w3, y0, w3, d);
    ctx.fillStyle = '#EF4135';
    ctx.fillRect(x0 + w3 * 2, y0, w3, d);
  } else if (teamId === 'usa') {
    const stripeH = d / 7;
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
      ctx.fillRect(x0, y0 + i * stripeH, d, stripeH + 0.5);
    }
    ctx.fillStyle = '#3C3B6E';
    ctx.fillRect(x0, y0, radius, radius * 1.05);
    ctx.fillStyle = '#FFFFFF';
    for (let ry = 0.25; ry <= 0.8; ry += 0.27) {
      for (let rx = 0.25; rx <= 0.8; rx += 0.27) {
        ctx.beginPath();
        ctx.arc(x0 + radius * rx, y0 + radius * ry, Math.max(1, radius * 0.06), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (teamId === 'cmr') {
    const w3 = d / 3;
    ctx.fillStyle = '#007A5E';
    ctx.fillRect(x0, y0, w3, d);
    ctx.fillStyle = '#CE1126';
    ctx.fillRect(x0 + w3, y0, w3, d);
    ctx.fillStyle = '#FCD116';
    ctx.fillRect(x0 + w3 * 2, y0, w3, d);
    // Estrela dourada central
    ctx.fillStyle = '#FCD116';
    ctx.beginPath();
    const outer = radius * 0.26;
    const inner = radius * 0.11;
    for (let i = 0; i < 10; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outer : inner;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (teamId === 'jpn') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, y0, d, d);
    ctx.fillStyle = '#BC002D';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.44, 0, Math.PI * 2);
    ctx.fill();
  } else if (teamId === 'esp') {
    ctx.fillStyle = '#AA151B';
    ctx.fillRect(x0, y0, d, d);
    ctx.fillStyle = '#F1BF00';
    ctx.fillRect(x0, cy - radius * 0.45, d, radius * 0.9);
    // Escudo estilizado
    ctx.fillStyle = '#AA151B';
    ctx.fillRect(cx - radius * 0.42, cy - radius * 0.22, radius * 0.28, radius * 0.44);
  } else {
    // Itália
    const w3 = d / 3;
    ctx.fillStyle = '#009246';
    ctx.fillRect(x0, y0, w3, d);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0 + w3, y0, w3, d);
    ctx.fillStyle = '#CE2B37';
    ctx.fillRect(x0 + w3 * 2, y0, w3, d);
  }

  ctx.restore();
}

interface FlagBadgeProps {
  teamId: TeamId;
  size?: number;
  className?: string;
}

/**
 * Emblema vetorial circular da bandeira para a tela de Pré-Jogo e Placar.
 */
export function FlagBadge({ teamId, size = 24, className = '' }: FlagBadgeProps) {
  const renderFlag = () => {
    switch (teamId) {
      case 'bra':
        return (
          <>
            <rect width="32" height="32" fill="#009C3B" />
            <polygon points="16,4 29,16 16,28 3,16" fill="#FFDF00" />
            <circle cx="16" cy="16" r="6" fill="#002776" />
            <path d="M11 16.5 Q16 14 21 17" stroke="#FFF" strokeWidth="1.5" fill="none" />
          </>
        );
      case 'arg':
        return (
          <>
            <rect width="32" height="32" fill="#74ACDF" />
            <rect y="10.5" width="32" height="11" fill="#FFFFFF" />
            <circle cx="16" cy="16" r="3.6" fill="#F6B40E" />
          </>
        );
      case 'ger':
        return (
          <>
            <rect y="0" width="32" height="10.7" fill="#111827" />
            <rect y="10.7" width="32" height="10.7" fill="#DD0000" />
            <rect y="21.4" width="32" height="10.6" fill="#FFCE00" />
          </>
        );
      case 'eng':
        return (
          <>
            <rect width="32" height="32" fill="#FFFFFF" />
            <rect x="13" width="6" height="32" fill="#CE1124" />
            <rect y="13" width="32" height="6" fill="#CE1124" />
          </>
        );
      case 'fra':
        return (
          <>
            <rect x="0" width="10.7" height="32" fill="#0055A4" />
            <rect x="10.7" width="10.7" height="32" fill="#FFFFFF" />
            <rect x="21.4" width="10.6" height="32" fill="#EF4135" />
          </>
        );
      case 'usa':
        return (
          <>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <rect
                key={i}
                y={i * 4.57}
                width="32"
                height="4.6"
                fill={i % 2 === 0 ? '#B22234' : '#FFFFFF'}
              />
            ))}
            <rect width="16" height="16" fill="#3C3B6E" />
            <circle cx="5" cy="5" r="1.2" fill="#FFF" />
            <circle cx="11" cy="5" r="1.2" fill="#FFF" />
            <circle cx="8" cy="8.5" r="1.2" fill="#FFF" />
            <circle cx="5" cy="12" r="1.2" fill="#FFF" />
            <circle cx="11" cy="12" r="1.2" fill="#FFF" />
          </>
        );
      case 'cmr':
        return (
          <>
            <rect x="0" width="10.7" height="32" fill="#007A5E" />
            <rect x="10.7" width="10.7" height="32" fill="#CE1126" />
            <rect x="21.4" width="10.6" height="32" fill="#FCD116" />
            <polygon points="16,11.5 17.3,14.8 20.8,14.8 18,16.9 19,20.2 16,18.2 13,20.2 14,16.9 11.2,14.8 14.7,14.8" fill="#FCD116" />
          </>
        );
      case 'jpn':
        return (
          <>
            <rect width="32" height="32" fill="#FFFFFF" />
            <circle cx="16" cy="16" r="7.5" fill="#BC002D" />
          </>
        );
      case 'esp':
        return (
          <>
            <rect width="32" height="32" fill="#AA151B" />
            <rect y="8.5" width="32" height="15" fill="#F1BF00" />
            <rect x="8" y="12.5" width="4.5" height="7" rx="1" fill="#AA151B" />
          </>
        );
      case 'ita':
      default:
        return (
          <>
            <rect x="0" width="10.7" height="32" fill="#009246" />
            <rect x="10.7" width="10.7" height="32" fill="#FFFFFF" />
            <rect x="21.4" width="10.6" height="32" fill="#CE2B37" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={`shrink-0 rounded-full ring-1 ring-slate-900/20 dark:ring-white/25 ${className}`}
      aria-hidden="true"
    >
      <clipPath id={`clip-${teamId}`}>
        <circle cx="16" cy="16" r="16" />
      </clipPath>
      <g clipPath={`url(#clip-${teamId})`}>{renderFlag()}</g>
    </svg>
  );
}
