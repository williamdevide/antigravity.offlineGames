import { useId } from 'react';
import {
  getFurnitureById,
  type FurnitureSlot,
} from '../data/furniture';
import type { ProgressMap } from '../store/useGameStore';
import { ALL_GAME_IDS, GAMES_CATALOG, type GameId } from '../types/game';
import type { HousePropId } from '../utils/housePhysics';

export type TrophyTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface TrophyEntry {
  gameId: GameId;
  title: string;
  wins: number;
  tier: TrophyTier;
}

export interface TrophySummary {
  entries: TrophyEntry[];
  unlockedCount: number;
  totalCount: number;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
}

export function getTrophySummary(progress: ProgressMap): TrophySummary {
  let unlockedCount = 0;
  let goldCount = 0;
  let silverCount = 0;
  let bronzeCount = 0;

  const entries: TrophyEntry[] = GAMES_CATALOG.map((game) => {
    const diffs = progress[game.id];
    const wins =
      (diffs?.easy.wins ?? 0) +
      (diffs?.normal.wins ?? 0) +
      (diffs?.hard.wins ?? 0) +
      (diffs?.extraHard?.wins ?? 0);

    let tier: TrophyTier = 'none';
    if (wins >= 10) {
      tier = 'gold';
      goldCount += 1;
      unlockedCount += 1;
    } else if (wins >= 5) {
      tier = 'silver';
      silverCount += 1;
      unlockedCount += 1;
    } else if (wins >= 1) {
      tier = 'bronze';
      bronzeCount += 1;
      unlockedCount += 1;
    }

    return {
      gameId: game.id,
      title: game.title,
      wins,
      tier,
    };
  });

  return {
    entries,
    unlockedCount,
    totalCount: ALL_GAME_IDS.length,
    goldCount,
    silverCount,
    bronzeCount,
  };
}

interface FurnitureSvgPreviewProps {
  itemId: string;
  className?: string;
}

/**
 * Renderiza um SVG artesanal nítido e colorido para cada um dos 30 móveis de `furniture.ts`,
 * usando `item.accent` e `item.secondary` sem depender de imagens externas.
 */
export function FurnitureSvgPreview({
  itemId,
  className = 'h-full w-full',
}: FurnitureSvgPreviewProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const item = getFurnitureById(itemId);
  const accent = item?.accent ?? '#F59E0B';
  const secondary = item?.secondary ?? '#1E293B';
  const label = item?.name ?? 'Móvel decorativo';

  switch (itemId) {
    /* =========================== RUGS (180x64) =========================== */
    case 'furn-rug-warm':
      return (
        <svg
          viewBox="0 0 180 64"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="180" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          {/* Floor contact shadow */}
          <ellipse cx="90" cy="57" rx="80" ry="6" fill="#0F172A" fillOpacity="0.34" />
          {/* Woven fringes */}
          {[18, 25, 32, 39, 46].map((y) => (
            <g key={y} stroke="#FDE68A" strokeWidth="2" strokeLinecap="round">
              <line x1="8" y1={y} x2="17" y2={y} />
              <line x1="163" y1={y} x2="172" y2={y} />
            </g>
          ))}
          {/* Main trapezoid perspective rug */}
          <path
            d="M24 12 L156 12 L166 52 L14 52 Z"
            fill={`url(#${uid}-bg)`}
            stroke="#FFFBEB"
            strokeOpacity="0.65"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner woven trim */}
          <path
            d="M31 18 L149 18 L156 46 L24 46 Z"
            fill="none"
            stroke="#FEF3C7"
            strokeWidth="1.6"
            strokeDasharray="5 3"
          />
          {/* Geometric diamond medallions */}
          <polygon points="90,20 108,32 90,44 72,32" fill="#FFFBEB" fillOpacity="0.9" />
          <polygon points="90,24 100,32 90,40 80,32" fill={accent} />
          <polygon points="52,24 62,32 52,40 42,32" fill={secondary} stroke="#FEF3C7" strokeWidth="1.4" />
          <polygon points="128,24 138,32 128,40 118,32" fill={secondary} stroke="#FEF3C7" strokeWidth="1.4" />
        </svg>
      );

    case 'furn-rug-checker':
      return (
        <svg
          viewBox="0 0 180 64"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <clipPath id={`${uid}-clip`}>
              <path d="M22 10 L158 10 L169 52 L11 52 Z" />
            </clipPath>
          </defs>
          <ellipse cx="90" cy="57" rx="82" ry="6" fill="#0F172A" fillOpacity="0.35" />
          <path
            d="M22 10 L158 10 L169 52 L11 52 Z"
            fill={secondary}
          />
          <g clipPath={`url(#${uid}-clip)`}>
            {[0, 1, 2].map((row) =>
              [0, 1, 2, 3, 4, 5, 6, 7].map((col) => {
                const isAlt = (row + col) % 2 === 0;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={10 + col * 20}
                    y={10 + row * 14}
                    width="20"
                    height="14"
                    fill={isAlt ? accent : secondary}
                    fillOpacity={isAlt ? 0.95 : 0.9}
                  />
                );
              }),
            )}
          </g>
          {/* Crisp stitched frame */}
          <path
            d="M22 10 L158 10 L169 52 L11 52 Z"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Corner stars */}
          <circle cx="29" cy="17" r="2.2" fill="#FFE600" />
          <circle cx="151" cy="17" r="2.2" fill="#FFE600" />
          <circle cx="22" cy="45" r="2.2" fill="#FFE600" />
          <circle cx="158" cy="45" r="2.2" fill="#FFE600" />
        </svg>
      );

    case 'furn-rug-neon':
      return (
        <svg
          viewBox="0 0 180 64"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.55" />
              <stop offset="70%" stopColor={secondary} stopOpacity="0.88" />
              <stop offset="100%" stopColor="#090D16" stopOpacity="0.96" />
            </radialGradient>
          </defs>
          <ellipse cx="90" cy="56" rx="84" ry="7" fill={accent} fillOpacity="0.22" />
          {/* Hexagonal cyber mat */}
          <polygon
            points="32,10 148,10 172,32 148,54 32,54 8,32"
            fill={`url(#${uid}-glow)`}
            stroke={accent}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon
            points="40,17 140,17 159,32 140,47 40,47 21,32"
            fill="none"
            stroke={secondary}
            strokeWidth="1.6"
            strokeOpacity="0.9"
          />
          {/* Neon circuit traces */}
          <path
            d="M36 32 H66 L74 24 H106 L114 32 H144"
            stroke="#F0FDFA"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M66 32 L74 40 H106 L114 32"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="90" cy="32" r="5" fill={accent} stroke="#FFFFFF" strokeWidth="1.6" />
          <circle cx="36" cy="32" r="2.6" fill="#FFFFFF" />
          <circle cx="144" cy="32" r="2.6" fill="#FFFFFF" />
        </svg>
      );

    case 'furn-rug-tatami':
      return (
        <svg viewBox="0 0 180 64" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-tat`} x1="16" y1="10" x2="164" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={secondary} />
              <stop offset="55%" stopColor="#BEF264" />
              <stop offset="100%" stopColor="#A3E635" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="57" rx="82" ry="6" fill="#0F172A" fillOpacity="0.34" />
          {/* Dark green cloth tatami border */}
          <path d="M18 10 H162 L171 52 H9 Z" fill={accent} stroke="#14532D" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Inner woven reed mat */}
          <path d="M26 14 H154 L161 48 H19 Z" fill={`url(#${uid}-tat)`} stroke="#4D7C0F" strokeWidth="1.2" />
          {/* Fine bamboo weave lines */}
          {[20, 26, 32, 38, 44].map((y) => (
            <line key={y} x1="22" y1={y} x2="158" y2={y} stroke="#4D7C0F" strokeOpacity="0.26" strokeWidth="1.2" />
          ))}
          {/* Center split seam with green binding */}
          <line x1="90" y1="14" x2="90" y2="48" stroke={accent} strokeWidth="5" />
          <line x1="90" y1="14" x2="90" y2="48" stroke="#D9F99D" strokeWidth="1.2" strokeDasharray="3 3" />
          {/* Subtle zenith leaf emblem */}
          <ellipse cx="56" cy="31" rx="9" ry="4" transform="rotate(-14 56 31)" fill={accent} fillOpacity="0.24" />
          <ellipse cx="124" cy="31" rx="9" ry="4" transform="rotate(14 124 31)" fill={accent} fillOpacity="0.24" />
        </svg>
      );

    case 'furn-rug-cloud':
      return (
        <svg viewBox="0 0 180 64" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-cld`} x1="16" y1="10" x2="164" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor={secondary} />
              <stop offset="100%" stopColor={accent} stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="56" rx="80" ry="6.5" fill="#0F172A" fillOpacity="0.25" />
          {/* Fluffy cloud silhouette */}
          <path
            d="M36 52 C14 52 8 38 22 30 C24 14 48 10 62 19 C76 6 106 6 120 19 C136 10 158 16 158 30 C172 38 166 52 144 52 Z"
            fill={`url(#${uid}-cld)`}
            stroke={accent}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Plush inner shine */}
          <path
            d="M44 45 C30 45 27 36 37 31 C40 21 56 18 67 25 C78 16 102 16 113 25 C124 18 140 21 143 31 C153 36 150 45 136 45 Z"
            fill="#FFFFFF"
            fillOpacity="0.58"
          />
          {/* Tiny sky stars */}
          <circle cx="58" cy="34" r="2.2" fill={accent} />
          <circle cx="122" cy="34" r="2.2" fill={accent} />
          <polygon points="90,26 92.2,31.5 98,32 93.5,35.6 95,41 90,38 85,41 86.5,35.6 82,32 87.8,31.5" fill="#FEF08A" stroke={accent} strokeWidth="1" />
        </svg>
      );

    case 'furn-rug-royal-crest':
      return (
        <svg viewBox="0 0 180 64" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-rc`} x1="16" y1="8" x2="164" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#991B1B" />
              <stop offset="50%" stopColor={secondary} />
              <stop offset="100%" stopColor="#450A0A" />
            </linearGradient>
            <linearGradient id={`${uid}-rgold`} x1="20" y1="10" x2="160" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor={accent} />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="57" rx="84" ry="6.5" fill="#0F172A" fillOpacity="0.4" />
          {/* Gilded fringes */}
          {[18, 25, 32, 39, 46].map((y) => (
            <g key={y} stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round">
              <line x1="6" y1={y} x2="16" y2={y} />
              <line x1="164" y1={y} x2="174" y2={y} />
            </g>
          ))}
          <path d="M22 10 H158 L168 52 H12 Z" fill={`url(#${uid}-rc)`} stroke={`url(#${uid}-rgold)`} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M30 16 H150 L158 46 H22 Z" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeDasharray="6 3" />
          {/* Imperial medallion crest */}
          <ellipse cx="90" cy="31" rx="26" ry="13" fill={secondary} stroke="#FACC15" strokeWidth="2.4" />
          <path d="M77 35 L75 24 L84 29 L90 21 L96 29 L105 24 L103 35 Z" fill="#FEF08A" stroke="#92400E" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="90" cy="29" r="2.2" fill="#EF4444" />
          <circle cx="44" cy="31" r="3" fill="#FACC15" />
          <circle cx="136" cy="31" r="3" fill="#FACC15" />
        </svg>
      );

    /* =========================== SOFAS (120x80) =========================== */
    case 'furn-sofa-puff':
      return (
        <svg
          viewBox="0 0 120 80"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-puff`} cx="38%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
              <stop offset="35%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="72" rx="48" ry="6.5" fill="#0F172A" fillOpacity="0.34" />
          {/* Plush beanbag body */}
          <path
            d="M22 64 C14 54 16 28 32 18 C46 9 74 9 88 18 C104 28 106 54 98 64 C88 72 32 72 22 64 Z"
            fill={`url(#${uid}-puff)`}
            stroke="#FFFFFF"
            strokeOpacity="0.55"
            strokeWidth="2"
          />
          {/* Cozy seat dip & seam lines */}
          <path
            d="M31 38 C46 46 74 46 89 38"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M60 15 C58 32 58 50 60 67"
            stroke={secondary}
            strokeOpacity="0.35"
            strokeWidth="1.8"
            strokeDasharray="3 3"
          />
          {/* Highlight gloss */}
          <ellipse cx="44" cy="25" rx="12" ry="5" transform="rotate(-14 44 25)" fill="#FFFFFF" fillOpacity="0.28" />
          {/* Tufted center button */}
          <circle cx="60" cy="43" r="4" fill="#FFFBEB" stroke={secondary} strokeWidth="1.6" />
          {/* Little accent pillow */}
          <rect
            x="72"
            y="43"
            width="20"
            height="15"
            rx="6"
            transform="rotate(-12 72 43)"
            fill={secondary}
            stroke="#FFFBEB"
            strokeWidth="1.6"
          />
        </svg>
      );

    case 'furn-sofa-retro':
      return (
        <svg
          viewBox="0 0 120 80"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-body`} x1="16" y1="16" x2="104" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="74" rx="50" ry="5" fill="#0F172A" fillOpacity="0.32" />
          {/* Angled wooden mid-century legs */}
          <path d="M24 63 L19 73" stroke="#92400E" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M96 63 L101 73" stroke="#92400E" strokeWidth="4.5" strokeLinecap="round" />
          {/* Backrest */}
          <rect
            x="18"
            y="16"
            width="84"
            height="32"
            rx="10"
            fill={`url(#${uid}-body)`}
            stroke="#FFFBEB"
            strokeOpacity="0.4"
            strokeWidth="1.8"
          />
          {/* Tufted buttons on backrest */}
          {[36, 60, 84].map((x) => (
            <circle key={x} cx={x} cy="30" r="2.6" fill="#FEF3C7" stroke={secondary} strokeWidth="1.2" />
          ))}
          {/* Seat cushions */}
          <rect x="20" y="42" width="40" height="17" rx="6" fill={accent} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
          <rect x="60" y="42" width="40" height="17" rx="6" fill={accent} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
          {/* Curved armrests */}
          <rect x="10" y="34" width="14" height="27" rx="7" fill={secondary} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
          <rect x="96" y="34" width="14" height="27" rx="7" fill={secondary} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
          {/* Wooden base trim */}
          <rect x="16" y="58" width="88" height="6" rx="3" fill="#B45309" />
        </svg>
      );

    case 'furn-sofa-royal':
      return (
        <svg
          viewBox="0 0 120 80"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-velvet`} x1="20" y1="10" x2="100" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="74" rx="52" ry="5" fill="#0F172A" fillOpacity="0.36" />
          {/* Carved gilded feet */}
          <rect x="21" y="64" width="8" height="9" rx="3" fill="#F59E0B" />
          <rect x="91" y="64" width="8" height="9" rx="3" fill="#F59E0B" />
          {/* Royal scalloped crown backrest */}
          <path
            d="M18 44 V26 C18 18 32 16 42 20 C50 10 70 10 78 20 C88 16 102 18 102 26 V44 Z"
            fill={`url(#${uid}-velvet)`}
            stroke="#FACC15"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Crown jewel crest */}
          <polygon points="60,8 65,15 60,20 55,15" fill="#FFE600" stroke="#92400E" strokeWidth="1.2" />
          {/* Diamond quilting lines */}
          <path d="M36 24 L48 40 M60 20 L72 40 M60 20 L48 40 M84 24 L72 40" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Velvet seat */}
          <rect x="18" y="42" width="84" height="19" rx="7" fill={accent} stroke="#FACC15" strokeWidth="2.2" />
          {/* Rolled bolster armrests */}
          <circle cx="16" cy="48" r="10" fill={secondary} stroke="#FACC15" strokeWidth="2.2" />
          <circle cx="104" cy="48" r="10" fill={secondary} stroke="#FACC15" strokeWidth="2.2" />
          <circle cx="16" cy="48" r="3.5" fill="#FDE68A" />
          <circle cx="104" cy="48" r="3.5" fill="#FDE68A" />
          {/* Gold apron trim */}
          <rect x="18" y="59" width="84" height="6" rx="3" fill="#F59E0B" />
        </svg>
      );

    case 'furn-sofa-hammock':
      return (
        <svg viewBox="0 0 120 80" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-ham`} x1="18" y1="30" x2="102" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={secondary} />
              <stop offset="50%" stopColor={accent} />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="74" rx="50" ry="4.8" fill="#0F172A" fillOpacity="0.3" />
          {/* Wooden hammock stand frame */}
          <path d="M12 72 L24 22 M108 72 L96 22 M14 68 H106" stroke="#92400E" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          {/* Support ropes */}
          <line x1="24" y1="24" x2="36" y2="40" stroke="#FDE68A" strokeWidth="2.2" />
          <line x1="96" y1="24" x2="84" y2="40" stroke="#FDE68A" strokeWidth="2.2" />
          {/* Curved tropical striped cloth */}
          <path d="M26 30 C44 62 76 62 94 30 C82 36 38 36 26 30 Z" fill={`url(#${uid}-ham)`} stroke="#FFFBEB" strokeWidth="2" strokeLinejoin="round" />
          {/* Woven stripes */}
          <path d="M38 37 Q60 54 82 37" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M44 43 Q60 56 76 43" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {/* Cozy pillow */}
          <ellipse cx="38" cy="36" rx="9" ry="6" transform="rotate(24 38 36)" fill="#FFFBEB" stroke={accent} strokeWidth="1.8" />
          {/* Stand end caps */}
          <circle cx="24" cy="22" r="4" fill="#FACC15" stroke="#78350F" strokeWidth="1.4" />
          <circle cx="96" cy="22" r="4" fill="#FACC15" stroke="#78350F" strokeWidth="1.4" />
        </svg>
      );

    case 'furn-sofa-gaming':
      return (
        <svg viewBox="0 0 120 80" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-gam`} x1="18" y1="10" x2="102" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="74" rx="50" ry="5" fill="#0F172A" fillOpacity="0.4" />
          {/* Neon cyan underglow */}
          <ellipse cx="60" cy="67" rx="44" ry="4" fill={accent} fillOpacity="0.45" />
          {/* Feet */}
          <rect x="20" y="63" width="10" height="8" rx="2.5" fill="#0F172A" stroke={accent} strokeWidth="1.5" />
          <rect x="90" y="63" width="10" height="8" rx="2.5" fill="#0F172A" stroke={accent} strokeWidth="1.5" />
          {/* High ergonomic backrest */}
          <path d="M22 46 L18 18 C18 12 24 10 30 10 H90 C96 10 102 12 102 18 L98 46 Z" fill={`url(#${uid}-gam)`} stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
          {/* LED V-stripes */}
          <path d="M36 16 L46 42 M84 16 L74 42" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          {/* Headrest cushion */}
          <rect x="44" y="13" width="32" height="10" rx="5" fill="#1E293B" stroke="#22D3EE" strokeWidth="1.8" />
          {/* Seat cushions */}
          <rect x="18" y="42" width="84" height="20" rx="6" fill={`url(#${uid}-gam)`} stroke={accent} strokeWidth="2" />
          <line x1="60" y1="44" x2="60" y2="60" stroke="#475569" strokeWidth="1.8" />
          {/* Side gaming armrests */}
          <rect x="9" y="34" width="13" height="28" rx="5" fill={secondary} stroke={accent} strokeWidth="2" />
          <rect x="98" y="34" width="13" height="28" rx="5" fill={secondary} stroke={accent} strokeWidth="2" />
          <line x1="15.5" y1="39" x2="15.5" y2="57" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
          <line x1="104.5" y1="39" x2="104.5" y2="57" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'furn-sofa-club-lounge':
      return (
        <svg viewBox="0 0 120 80" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-clb`} x1="16" y1="12" x2="104" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="48%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <ellipse cx="60" cy="74" rx="53" ry="5.5" fill="#0F172A" fillOpacity="0.38" />
          {/* Gold brass tapered legs */}
          <rect x="20" y="63" width="8" height="10" rx="3" fill="#FACC15" stroke="#92400E" strokeWidth="1.2" />
          <rect x="92" y="63" width="8" height="10" rx="3" fill="#FACC15" stroke="#92400E" strokeWidth="1.2" />
          {/* Sculpted emerald VIP lounge backrest */}
          <path d="M16 44 C14 22 28 12 60 12 C92 12 106 22 104 44 Z" fill={`url(#${uid}-clb)`} stroke="#FACC15" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Vertical fluted velvet seams */}
          {[36, 48, 60, 72, 84].map((x) => (
            <line key={x} x1={x} y1="16" x2={x} y2="42" stroke={secondary} strokeOpacity="0.55" strokeWidth="2" />
          ))}
          {/* Velvet seat */}
          <rect x="16" y="42" width="88" height="20" rx="8" fill={accent} stroke="#FACC15" strokeWidth="2.2" />
          <rect x="24" y="45" width="72" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.22" />
          {/* Gold diamond VIP crest */}
          <polygon points="60,8 65,14 60,20 55,14" fill="#FEF08A" stroke="#92400E" strokeWidth="1.3" />
          {/* Curved plush armrests */}
          <rect x="9" y="34" width="14" height="28" rx="7" fill={secondary} stroke="#FACC15" strokeWidth="2" />
          <rect x="97" y="34" width="14" height="28" rx="7" fill={secondary} stroke="#FACC15" strokeWidth="2" />
          {/* Golden trim base */}
          <rect x="17" y="59" width="86" height="5" rx="2.5" fill="#FACC15" />
        </svg>
      );

    /* =========================== LAMPS (84x98) =========================== */
    case 'furn-lamp-cozy':
      return (
        <svg
          viewBox="0 0 84 98"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-halo`} cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
              <stop offset="60%" stopColor={accent} stopOpacity="0.22" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-shade`} x1="20" y1="24" x2="64" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="55%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          {/* Ambient warm glow */}
          <circle cx="42" cy="60" r="36" fill={`url(#${uid}-halo)`} />
          {/* Ceiling mount & cord */}
          <rect x="33" y="2" width="18" height="5" rx="2.5" fill={secondary} />
          <line x1="42" y1="7" x2="42" y2="26" stroke="#475569" strokeWidth="2.6" />
          {/* Brass socket cap */}
          <rect x="34" y="24" width="16" height="7" rx="3" fill="#D97706" />
          {/* Pleated cozy lantern shade */}
          <path
            d="M27 31 L57 31 L67 60 C67 64 17 64 17 60 Z"
            fill={`url(#${uid}-shade)`}
            stroke="#FFFBEB"
            strokeOpacity="0.7"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Pleat ribs */}
          <line x1="35" y1="32" x2="30" y2="60" stroke="#FFFBEB" strokeOpacity="0.45" strokeWidth="1.4" />
          <line x1="42" y1="32" x2="42" y2="61" stroke="#FFFBEB" strokeOpacity="0.45" strokeWidth="1.4" />
          <line x1="49" y1="32" x2="54" y2="60" stroke="#FFFBEB" strokeOpacity="0.45" strokeWidth="1.4" />
          {/* Warm glowing bulb peeking underneath */}
          <circle cx="42" cy="65" r="7" fill="#FEF08A" />
          <circle cx="42" cy="65" r="4" fill="#FFFFFF" />
        </svg>
      );

    case 'furn-lamp-pixel':
      return (
        <svg
          viewBox="0 0 84 98"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-px`} cx="50%" cy="55%" r="48%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.58" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="42" cy="54" r="38" fill={`url(#${uid}-px)`} />
          {/* Pixel cord */}
          <rect x="34" y="2" width="16" height="6" fill="#334155" />
          <rect x="39" y="8" width="6" height="18" fill="#64748B" />
          {/* Stepped 8-bit block lantern */}
          <rect x="26" y="26" width="32" height="6" fill={secondary} />
          <rect x="20" y="32" width="44" height="32" fill={secondary} stroke="#F8FAFC" strokeWidth="2" />
          {/* Pixel glowing core */}
          <rect x="26" y="38" width="32" height="20" fill={accent} />
          <rect x="34" y="42" width="16" height="12" fill="#FFFBEB" />
          <rect x="38" y="45" width="8" height="6" fill="#FFE600" />
          {/* Bottom pixel emitter teeth */}
          <rect x="26" y="64" width="8" height="6" fill={accent} />
          <rect x="38" y="64" width="8" height="8" fill="#FEF08A" />
          <rect x="50" y="64" width="8" height="6" fill={accent} />
          {/* Floating pixel sparkles */}
          <rect x="14" y="72" width="5" height="5" fill={accent} fillOpacity="0.8" />
          <rect x="65" y="70" width="5" height="5" fill="#FEF08A" fillOpacity="0.85" />
        </svg>
      );

    case 'furn-lamp-astral':
      return (
        <svg
          viewBox="0 0 84 98"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-ast`} cx="50%" cy="54%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.58" />
              <stop offset="55%" stopColor={accent} stopOpacity="0.28" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="42" cy="54" r="40" fill={`url(#${uid}-ast)`} />
          {/* Celestial hanger chain */}
          <rect x="33" y="2" width="18" height="5" rx="2.5" fill="#FACC15" />
          <line x1="42" y1="7" x2="42" y2="25" stroke="#FDE68A" strokeWidth="2" strokeDasharray="3 2" />
          {/* Outer golden orbit ring */}
          <circle cx="42" cy="50" r="24" stroke="#FACC15" strokeWidth="2.2" strokeOpacity="0.85" />
          {/* Crescent moon */}
          <path
            d="M46 31 C33 32 25 43 27 56 C29 66 40 72 52 67 C42 66 36 58 37 48 C38 40 41 34 46 31 Z"
            fill="#FEF08A"
            stroke="#F59E0B"
            strokeWidth="1.6"
          />
          {/* Glowing astral star inside crescent */}
          <polygon
            points="51,42 53.5,48 60,48.5 55,52.5 56.5,59 51,55.5 45.5,59 47,52.5 42,48.5 48.5,48"
            fill={accent}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          {/* Dangling mini star drops */}
          <line x1="25" y1="68" x2="25" y2="80" stroke="#FDE68A" strokeWidth="1.4" />
          <circle cx="25" cy="82" r="3" fill="#FEF08A" />
          <line x1="59" y1="68" x2="59" y2="83" stroke="#FDE68A" strokeWidth="1.4" />
          <circle cx="59" cy="85" r="3.2" fill={accent} stroke="#FFFFFF" strokeWidth="1" />
        </svg>
      );

    case 'furn-lamp-sakura':
      return (
        <svg viewBox="0 0 84 98" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <radialGradient id={`${uid}-skglow`} cx="50%" cy="54%" r="48%">
              <stop offset="0%" stopColor="#FBCFE8" stopOpacity="0.72" />
              <stop offset="65%" stopColor={accent} stopOpacity="0.22" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-sk`} cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#FFF1F2" />
              <stop offset="60%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </radialGradient>
          </defs>
          <circle cx="42" cy="54" r="38" fill={`url(#${uid}-skglow)`} />
          {/* Cord */}
          <rect x="34" y="2" width="16" height="5" rx="2.5" fill={secondary} />
          <line x1="42" y1="7" x2="42" y2="23" stroke="#475569" strokeWidth="2.4" />
          {/* Top & bottom lacquer caps */}
          <rect x="28" y="22" width="28" height="7" rx="3.5" fill={secondary} stroke="#FCE7F3" strokeWidth="1.2" />
          {/* Round paper lantern */}
          <ellipse cx="42" cy="52" rx="26" ry="24" fill={`url(#${uid}-sk)`} stroke={secondary} strokeWidth="2" />
          {/* Lantern ribs */}
          <path d="M18 44 Q42 36 66 44 M16 52 Q42 46 68 52 M19 61 Q42 56 65 61" stroke="#FCE7F3" strokeOpacity="0.55" strokeWidth="1.4" fill="none" />
          {/* Sakura blossom motifs */}
          <circle cx="34" cy="48" r="4.2" fill="#FFFFFF" fillOpacity="0.88" />
          <circle cx="51" cy="56" r="3.6" fill="#FFFFFF" fillOpacity="0.85" />
          <circle cx="42" cy="42" r="2.6" fill="#FEF08A" />
          {/* Bottom cap & silk tassel */}
          <rect x="30" y="73" width="24" height="6" rx="3" fill={secondary} />
          <line x1="42" y1="79" x2="42" y2="92" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="42" cy="83" r="2.6" fill="#FEF08A" />
        </svg>
      );

    case 'furn-lamp-lava':
      return (
        <svg viewBox="0 0 84 98" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-lv`} x1="28" y1="22" x2="56" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9333EA" />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
            <radialGradient id={`${uid}-lvglow`} cx="50%" cy="54%" r="48%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.62" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="42" cy="54" r="36" fill={`url(#${uid}-lvglow)`} />
          <rect x="34" y="2" width="16" height="5" rx="2.5" fill="#475569" />
          <line x1="42" y1="7" x2="42" y2="20" stroke="#64748B" strokeWidth="2.4" />
          {/* Chrome top cap */}
          <path d="M32 20 H52 L56 30 H28 Z" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Glass lava cylinder */}
          <path d="M28 30 H56 L61 72 H23 Z" fill={`url(#${uid}-lv)`} stroke="#FDE68A" strokeOpacity="0.7" strokeWidth="2" strokeLinejoin="round" />
          {/* Glowing floating lava blobs */}
          <ellipse cx="38" cy="64" rx="10" ry="7" fill={accent} />
          <ellipse cx="47" cy="49" rx="8" ry="10" fill="#FBBF24" />
          <circle cx="35" cy="40" r="5" fill={accent} />
          <circle cx="49" cy="66" r="4.5" fill="#FEF08A" />
          {/* Specular glass reflection */}
          <path d="M31 34 L27 68" stroke="#FFFFFF" strokeOpacity="0.48" strokeWidth="2.8" strokeLinecap="round" />
          {/* Chrome bottom cap */}
          <path d="M23 72 H61 L55 86 H29 Z" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="32" y="85" width="20" height="4" rx="2" fill="#475569" />
        </svg>
      );

    case 'furn-lamp-sun':
      return (
        <svg viewBox="0 0 84 98" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <radialGradient id={`${uid}-sung`} cx="50%" cy="54%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="40%" stopColor={accent} stopOpacity="0.48" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-sunb`} cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor={secondary} />
              <stop offset="100%" stopColor={accent} />
            </radialGradient>
          </defs>
          <circle cx="42" cy="54" r="41" fill={`url(#${uid}-sung)`} />
          <rect x="33" y="2" width="18" height="5" rx="2.5" fill="#B45309" />
          <line x1="42" y1="7" x2="42" y2="22" stroke="#F59E0B" strokeWidth="2.6" />
          {/* Golden starburst rays */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="42"
              y1="54"
              x2={42 + Math.cos((deg * Math.PI) / 180) * 33}
              y2={54 + Math.sin((deg * Math.PI) / 180) * 33}
              stroke="#FACC15"
              strokeWidth={deg % 90 === 0 ? '4' : '2.8'}
              strokeLinecap="round"
            />
          ))}
          {/* Brass equatorial band */}
          <ellipse cx="42" cy="54" rx="25" ry="9" stroke="#B45309" strokeWidth="2" transform="rotate(-16 42 54)" />
          {/* Solar orb core */}
          <circle cx="42" cy="54" r="19" fill={`url(#${uid}-sunb)`} stroke="#FFFBEB" strokeWidth="2.4" />
          <ellipse cx="36" cy="47" rx="6" ry="3" transform="rotate(-24 36 47)" fill="#FFFFFF" fillOpacity="0.82" />
        </svg>
      );

    /* =========================== POSTERS (96x72) =========================== */
    case 'furn-poster-arrows':
      return (
        <svg
          viewBox="0 0 96 72"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          {/* Drop shadow */}
          <rect x="7" y="7" width="84" height="60" rx="7" fill="#0F172A" fillOpacity="0.35" />
          {/* Crisp frame */}
          <rect x="4" y="4" width="84" height="60" rx="6" fill={secondary} stroke="#F8FAFC" strokeWidth="3" />
          <rect x="10" y="10" width="72" height="48" rx="3" fill="#0F172A" />
          {/* Geometric puzzle arrows */}
          <path d="M19 25 H39 M34 19 L40 25 L34 31" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M55 18 V37 M49 32 L55 38 L61 32" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M74 44 H54 M59 38 L53 44 L59 50" stroke="#FFE600" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M35 50 V34 M29 39 L35 33 L41 39" stroke="#34D399" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Corner puzzle dots */}
          <circle cx="72" cy="20" r="3" fill={accent} />
          <circle cx="20" cy="48" r="3" fill="#F8FAFC" fillOpacity="0.6" />
        </svg>
      );

    case 'furn-poster-arcade':
      return (
        <svg
          viewBox="0 0 96 72"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-sun`} x1="46" y1="14" x2="46" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE600" />
              <stop offset="55%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <rect x="7" y="7" width="84" height="60" rx="7" fill="#0F172A" fillOpacity="0.38" />
          <rect x="4" y="4" width="84" height="60" rx="6" fill="#1E293B" stroke={accent} strokeWidth="3" />
          <rect x="10" y="10" width="72" height="48" rx="3" fill="#0B1120" />
          {/* Synthwave retro sun */}
          <circle cx="46" cy="34" r="17" fill={`url(#${uid}-sun)`} />
          {/* Horizontal scanline cuts */}
          <line x1="26" y1="36" x2="66" y2="36" stroke="#0B1120" strokeWidth="2.2" />
          <line x1="28" y1="42" x2="64" y2="42" stroke="#0B1120" strokeWidth="2.6" />
          <line x1="31" y1="47" x2="61" y2="47" stroke="#0B1120" strokeWidth="2.8" />
          {/* Perspective grid floor */}
          <path d="M12 56 L30 46 H62 L80 56" stroke="#38BDF8" strokeWidth="1.6" strokeOpacity="0.85" />
          <line x1="46" y1="46" x2="46" y2="56" stroke="#38BDF8" strokeWidth="1.4" />
          {/* Arcade star emblem */}
          <polygon points="46,20 48.5,25.5 54,26 50,29.5 51,35 46,32 41,35 42,29.5 38,26 43.5,25.5" fill="#FFFFFF" />
        </svg>
      );

    case 'furn-poster-galaxy':
      return (
        <svg
          viewBox="0 0 96 72"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="10" y1="10" x2="82" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#090D1F" />
              <stop offset="55%" stopColor={secondary} />
              <stop offset="100%" stopColor={accent} stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <rect x="7" y="7" width="84" height="60" rx="7" fill="#0F172A" fillOpacity="0.4" />
          <rect x="4" y="4" width="84" height="60" rx="6" fill="#0F172A" stroke="#FACC15" strokeWidth="2.8" />
          <rect x="10" y="10" width="72" height="48" rx="3" fill={`url(#${uid}-sky)`} />
          {/* Ringed planet */}
          <ellipse cx="47" cy="35" rx="23" ry="7" transform="rotate(-18 47 35)" stroke="#FEF08A" strokeWidth="2.2" />
          <circle cx="47" cy="35" r="11" fill={accent} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.4" />
          <path d="M26 42 C36 41 56 35 68 28" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
          {/* Stars & crescent moon */}
          <circle cx="22" cy="21" r="2.2" fill="#FFFFFF" />
          <circle cx="71" cy="20" r="3" fill="#FEF08A" />
          <circle cx="24" cy="48" r="1.6" fill="#38BDF8" />
          <circle cx="69" cy="47" r="1.8" fill="#FFFFFF" />
          <circle cx="36" cy="17" r="1.3" fill="#FDE68A" />
        </svg>
      );

    case 'furn-poster-cat':
      return (
        <svg viewBox="0 0 96 72" className={className} role="img" aria-label={label} fill="none">
          <rect x="7" y="7" width="84" height="60" rx="7" fill="#0F172A" fillOpacity="0.34" />
          <rect x="4" y="4" width="84" height="60" rx="6" fill={accent} stroke={secondary} strokeWidth="3" />
          <rect x="10" y="10" width="72" height="48" rx="3" fill={secondary} />
          {/* Warm cafe table */}
          <rect x="10" y="46" width="72" height="12" fill="#D97706" fillOpacity="0.4" />
          {/* Cute coffee cup with steam */}
          <path d="M54 34 H70 V44 C70 48 66 50 62 50 C58 50 54 48 54 44 Z" fill="#FFFFFF" stroke={accent} strokeWidth="2" />
          <path d="M70 37 C75 37 75 44 70 44" stroke={accent} strokeWidth="2" fill="none" />
          <path d="M59 30 Q57 25 60 22 M65 30 Q63 25 66 22" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {/* Cute smiling cat peeking */}
          <polygon points="24,28 22,16 33,23" fill={accent} />
          <polygon points="46,28 48,16 37,23" fill={accent} />
          <circle cx="35" cy="36" r="13" fill={accent} />
          <circle cx="30" cy="35" r="2" fill="#FFFBEB" />
          <circle cx="40" cy="35" r="2" fill="#FFFBEB" />
          <path d="M32 40 Q35 43 38 40" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <circle cx="26" cy="39" r="2.2" fill="#FB7185" fillOpacity="0.7" />
          <circle cx="44" cy="39" r="2.2" fill="#FB7185" fillOpacity="0.7" />
        </svg>
      );

    case 'furn-poster-trophy':
      return (
        <svg viewBox="0 0 96 72" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-trbg`} x1="10" y1="10" x2="82" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <rect x="7" y="7" width="84" height="60" rx="7" fill="#0F172A" fillOpacity="0.38" />
          <rect x="4" y="4" width="84" height="60" rx="6" fill={secondary} stroke={accent} strokeWidth="3" />
          <rect x="10" y="10" width="72" height="48" rx="3" fill={`url(#${uid}-trbg)`} />
          {/* Victory ribbons */}
          <path d="M36 56 L42 36 H50 L56 56 Z" fill="#EF4444" fillOpacity="0.75" />
          {/* Center gold trophy cup */}
          <path d="M34 19 H58 V30 C58 37 52 41 46 41 C40 41 34 37 34 30 Z" fill={accent} stroke="#FEF08A" strokeWidth="1.8" />
          <path d="M34 22 C28 22 28 30 34 30 M58 22 C64 22 64 30 58 30" stroke="#FEF08A" strokeWidth="2" fill="none" />
          <rect x="43" y="41" width="6" height="6" fill={accent} />
          <rect x="37" y="47" width="18" height="5" rx="2" fill="#FEF08A" />
          {/* Star on cup & corner sparkles */}
          <polygon points="46,24 47.6,27.8 51.6,28.2 48.6,30.8 49.4,34.6 46,32.6 42.6,34.6 43.4,30.8 40.4,28.2 44.4,27.8" fill="#FFFBEB" />
          <circle cx="22" cy="22" r="2.2" fill="#FEF08A" />
          <circle cx="70" cy="22" r="2.2" fill="#FEF08A" />
          <circle cx="24" cy="44" r="1.6" fill={accent} />
          <circle cx="68" cy="44" r="1.6" fill={accent} />
        </svg>
      );

    case 'furn-poster-window-space':
      return (
        <svg viewBox="0 0 96 72" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <radialGradient id={`${uid}-sp`} cx="45%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="65%" stopColor="#0F172A" />
              <stop offset="100%" stopColor={secondary} />
            </radialGradient>
            <clipPath id={`${uid}-pclip`}>
              <circle cx="48" cy="36" r="21" />
            </clipPath>
          </defs>
          <circle cx="50" cy="38" r="29" fill="#0F172A" fillOpacity="0.4" />
          {/* Heavy spacecraft porthole bezel */}
          <circle cx="48" cy="36" r="28" fill="#475569" stroke="#CBD5E1" strokeWidth="2.8" />
          {/* Rivets */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <circle
              key={deg}
              cx={48 + Math.cos((deg * Math.PI) / 180) * 24.2}
              cy={36 + Math.sin((deg * Math.PI) / 180) * 24.2}
              r="1.8"
              fill="#E2E8F0"
            />
          ))}
          {/* Outer space viewport */}
          <circle cx="48" cy="36" r="21" fill={`url(#${uid}-sp)`} stroke={accent} strokeWidth="2" />
          <g clipPath={`url(#${uid}-pclip)`}>
            {/* Curved blue planet horizon */}
            <circle cx="52" cy="60" r="22" fill={accent} />
            <path d="M32 52 Q48 44 68 50" stroke="#E0F2FE" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            {/* Distant stars & moon */}
            <circle cx="38" cy="26" r="2.2" fill="#FEF08A" />
            <circle cx="58" cy="23" r="1.6" fill="#FFFFFF" />
            <circle cx="48" cy="21" r="1.3" fill="#FFFFFF" />
            <circle cx="62" cy="34" r="3.4" fill="#CBD5E1" />
          </g>
          {/* Curved glass reflection */}
          <path d="M34 26 A16 16 0 0 1 48 18" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      );

    /* =========================== CORNERS (88x110) =========================== */
    case 'furn-corner-bonsai':
      return (
        <svg
          viewBox="0 0 88 110"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <ellipse cx="44" cy="102" rx="30" ry="5.5" fill="#0F172A" fillOpacity="0.34" />
          {/* Glazed ceramic bonsai pot */}
          <path d="M22 76 H66 L61 98 H27 Z" fill={secondary} stroke="#FFFBEB" strokeOpacity="0.55" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="18" y="71" width="52" height="7" rx="3.5" fill={secondary} stroke="#FFFBEB" strokeOpacity="0.6" strokeWidth="1.5" />
          {/* Soil */}
          <ellipse cx="44" cy="71" rx="20" ry="3.5" fill="#57534E" />
          {/* Sinuous bonsai trunk */}
          <path
            d="M44 71 C40 60 52 52 44 41 C38 34 45 27 42 22"
            stroke="#78350F"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path d="M45 50 C54 47 58 44 62 41" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M41 44 C32 42 28 38 25 35" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
          {/* Lush foliage puffs */}
          <ellipse cx="25" cy="34" rx="15" ry="10" fill={accent} />
          <ellipse cx="63" cy="39" rx="14" ry="9" fill={accent} />
          <ellipse cx="44" cy="21" rx="20" ry="13" fill={accent} />
          {/* Lighter leaf highlights */}
          <ellipse cx="40" cy="17" rx="11" ry="6" fill="#FFFFFF" fillOpacity="0.22" />
          <ellipse cx="22" cy="31" rx="7" ry="4" fill="#FFFFFF" fillOpacity="0.2" />
          {/* Tiny blossoms */}
          <circle cx="35" cy="22" r="2.6" fill="#FDE68A" />
          <circle cx="53" cy="19" r="2.4" fill="#FDE68A" />
          <circle cx="65" cy="37" r="2.2" fill="#FDE68A" />
        </svg>
      );

    case 'furn-corner-cabinet':
      return (
        <svg
          viewBox="0 0 88 110"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <ellipse cx="44" cy="103" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.34" />
          {/* Wooden feet */}
          <rect x="19" y="95" width="7" height="7" rx="2" fill="#78350F" />
          <rect x="62" y="95" width="7" height="7" rx="2" fill="#78350F" />
          {/* Bookcase carcass */}
          <rect x="14" y="20" width="60" height="77" rx="6" fill={accent} stroke={secondary} strokeOpacity="0.85" strokeWidth="2" />
          {/* Shelf niches */}
          <rect x="20" y="26" width="48" height="19" rx="2.5" fill="#0F172A" fillOpacity="0.6" />
          <rect x="20" y="50" width="48" height="19" rx="2.5" fill="#0F172A" fillOpacity="0.6" />
          <rect x="20" y="74" width="48" height="17" rx="2.5" fill={secondary} fillOpacity="0.3" stroke={secondary} strokeOpacity="0.65" strokeWidth="1.2" />
          {/* Books on top shelf */}
          <rect x="23" y="30" width="7" height="15" rx="1.5" fill={accent} />
          <rect x="31" y="28" width="6" height="17" rx="1.5" fill="#38BDF8" />
          <rect x="38" y="31" width="7" height="14" rx="1.5" fill="#FFE600" />
          <rect x="47" y="32" width="17" height="13" rx="2" fill="#F8FAFC" fillOpacity="0.85" />
          <circle cx="55.5" cy="38.5" r="3.2" fill={accent} />
          {/* Collectibles on middle shelf */}
          <rect x="24" y="55" width="14" height="14" rx="2.5" fill="#34D399" />
          <rect x="42" y="53" width="7" height="16" rx="1.5" fill="#FB7185" />
          <rect x="50" y="55" width="7" height="14" rx="1.5" fill={accent} />
          <rect x="58" y="52" width="7" height="17" rx="1.5" fill="#FBBF24" />
          {/* Bottom cabinet drawer knob */}
          <circle cx="44" cy="82.5" r="3" fill="#FEF08A" />
          {/* Cute mini plant on top */}
          <rect x="52" y="13" width="12" height="7" rx="2" fill="#D97706" />
          <circle cx="58" cy="10" r="6" fill="#10B981" />
        </svg>
      );

    case 'furn-corner-arcade':
      return (
        <svg
          viewBox="0 0 88 110"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <linearGradient id={`${uid}-crt`} x1="22" y1="30" x2="66" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <ellipse cx="44" cy="103" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.4" />
          {/* Cabinet silhouette */}
          <path
            d="M18 14 H70 L74 28 V60 L78 70 V99 H10 V70 L14 60 V28 Z"
            fill={secondary}
            stroke={accent}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Illuminated arcade marquee */}
          <rect x="20" y="17" width="48" height="10" rx="3" fill={accent} />
          <rect x="26" y="20" width="36" height="4" rx="2" fill="#FFFBEB" />
          {/* CRT Screen bezel & mini pixel screen */}
          <rect x="20" y="31" width="48" height="27" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1.6" />
          <rect x="24" y="34" width="40" height="21" rx="2.5" fill={`url(#${uid}-crt)`} />
          {/* Pixel invaders / arcade star on CRT */}
          <rect x="30" y="38" width="5" height="4" fill="#FFE600" />
          <rect x="41" y="38" width="5" height="4" fill="#F43F5E" />
          <rect x="52" y="38" width="5" height="4" fill="#34D399" />
          <polygon points="44,45 48,52 40,52" fill="#FFFFFF" />
          {/* Control deck: joystick & buttons */}
          <rect x="14" y="61" width="60" height="10" rx="3" fill="#1E293B" stroke={accent} strokeWidth="1.5" />
          <line x1="28" y1="65" x2="28" y2="57" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="28" cy="56" r="4.2" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="48" cy="66" r="3.2" fill="#FFE600" />
          <circle cx="58" cy="66" r="3.2" fill="#34D399" />
          {/* Coin door */}
          <rect x="26" y="77" width="36" height="17" rx="2.5" fill="#0F172A" stroke="#64748B" strokeWidth="1.4" />
          <rect x="32" y="81" width="8" height="9" rx="1.5" fill="#EF4444" />
          <rect x="48" y="81" width="8" height="9" rx="1.5" fill="#EF4444" />
        </svg>
      );

    case 'furn-corner-globe':
      return (
        <svg
          viewBox="0 0 88 110"
          className={className}
          role="img"
          aria-label={label}
          fill="none"
        >
          <defs>
            <radialGradient id={`${uid}-orb`} cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="32%" stopColor={accent} />
              <stop offset="80%" stopColor={secondary} />
              <stop offset="100%" stopColor="#090D1F" />
            </radialGradient>
            <radialGradient id={`${uid}-aura`} cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="44" cy="42" r="38" fill={`url(#${uid}-aura)`} />
          <ellipse cx="44" cy="102" rx="28" ry="5" fill="#0F172A" fillOpacity="0.36" />
          {/* Ornate brass pedestal */}
          <path d="M24 98 H64 L58 84 H30 Z" fill="#92400E" stroke="#FACC15" strokeWidth="2" strokeLinejoin="round" />
          <rect x="39" y="69" width="10" height="16" rx="3" fill="#D97706" stroke="#FDE68A" strokeWidth="1.4" />
          {/* Meridian cradle arc */}
          <path
            d="M44 12 A30 30 0 0 1 44 72"
            stroke="#FACC15"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Crystal magic globe */}
          <circle cx="44" cy="42" r="23" fill={`url(#${uid}-orb)`} stroke="#FEF08A" strokeWidth="2" />
          {/* Orbiting astral ring */}
          <ellipse
            cx="44"
            cy="42"
            rx="31"
            ry="9"
            transform="rotate(-22 44 42)"
            stroke="#FEF08A"
            strokeOpacity="0.85"
            strokeWidth="1.8"
          />
          {/* Star core inside globe */}
          <polygon
            points="44,30 46.8,37.2 54,38 48.5,42.8 50,50 44,46.2 38,50 39.5,42.8 34,38 41.2,37.2"
            fill="#FEF08A"
          />
          {/* Floating magic sparkles */}
          <circle cx="16" cy="26" r="2.4" fill="#FEF08A" />
          <circle cx="72" cy="24" r="2" fill="#FFFFFF" />
          <circle cx="70" cy="62" r="2.2" fill={accent} />
        </svg>
      );

    case 'furn-corner-vinyl':
      return (
        <svg viewBox="0 0 88 110" className={className} role="img" aria-label={label} fill="none">
          <ellipse cx="44" cy="103" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.36" />
          {/* Retro wooden legs */}
          <path d="M22 86 L17 101 M66 86 L71 101" stroke={secondary} strokeWidth="5.5" strokeLinecap="round" />
          {/* Console cabinet */}
          <rect x="13" y="48" width="62" height="40" rx="6" fill="#9A3412" stroke="#FDE68A" strokeOpacity="0.7" strokeWidth="2" />
          {/* Record sleeve shelf */}
          <rect x="19" y="57" width="50" height="25" rx="3" fill={secondary} />
          <rect x="23" y="60" width="7" height="20" rx="1.5" fill={accent} />
          <rect x="31" y="59" width="7" height="21" rx="1.5" fill="#38BDF8" />
          <rect x="39" y="61" width="7" height="19" rx="1.5" fill="#FACC15" />
          <rect x="48" y="60" width="17" height="20" rx="2" fill="#FED7AA" />
          <circle cx="56.5" cy="70" r="4.5" fill={secondary} />
          <circle cx="56.5" cy="70" r="1.8" fill={accent} />
          {/* Turntable platter on top */}
          <rect x="16" y="34" width="56" height="15" rx="4" fill="#FDE68A" stroke={secondary} strokeWidth="2" />
          {/* Vinyl record */}
          <ellipse cx="39" cy="34" rx="18" ry="6" fill="#0F172A" stroke="#334155" strokeWidth="1.4" />
          <ellipse cx="39" cy="34" rx="6.5" ry="2.2" fill={accent} />
          <circle cx="39" cy="34" r="1.4" fill="#FFFBEB" />
          {/* Tone arm */}
          <circle cx="63" cy="30" r="4" fill="#CBD5E1" stroke="#334155" strokeWidth="1.4" />
          <path d="M63 30 L49 35" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" />
          {/* Floating music notes */}
          <circle cx="24" cy="18" r="3" fill={accent} />
          <path d="M27 18 V9 L35 12 V20" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="32" cy="20" r="2.8" fill={accent} />
        </svg>
      );

    case 'furn-corner-aquarium':
      return (
        <svg viewBox="0 0 88 110" className={className} role="img" aria-label={label} fill="none">
          <defs>
            <linearGradient id={`${uid}-aq`} x1="16" y1="22" x2="72" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor={accent} />
              <stop offset="100%" stopColor={secondary} />
            </linearGradient>
          </defs>
          <ellipse cx="44" cy="103" rx="34" ry="5.5" fill="#0F172A" fillOpacity="0.38" />
          {/* Stand cabinet */}
          <rect x="14" y="66" width="60" height="35" rx="5" fill={secondary} stroke="#38BDF8" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="20" y="73" width="22" height="21" rx="2.5" fill="#0F172A" fillOpacity="0.5" />
          <rect x="46" y="73" width="22" height="21" rx="2.5" fill="#0F172A" fillOpacity="0.5" />
          <circle cx="38" cy="83.5" r="2" fill="#E0F2FE" />
          <circle cx="50" cy="83.5" r="2" fill="#E0F2FE" />
          {/* Glass tank water */}
          <rect x="12" y="20" width="64" height="47" rx="5" fill={`url(#${uid}-aq)`} stroke="#E0F2FE" strokeWidth="2.6" />
          {/* LED light bar */}
          <rect x="16" y="16" width="56" height="5" rx="2.5" fill="#0F172A" />
          <rect x="22" y="19" width="44" height="2.4" rx="1" fill="#7DD3FC" />
          {/* Sandy seabed & corals */}
          <path d="M14 58 Q30 53 46 59 Q60 63 74 57 V65 H14 Z" fill="#FDE68A" />
          <path d="M24 58 C20 48 25 42 29 50 C31 43 36 47 31 58 Z" fill="#F472B6" />
          <path d="M58 58 Q56 46 60 39 M63 58 Q66 47 64 41" stroke="#34D399" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          {/* Cute orange clownfish */}
          <ellipse cx="44" cy="41" rx="8.5" ry="5.5" fill="#F97316" stroke="#FFFFFF" strokeWidth="1.2" />
          <polygon points="36,41 30,36 30,46" fill="#F97316" />
          <path d="M43 36 V46" stroke="#FFFFFF" strokeWidth="2.2" />
          <circle cx="48" cy="39.5" r="1.4" fill="#0F172A" />
          {/* Rising bubbles */}
          <circle cx="28" cy="31" r="2.4" stroke="#E0F2FE" strokeWidth="1.4" fill="none" />
          <circle cx="56" cy="29" r="2" stroke="#E0F2FE" strokeWidth="1.3" fill="none" />
          <circle cx="33" cy="26" r="1.5" fill="#FFFFFF" fillOpacity="0.8" />
          {/* Glass highlight */}
          <path d="M18 25 V55" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 88 110" className={className} role="img" aria-label={label} fill="none">
          <ellipse cx="44" cy="102" rx="28" ry="5" fill="#0F172A" fillOpacity="0.34" />
          <rect x="20" y="28" width="48" height="68" rx="10" fill={accent} stroke={secondary} strokeWidth="2.6" />
        </svg>
      );
  }
}

const TROPHY_COLORS: Record<
  Exclude<TrophyTier, 'none'>,
  { cup: string; rim: string; glow: string }
> = {
  gold: { cup: '#FACC15', rim: '#FEF08A', glow: 'rgba(250,204,21,0.75)' },
  silver: { cup: '#CBD5E1', rim: '#F8FAFC', glow: 'rgba(226,232,240,0.6)' },
  bronze: { cup: '#D97706', rim: '#FDBA74', glow: 'rgba(217,119,6,0.55)' },
};

function MiniTrophyCup({ tier }: { tier: TrophyTier }) {
  if (tier === 'none') {
    return (
      <svg viewBox="0 0 14 14" className="h-2.5 w-2.5 opacity-30" aria-hidden="true">
        <path
          d="M3 2 H11 V5.5 C11 7.8 9.2 9.2 7 9.2 C4.8 9.2 3 7.8 3 5.5 Z M6 9.2 H8 V11.5 H6 Z M4.5 11.5 H9.5 V13 H4.5 Z"
          fill="#94A3B8"
        />
      </svg>
    );
  }

  const palette = TROPHY_COLORS[tier];
  return (
    <svg
      viewBox="0 0 14 14"
      className="h-2.5 w-2.5"
      style={{ filter: `drop-shadow(0 0 3px ${palette.glow})` }}
      aria-hidden="true"
    >
      <path
        d="M3 2 H11 V5.5 C11 7.8 9.2 9.2 7 9.2 C4.8 9.2 3 7.8 3 5.5 Z"
        fill={palette.cup}
        stroke={palette.rim}
        strokeWidth="0.9"
      />
      <rect x="6" y="9" width="2" height="2.4" fill={palette.cup} />
      <rect x="4" y="11.2" width="6" height="1.8" rx="0.8" fill={palette.rim} />
    </svg>
  );
}

function TrophyShelf({ progress }: { progress: ProgressMap }) {
  const summary = getTrophySummary(progress);

  return (
    <div
      data-house-trophy-shelf="true"
      style={{ zIndex: 160 }}
      className="pointer-events-none absolute top-[10%] right-[4%] flex w-[92px] flex-col items-center rounded-xl border border-amber-300/45 bg-slate-950/75 px-1.5 pt-1.5 pb-1 shadow-md backdrop-blur-xs"
    >
      <div className="grid grid-cols-6 gap-[3px]">
        {summary.entries.map((entry) => (
          <div key={entry.gameId} className="flex items-center justify-center">
            <MiniTrophyCup tier={entry.tier} />
          </div>
        ))}
      </div>
      {/* Wooden shelf plank */}
      <div className="mt-1 h-[3px] w-full rounded-full bg-gradient-to-r from-amber-700 via-amber-500 to-amber-700" />
      <span className="mt-0.5 font-mono text-[13px] leading-none font-black text-amber-200">
        {summary.unlockedCount}/{summary.totalCount}
      </span>
    </div>
  );
}

/**
 * SVG colorido e tátil para os 3 objetos interativos da sala (Toca World):
 * Controle Arcade, Bola de Futebol e Petisco.
 */
export function HousePropSvg({
  propId,
  className = 'h-full w-full',
}: {
  propId: HousePropId;
  className?: string;
}) {
  switch (propId) {
    case 'gamepad':
      return (
        <svg viewBox="0 0 48 34" className={className} role="img" aria-label="Controle Arcade" fill="none">
          <ellipse cx="24" cy="31" rx="17" ry="2.6" fill="#0F172A" fillOpacity="0.34" />
          <path
            d="M12 7 H36 C41 7 44 12 43 19 L41.5 25 C40.8 28 37.5 29.5 34.8 28 L30.5 24 H17.5 L13.2 28 C10.5 29.5 7.2 28 6.5 25 L5 19 C4 12 7 7 12 7 Z"
            fill="#312E81"
            stroke="#C7D2FE"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="11.5" y="14.5" width="7" height="2.4" rx="1" fill="#F8FAFC" />
          <rect x="13.8" y="12.2" width="2.4" height="7" rx="1" fill="#F8FAFC" />
          <circle cx="33.5" cy="13.5" r="2" fill="#F43F5E" />
          <circle cx="37.2" cy="16.4" r="2" fill="#FACC15" />
          <circle cx="33.5" cy="19.3" r="2" fill="#22C55E" />
          <circle cx="29.8" cy="16.4" r="2" fill="#38BDF8" />
          <rect x="21" y="15.5" width="6" height="2" rx="1" fill="#94A3B8" />
        </svg>
      );
    case 'ball':
      return (
        <svg viewBox="0 0 40 40" className={className} role="img" aria-label="Bola de Futebol" fill="none">
          <ellipse cx="20" cy="36.5" rx="12" ry="2.6" fill="#0F172A" fillOpacity="0.34" />
          <circle cx="20" cy="19" r="14.5" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.2" />
          <polygon points="20,12 25.5,16 23.4,22.5 16.6,22.5 14.5,16" fill="#1E293B" />
          <path
            d="M20 12 V5 M25.5 16 L32 13.5 M23.4 22.5 L28 29 M16.6 22.5 L12 29 M14.5 16 L8 13.5"
            stroke="#1E293B"
            strokeWidth="1.6"
          />
          <circle cx="15" cy="12" r="3" fill="#FFFFFF" fillOpacity="0.45" />
        </svg>
      );
    case 'treat':
      return (
        <svg viewBox="0 0 46 30" className={className} role="img" aria-label="Petisco" fill="none">
          <ellipse cx="23" cy="27" rx="15" ry="2.4" fill="#0F172A" fillOpacity="0.32" />
          <path
            d="M12 11 C9.5 7 5 9 6 13 C4.2 15.5 6.8 21 11.2 18.8 L14 17.5 H32 L34.8 18.8 C39.2 21 41.8 15.5 40 13 C41 9 36.5 7 34 11 L32 12.5 H14 Z"
            fill="#FDE68A"
            stroke="#B45309"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M16 14.2 H30" stroke="#FFFBEB" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

interface HouseDecorLayerProps {
  equippedFurniture: Record<FurnitureSlot, string | null>;
  progress: ProgressMap;
  lampLit?: boolean;
  onToggleLamp?: () => void;
  onCornerClick?: () => void;
}

/**
 * Camada decorativa 2.5D da Minha Casa:
 * Usa `display: contents` para cada móvel participar diretamente do Y-sorting real do palco
 * (`poster: 150`, `trophyShelf: 160`, `lamp: 250`, `rug: 690`, `sofa: 735`, `corner: 755`).
 */
export function HouseDecorLayer({
  equippedFurniture,
  progress,
  lampLit = true,
  onToggleLamp,
  onCornerClick,
}: HouseDecorLayerProps) {
  return (
    <div data-house-decor-layer="true" className="contents">
      {/* Slot 1: Quadro / Pôster (parede esquerda, z=150) */}
      {equippedFurniture.poster && (
        <div
          data-house-slot="poster"
          data-equipped-item={equippedFurniture.poster}
          style={{ zIndex: 150 }}
          className="pointer-events-none absolute top-[12%] left-[8%] h-12 w-16"
        >
          <FurnitureSvgPreview
            itemId={equippedFurniture.poster}
            className="h-full w-full drop-shadow-[0_3px_5px_rgba(15,23,42,0.45)]"
          />
        </div>
      )}

      {/* Slot 2: Luminária pendente do teto (CLICÁVEL — liga/desliga luz quente, z=250) */}
      {equippedFurniture.lamp && (
        <button
          type="button"
          data-house-slot="lamp"
          data-house-lamp-toggle="true"
          data-equipped-item={equippedFurniture.lamp}
          aria-label={lampLit ? 'Apagar luminária' : 'Acender luminária'}
          aria-pressed={lampLit}
          style={{ zIndex: 250 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLamp?.();
          }}
          className="pointer-events-auto absolute top-0 right-[26%] h-16 w-14 cursor-pointer rounded-b-xl transition-transform hover:scale-105 active:scale-95"
        >
          {lampLit && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-9 left-1/2 h-24 w-28 -translate-x-1/2 rounded-full bg-amber-300/25 blur-md"
            />
          )}
          <FurnitureSvgPreview
            itemId={equippedFurniture.lamp}
            className={`relative z-10 h-full w-full transition-all ${
              lampLit
                ? 'drop-shadow-[0_4px_12px_rgba(250,204,21,0.75)]'
                : 'brightness-75 drop-shadow-[0_2px_4px_rgba(15,23,42,0.5)]'
            }`}
          />
        </button>
      )}

      {/* Estante de Troféus automática (parede superior direita, z=160) */}
      <TrophyShelf progress={progress} />

      {/* Slot 5: Tapete deitado no centro do piso (z=690 — sempre sob os pés) */}
      {equippedFurniture.rug && (
        <div
          data-house-slot="rug"
          data-equipped-item={equippedFurniture.rug}
          style={{ zIndex: 690 }}
          className="pointer-events-none absolute bottom-[7%] left-1/2 h-11 w-48 -translate-x-1/2"
        >
          <FurnitureSvgPreview
            itemId={equippedFurniture.rug}
            className="h-full w-full"
          />
        </div>
      )}

      {/* Slot 3: Sofá apoiado no chão junto ao rodapé (z=735 — personagens y>74 passam NA FRENTE!) */}
      {equippedFurniture.sofa && (
        <div
          data-house-slot="sofa"
          data-equipped-item={equippedFurniture.sofa}
          style={{ zIndex: 735 }}
          className="pointer-events-none absolute top-[74%] left-[6%] h-[72px] w-28 -translate-y-full"
        >
          {/* Sombra de contato no piso */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-1/2 h-3 w-[88%] -translate-x-1/2 rounded-full bg-slate-950/42 blur-[2px]"
          />
          <FurnitureSvgPreview
            itemId={equippedFurniture.sofa}
            className="relative z-10 h-full w-full drop-shadow-[0_4px_6px_rgba(15,23,42,0.38)]"
          />
        </div>
      )}

      {/* Slot 4: Cantinho apoiado no chão à direita (z=755 — clicável para reação!) */}
      {equippedFurniture.corner && (
        <button
          type="button"
          data-house-slot="corner"
          data-house-corner-interact="true"
          data-equipped-item={equippedFurniture.corner}
          aria-label="Interagir com o cantinho da casa"
          style={{ zIndex: 755 }}
          onClick={(e) => {
            e.stopPropagation();
            onCornerClick?.();
          }}
          className="pointer-events-auto absolute top-[76%] right-[5%] h-[84px] w-[70px] -translate-y-full cursor-pointer transition-transform hover:scale-105 active:scale-95"
        >
          {/* Sombra de contato no piso */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-1/2 h-3 w-[78%] -translate-x-1/2 rounded-full bg-slate-950/40 blur-[2px]"
          />
          <FurnitureSvgPreview
            itemId={equippedFurniture.corner}
            className="relative z-10 h-full w-full drop-shadow-[0_4px_6px_rgba(15,23,42,0.4)]"
          />
        </button>
      )}
    </div>
  );
}
