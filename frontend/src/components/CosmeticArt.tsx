import { useId } from 'react';
import { motion } from 'framer-motion';

export interface AvatarVectorArtProps {
  avatarId: string;
  mood?: 'idle' | 'happy' | 'sad';
  walking?: boolean;
  pose?: 'standing' | 'sitting' | 'pickedUp';
  className?: string;
}

export interface PetVectorArtProps {
  petId: string;
  mood?: 'idle' | 'happy' | 'sad';
  walking?: boolean;
  pose?: 'standing' | 'sitting' | 'pickedUp';
  className?: string;
}

const OUTLINE = '#1E1B18';

function useSafeId(): string {
  const raw = useId();
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

interface FaceProps {
  mood: 'idle' | 'happy' | 'sad';
  eyeColor?: string;
  cx?: number;
  cy?: number;
  spread?: number;
  blushColor?: string;
  mouthColor?: string;
  eyeScale?: number;
  eyepatchSide?: 'left' | 'right';
}

function ChibiEyesAndMouth({
  mood,
  eyeColor = '#1E293B',
  cx = 60,
  cy = 60,
  spread = 13,
  blushColor = '#FB7185',
  mouthColor = '#9F1239',
  eyeScale = 1,
  eyepatchSide,
}: FaceProps) {
  const lx = cx - spread;
  const rx = cx + spread;
  const rxEye = 5.4 * eyeScale;
  const ryEye = 6.2 * eyeScale;

  const renderSingleEye = (x: number, side: 'left' | 'right') => {
    if (eyepatchSide === side) return null;
    if (mood === 'happy') {
      return (
        <path
          d={`M${x - rxEye} ${cy + 1} Q${x} ${cy - ryEye - 1} ${x + rxEye} ${cy + 1}`}
          stroke={OUTLINE}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      );
    }
    return (
      <g>
        <ellipse cx={x} cy={cy} rx={rxEye} ry={mood === 'sad' ? ryEye * 0.88 : ryEye} fill={OUTLINE} />
        <ellipse cx={x} cy={cy + 1.2 * eyeScale} rx={rxEye * 0.72} ry={ryEye * 0.62} fill={eyeColor} />
        <circle cx={x - 1.8 * eyeScale} cy={cy - 2 * eyeScale} r={2.2 * eyeScale} fill="#FFFFFF" />
        <circle cx={x + 1.8 * eyeScale} cy={cy + 2.2 * eyeScale} r={1 * eyeScale} fill="#FFFFFF" fillOpacity="0.9" />
      </g>
    );
  };

  return (
    <g>
      {/* Rosy cheeks */}
      <ellipse cx={lx - 5.5} cy={cy + 7.5} rx="5.2" ry="3" fill={blushColor} fillOpacity="0.52" />
      <ellipse cx={rx + 5.5} cy={cy + 7.5} rx="5.2" ry="3" fill={blushColor} fillOpacity="0.52" />

      {/* Eyes with subtle periodic blink */}
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        animate={
          mood === 'happy'
            ? undefined
            : { scaleY: [1, 1, 0.12, 1] }
        }
        transition={
          mood === 'happy'
            ? undefined
            : { duration: 4.2, times: [0, 0.9, 0.95, 1], repeat: Infinity, ease: 'easeInOut' }
        }
      >
        {renderSingleEye(lx, 'left')}
        {renderSingleEye(rx, 'right')}
      </motion.g>

      {/* Sad eyebrows */}
      {mood === 'sad' && (
        <g stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d={`M${lx - 5} ${cy - 8} L${lx + 4} ${cy - 11}`} />
          <path d={`M${rx + 5} ${cy - 8} L${rx - 4} ${cy - 11}`} />
        </g>
      )}

      {/* Mouth */}
      {mood === 'happy' ? (
        <path
          d={`M${cx - 6.5} ${cy + 9} Q${cx} ${cy + 18} ${cx + 6.5} ${cy + 9} Z`}
          fill={mouthColor}
          stroke={OUTLINE}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ) : mood === 'sad' ? (
        <path
          d={`M${cx - 5.5} ${cy + 14} Q${cx} ${cy + 9} ${cx + 5.5} ${cy + 14}`}
          stroke={OUTLINE}
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d={`M${cx - 4.5} ${cy + 10.5} Q${cx} ${cy + 14.5} ${cx + 4.5} ${cy + 10.5}`}
          stroke={OUTLINE}
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
}

interface LegsProps {
  leftColor: string;
  rightColor?: string;
  shoeColor: string;
  shoeTrim?: string;
  walking: boolean;
  sitting: boolean;
  y?: number;
}

function ChibiLegs({
  leftColor,
  rightColor,
  shoeColor,
  shoeTrim = '#FFFFFF',
  walking,
  sitting,
  y = 112,
}: LegsProps) {
  if (sitting) {
    return (
      <g>
        <rect x="34" y={y + 10} width="20" height="13" rx="6.5" fill={leftColor} stroke={OUTLINE} strokeWidth="2.4" />
        <rect x="66" y={y + 10} width="20" height="13" rx="6.5" fill={rightColor ?? leftColor} stroke={OUTLINE} strokeWidth="2.4" />
        <ellipse cx="42" cy={y + 22} rx="10" ry="7" fill={shoeColor} stroke={OUTLINE} strokeWidth="2.4" />
        <ellipse cx="78" cy={y + 22} rx="10" ry="7" fill={shoeColor} stroke={OUTLINE} strokeWidth="2.4" />
        <path d={`M36 ${y + 20} Q42 ${y + 17} 47 ${y + 20}`} stroke={shoeTrim} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <path d={`M73 ${y + 20} Q78 ${y + 17} 84 ${y + 20}`} stroke={shoeTrim} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  return (
    <g>
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}
        animate={walking ? { rotate: [-14, 14, -14], y: [0, -2, 0] } : { rotate: 0, y: 0 }}
        transition={walking ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      >
        <rect x="42" y={y} width="14" height="22" rx="6" fill={leftColor} stroke={OUTLINE} strokeWidth="2.4" />
        <ellipse cx="47" cy={y + 25} rx="11.5" ry="6.8" fill={shoeColor} stroke={OUTLINE} strokeWidth="2.4" />
        <path d={`M39 ${y + 23} Q46 ${y + 19.5} 54 ${y + 23}`} stroke={shoeTrim} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </motion.g>
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}
        animate={walking ? { rotate: [14, -14, 14], y: [-2, 0, -2] } : { rotate: 0, y: 0 }}
        transition={walking ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
      >
        <rect x="64" y={y} width="14" height="22" rx="6" fill={rightColor ?? leftColor} stroke={OUTLINE} strokeWidth="2.4" />
        <ellipse cx="73" cy={y + 25} rx="11.5" ry="6.8" fill={shoeColor} stroke={OUTLINE} strokeWidth="2.4" />
        <path d={`M66 ${y + 23} Q74 ${y + 19.5} 81 ${y + 23}`} stroke={shoeTrim} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </motion.g>
    </g>
  );
}

/**
 * Ilustração vetorial Chibi Toy-3D HD para todos os 12 avatares do catálogo.
 */
export function AvatarVectorArt({
  avatarId,
  mood = 'idle',
  walking = false,
  pose = 'standing',
  className = 'h-full w-full',
}: AvatarVectorArtProps) {
  const uid = useSafeId();
  const sitting = pose === 'sitting';
  const armAnimLeft = walking
    ? { rotate: [16, -16, 16] }
    : mood === 'happy'
      ? { rotate: [-28, -42, -28] }
      : { rotate: 0 };
  const armAnimRight = walking
    ? { rotate: [-16, 16, -16] }
    : mood === 'happy'
      ? { rotate: [28, 42, 28] }
      : { rotate: 0 };
  const armTrans = walking
    ? { duration: 0.34, repeat: Infinity, ease: 'easeInOut' as const }
    : mood === 'happy'
      ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' as const }
      : { duration: 0.25 };

  const skinGrad = (
    <radialGradient id={`${uid}-skin`} cx="40%" cy="32%" r="68%">
      <stop offset="0%" stopColor="#FFF1E2" />
      <stop offset="68%" stopColor="#FFD2B0" />
      <stop offset="100%" stopColor="#F2AF82" />
    </radialGradient>
  );

  switch (avatarId) {
    /* 1. Haruto Boné — Boné vermelho + macacão azul clássico */
    case 'av-astro':
    default:
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Haruto Boné" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-cap`} x1="28" y1="12" x2="92" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF6B6B" />
              <stop offset="55%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
            <linearGradient id={`${uid}-ovr`} x1="36" y1="84" x2="84" y2="122" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="55%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <ChibiLegs leftColor="#1D4ED8" shoeColor="#7C2D12" shoeTrim="#FDE68A" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="24" y="88" width="16" height="24" rx="8" fill="#EF4444" stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="112" r="7.5" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="80" y="88" width="16" height="24" rx="8" fill="#EF4444" stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="89" cy="112" r="7.5" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Torso / Overalls */}
          <rect x="35" y="82" width="50" height="36" rx="14" fill="#EF4444" stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M37 96 H83 V110 C83 116 77 120 71 120 H49 C43 120 37 116 37 110 Z" fill={`url(#${uid}-ovr)`} stroke={OUTLINE} strokeWidth="2.4" />
          <rect x="42" y="83" width="8" height="17" rx="3" fill="#2563EB" stroke={OUTLINE} strokeWidth="2" />
          <rect x="70" y="83" width="8" height="17" rx="3" fill="#2563EB" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="46" cy="99" r="3.4" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.6" />
          <circle cx="74" cy="99" r="3.4" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.6" />
          {/* Ears */}
          <circle cx="29" cy="60" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.4" />
          <circle cx="91" cy="60" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.4" />
          {/* Head */}
          <circle cx="60" cy="57" r="30" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Hair tufts */}
          <path d="M32 50 C28 38 35 28 45 26 C55 24 72 24 80 30 C88 35 90 45 88 52 C80 42 44 40 32 50 Z" fill="#451A03" stroke={OUTLINE} strokeWidth="2.2" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#1D4ED8" cy={61} />
          {/* Red Toy-3D Cap */}
          <path d="M27 42 C27 19 42 12 60 12 C78 12 93 19 93 42 Z" fill={`url(#${uid}-cap)`} stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M28 41 C45 36 82 36 99 42 C104 44 102 49 94 50 C76 52 44 49 28 45 Z" fill="#DC2626" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="60" cy="27" r="8.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
          <path d="M56 30 L60 22 L64 30 M57.5 27.5 H62.5" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="46" cy="21" rx="9" ry="3.5" transform="rotate(-18 46 21)" fill="#FFFFFF" fillOpacity="0.4" />
        </svg>
      );

    /* 2. Luna Pop — Cabelo vibrante rosa/roxo + fone + vestido turquesa */
    case 'av-luna':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Luna Pop" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-hair`} x1="20" y1="14" x2="100" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="55%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#A21CAF" />
            </linearGradient>
            <linearGradient id={`${uid}-dress`} x1="32" y1="84" x2="88" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
          </defs>
          {/* Back hair pigtails */}
          <ellipse cx="22" cy="64" rx="13" ry="20" transform="rotate(14 22 64)" fill={`url(#${uid}-hair)`} stroke={OUTLINE} strokeWidth="2.6" />
          <ellipse cx="98" cy="64" rx="13" ry="20" transform="rotate(-14 98 64)" fill={`url(#${uid}-hair)`} stroke={OUTLINE} strokeWidth="2.6" />
          <ChibiLegs leftColor="#FFE4E6" shoeColor="#EC4899" shoeTrim="#FFFFFF" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="27" y="88" width="13" height="23" rx="6.5" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.3" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="80" y="88" width="13" height="23" rx="6.5" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.3" />
          </motion.g>
          {/* Turquoise pop dress */}
          <path d="M40 84 H80 L92 120 C72 126 48 126 28 120 Z" fill={`url(#${uid}-dress)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M35 113 Q60 119 85 113" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <polygon points="60,91 63,97 69,98 64.5,102 65.5,108 60,105 54.5,108 55.5,102 51,98 57,97" fill="#FEF08A" stroke={OUTLINE} strokeWidth="1.5" />
          {/* Head */}
          <circle cx="60" cy="56" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Bangs */}
          <path d="M29 52 C28 24 44 17 60 17 C76 17 92 24 91 52 C84 40 74 37 64 46 C55 36 41 37 29 52 Z" fill={`url(#${uid}-hair)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <ellipse cx="47" cy="27" rx="10" ry="3.5" transform="rotate(-14 47 27)" fill="#FFFFFF" fillOpacity="0.45" />
          {/* Cute pop headphones */}
          <path d="M27 52 C27 12 93 12 93 52" stroke="#1E293B" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <rect x="20" y="45" width="12" height="20" rx="6" fill="#22D3EE" stroke={OUTLINE} strokeWidth="2.3" />
          <rect x="88" y="45" width="12" height="20" rx="6" fill="#22D3EE" stroke={OUTLINE} strokeWidth="2.3" />
          <circle cx="26" cy="55" r="3" fill="#FEF08A" />
          <circle cx="94" cy="55" r="3" fill="#FEF08A" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#9333EA" cy={61} />
        </svg>
      );

    /* 3. Mecha Volt — Armadura branca/dourada + visor ciano + antena */
    case 'av-robo':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Mecha Volt" fill="none">
          <defs>
            <linearGradient id={`${uid}-armor`} x1="26" y1="22" x2="94" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="30" y1="78" x2="90" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Golden jetpack fins */}
          <path d="M26 88 L12 104 L26 112 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M94 88 L108 104 L94 112 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2.3" strokeLinejoin="round" />
          <ChibiLegs leftColor="#CBD5E1" shoeColor="#F59E0B" shoeTrim="#22D3EE" walking={walking} sitting={sitting} />
          {/* Mecha Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="20" y="84" width="16" height="27" rx="7" fill={`url(#${uid}-armor)`} stroke={OUTLINE} strokeWidth="2.5" />
            <circle cx="28" cy="112" r="7" fill="#334155" stroke={OUTLINE} strokeWidth="2.2" />
            <circle cx="28" cy="88" r="5" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="1.8" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="84" y="84" width="16" height="27" rx="7" fill={`url(#${uid}-armor)`} stroke={OUTLINE} strokeWidth="2.5" />
            <circle cx="92" cy="112" r="7" fill="#334155" stroke={OUTLINE} strokeWidth="2.2" />
            <circle cx="92" cy="88" r="5" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="1.8" />
          </motion.g>
          {/* Chestplate */}
          <rect x="33" y="80" width="54" height="36" rx="12" fill={`url(#${uid}-armor)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M40 86 H80 L74 102 H46 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="60" cy="94" r="6" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.8" />
          {/* Antenna */}
          <line x1="60" y1="24" x2="60" y2="11" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="9" r="5" fill="#22D3EE" stroke={OUTLINE} strokeWidth="2" />
          {/* Robot Helmet */}
          <rect x="27" y="25" width="66" height="53" rx="22" fill={`url(#${uid}-armor)`} stroke={OUTLINE} strokeWidth="2.8" />
          <rect x="20" y="45" width="9" height="16" rx="4" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2" />
          <rect x="91" y="45" width="9" height="16" rx="4" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2" />
          {/* Cyan LED Visor */}
          <rect x="34" y="38" width="52" height="27" rx="11" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.4" />
          {/* LED Eyes */}
          {mood === 'happy' ? (
            <g stroke="#22D3EE" strokeWidth="3.6" strokeLinecap="round" fill="none">
              <path d="M42 53 Q48 45 54 53" />
              <path d="M66 53 Q72 45 78 53" />
            </g>
          ) : (
            <g>
              <rect x="42" y="46" width="12" height={mood === 'sad' ? 8 : 11} rx="4" fill="#22D3EE" />
              <rect x="66" y="46" width="12" height={mood === 'sad' ? 8 : 11} rx="4" fill="#22D3EE" />
              <circle cx="45" cy="49" r="2" fill="#FFFFFF" />
              <circle cx="69" cy="49" r="2" fill="#FFFFFF" />
            </g>
          )}
          <rect x="40" y="29" width="22" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.8" />
        </svg>
      );

    /* 4. Kuro Ninja — Capuz sombrio + bandana prateada + cachecol violeta */
    case 'av-ninja':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Kuro Ninja" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-suit`} x1="30" y1="20" x2="90" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          {/* Flowing violet scarf tails */}
          <motion.path
            d="M78 82 C98 76 108 86 112 96 C98 92 90 98 80 96 Z"
            fill="#8B5CF6"
            stroke={OUTLINE}
            strokeWidth="2.2"
            strokeLinejoin="round"
            style={{ transformBox: 'fill-box', transformOrigin: '0% 50%' }}
            animate={{ rotate: walking ? [-10, 12, -10] : [-4, 5, -4] }}
            transition={{ duration: walking ? 0.38 : 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <ChibiLegs leftColor="#1E293B" shoeColor="#4C1D95" shoeTrim="#CBD5E1" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="24" y="88" width="15" height="24" rx="7" fill={`url(#${uid}-suit)`} stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="24" y="102" width="15" height="6" rx="2" fill="#8B5CF6" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="88" width="15" height="24" rx="7" fill={`url(#${uid}-suit)`} stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="81" y="102" width="15" height="6" rx="2" fill="#8B5CF6" />
          </motion.g>
          {/* Shinobi tunic */}
          <rect x="35" y="82" width="50" height="36" rx="13" fill={`url(#${uid}-suit)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M40 86 L60 105 L80 86" stroke="#8B5CF6" strokeWidth="4" strokeLinecap="round" fill="none" />
          <rect x="35" y="102" width="50" height="7" fill="#7C3AED" stroke={OUTLINE} strokeWidth="1.8" />
          <rect x="54" y="100" width="12" height="11" rx="3" fill="#CBD5E1" stroke={OUTLINE} strokeWidth="1.8" />
          {/* Hooded Head */}
          <circle cx="60" cy="56" r="31" fill={`url(#${uid}-suit)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Face opening */}
          <rect x="34" y="45" width="52" height="23" rx="11" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2" />
          {/* Silver headband */}
          <rect x="28" y="34" width="64" height="11" rx="5" fill="#7C3AED" stroke={OUTLINE} strokeWidth="2.2" />
          <rect x="44" y="32" width="32" height="14" rx="4" fill="#E2E8F0" stroke={OUTLINE} strokeWidth="2.2" />
          <circle cx="60" cy="39" r="3" fill="#334155" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#7C3AED" cy={57} />
          {/* Lower mask covering mouth */}
          <path d="M32 63 Q60 72 88 63 C85 80 73 86 60 86 C47 86 35 80 32 63 Z" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="45" cy="24" rx="10" ry="3.5" transform="rotate(-16 45 24)" fill="#FFFFFF" fillOpacity="0.22" />
        </svg>
      );

    /* 5. Ayla Exploradora — Chapéu aventureira + lenço + mochila */
    case 'av-wizard':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Ayla Exploradora" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-hat`} x1="22" y1="14" x2="98" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="60%" stopColor="#9A3412" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
          </defs>
          {/* Explorer backpack behind torso */}
          <rect x="26" y="84" width="68" height="32" rx="12" fill="#B45309" stroke={OUTLINE} strokeWidth="2.4" />
          <ChibiLegs leftColor="#78350F" shoeColor="#451A03" shoeTrim="#FDE68A" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="24" y="86" width="15" height="24" rx="7.5" fill="#FDE68A" stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="86" width="15" height="24" rx="7.5" fill="#FDE68A" stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="89" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Safari tunic */}
          <rect x="35" y="82" width="50" height="36" rx="13" fill="#FEF3C7" stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M40 84 H80 L60 100 Z" fill="#16A34A" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="35" y="102" width="50" height="7" fill="#78350F" stroke={OUTLINE} strokeWidth="1.8" />
          <rect x="55" y="100" width="10" height="10" rx="2.5" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.6" />
          {/* Hair sides */}
          <ellipse cx="32" cy="64" rx="9" ry="15" fill="#92400E" stroke={OUTLINE} strokeWidth="2.3" />
          <ellipse cx="88" cy="64" rx="9" ry="15" fill="#92400E" stroke={OUTLINE} strokeWidth="2.3" />
          {/* Head */}
          <circle cx="60" cy="57" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          <path d="M31 50 C34 33 86 33 89 50 C76 42 46 42 31 50 Z" fill="#92400E" stroke={OUTLINE} strokeWidth="2.2" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#15803D" cy={61} />
          {/* Wide adventurer hat */}
          <ellipse cx="60" cy="40" rx="46" ry="10" fill={`url(#${uid}-hat)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M34 39 C35 16 85 16 86 39 Z" fill={`url(#${uid}-hat)`} stroke={OUTLINE} strokeWidth="2.6" />
          <rect x="35" y="31" width="50" height="7" rx="3" fill="#F59E0B" stroke={OUTLINE} strokeWidth="1.8" />
          <circle cx="60" cy="34.5" r="4" fill="#16A34A" stroke="#FEF08A" strokeWidth="1.6" />
        </svg>
      );

    /* 6. Sir Arthur — Armadura real + elmo com pluma + escudo */
    case 'av-king':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Sir Arthur" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-steel`} x1="28" y1="18" x2="92" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="55%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id={`${uid}-gold`} x1="28" y1="20" x2="92" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Royal cape */}
          <path d="M34 82 H86 L96 122 Q60 130 24 122 Z" fill="#B91C1C" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
          <ChibiLegs leftColor="#94A3B8" shoeColor="#475569" shoeTrim="#FACC15" walking={walking} sitting={sitting} />
          {/* Left Shield Arm */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <path d="M12 86 H34 V104 C34 114 23 122 23 122 C23 122 12 114 12 104 Z" fill="#DC2626" stroke={`url(#${uid}-gold)`} strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M23 91 V115 M15 101 H31" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
          </motion.g>
          {/* Right Sword Arm */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="82" y="84" width="16" height="24" rx="7" fill={`url(#${uid}-steel)`} stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="94" y="54" width="6" height="44" rx="2" fill="#E2E8F0" stroke={OUTLINE} strokeWidth="1.8" />
            <rect x="88" y="92" width="18" height="5" rx="2.5" fill="#F59E0B" stroke={OUTLINE} strokeWidth="1.6" />
          </motion.g>
          {/* Royal armor torso */}
          <rect x="34" y="80" width="52" height="38" rx="13" fill={`url(#${uid}-steel)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M40 84 H80 V98 L60 112 L40 98 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="1.8" />
          <circle cx="60" cy="96" r="5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.6" />
          {/* Head */}
          <circle cx="60" cy="57" r="28" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.6" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#1E40AF" cy={61} />
          {/* Knight plume */}
          <path d="M60 8 C74 4 86 14 82 26 C72 22 64 22 60 26 Z" fill="#EF4444" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Helmet crown */}
          <path d="M28 52 C28 21 43 16 60 16 C77 16 92 21 92 52 L88 46 H32 Z" fill={`url(#${uid}-steel)`} stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M28 45 H92" stroke="#FACC15" strokeWidth="5.5" strokeLinecap="round" />
          <polygon points="50,24 55,14 60,21 65,14 70,24" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
          <ellipse cx="44" cy="28" rx="8" ry="3" transform="rotate(-18 44 28)" fill="#FFFFFF" fillOpacity="0.55" />
        </svg>
      );

    /* 7. Chef Brioche — Toque branco alto + avental + colher */
    case 'av-chef':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Chef Brioche" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-toque`} x1="30" y1="4" x2="90" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
          <ChibiLegs leftColor="#334155" shoeColor="#EA580C" shoeTrim="#FFFFFF" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="24" y="86" width="16" height="24" rx="8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="80" y="86" width="16" height="24" rx="8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2.4" />
            {/* Wooden spoon */}
            <rect x="92" y="68" width="5" height="36" rx="2" fill="#B45309" stroke={OUTLINE} strokeWidth="1.8" />
            <ellipse cx="94.5" cy="64" rx="7" ry="9" fill="#D97706" stroke={OUTLINE} strokeWidth="2" />
            <circle cx="89" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Chef coat & orange neckerchief */}
          <rect x="34" y="82" width="52" height="37" rx="14" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M40 94 H80 L84 120 H36 Z" fill="#FED7AA" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M42 84 H78 L60 95 Z" fill="#EA580C" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="52" cy="102" r="2.2" fill="#EA580C" />
          <circle cx="68" cy="102" r="2.2" fill="#EA580C" />
          <circle cx="52" cy="111" r="2.2" fill="#EA580C" />
          <circle cx="68" cy="111" r="2.2" fill="#EA580C" />
          {/* Head */}
          <circle cx="60" cy="59" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          <path d="M32 54 C33 42 46 39 60 39 C74 39 87 42 88 54 C76 47 44 47 32 54 Z" fill="#78350F" stroke={OUTLINE} strokeWidth="2" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#9A3412" cy={63} />
          {/* Cute tiny mustache accent on happy/idle */}
          {/* Puffy Chef Toque Hat */}
          <path d="M34 39 C22 36 22 18 39 17 C42 6 78 6 81 17 C98 18 98 36 86 39 Z" fill={`url(#${uid}-toque)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="33" y="34" width="54" height="11" rx="4" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2.4" />
          <line x1="48" y1="16" x2="48" y2="33" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="60" y1="14" x2="60" y2="33" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="72" y1="16" x2="72" y2="33" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    /* 8. Kaito Skate — Boné invertido + hoodie sky + shape */
    case 'av-skater':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Kaito Skate" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-hood`} x1="30" y1="80" x2="90" y2="122" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          {/* Skateboard tilted behind */}
          <g transform="rotate(-18 96 96)">
            <rect x="88" y="64" width="16" height="62" rx="8" fill="#F43F5E" stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="92" y="72" width="8" height="46" rx="4" fill="#FEF08A" />
            <circle cx="96" cy="76" r="4" fill="#0EA5E9" stroke={OUTLINE} strokeWidth="1.6" />
            <circle cx="96" cy="114" r="4" fill="#0EA5E9" stroke={OUTLINE} strokeWidth="1.6" />
          </g>
          <ChibiLegs leftColor="#1E293B" shoeColor="#0EA5E9" shoeTrim="#FFFFFF" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="23" y="86" width="16" height="25" rx="8" fill={`url(#${uid}-hood)`} stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="86" width="16" height="25" rx="8" fill={`url(#${uid}-hood)`} stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="89" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Oversized sky hoodie */}
          <rect x="33" y="82" width="54" height="37" rx="14" fill={`url(#${uid}-hood)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M44 102 H76 L73 114 H47 Z" fill="#0369A1" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M52 84 V95 M68 84 V95" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="52" cy="96" r="2.2" fill="#FEF08A" />
          <circle cx="68" cy="96" r="2.2" fill="#FEF08A" />
          {/* Head */}
          <circle cx="60" cy="57" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Spiky dark hair peeking in front */}
          <path d="M32 48 L38 35 L48 44 L56 32 L66 44 L76 34 L88 48 C76 42 44 42 32 48 Z" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#0284C7" cy={61} />
          {/* Backwards Snapback Cap */}
          <path d="M30 41 C30 19 44 14 60 14 C76 14 90 19 90 41 Z" fill="#0EA5E9" stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M32 39 L15 41 C11 42 12 48 18 48 L38 45 Z" fill="#0369A1" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="44" y="29" width="32" height="10" rx="5" fill="#FEF08A" stroke={OUTLINE} strokeWidth="2" />
          <ellipse cx="64" cy="21" rx="10" ry="3.5" fill="#FFFFFF" fillOpacity="0.4" />
        </svg>
      );

    /* 9. Sora Arcana — Chapéu estelar + manto violeta + cajado luminoso */
    case 'av-mage':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Sora Arcana" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-robe`} x1="28" y1="80" x2="92" y2="128" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A78BFA" />
              <stop offset="55%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#3B0764" />
            </linearGradient>
            <radialGradient id={`${uid}-orb`} cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#67E8F9" />
              <stop offset="100%" stopColor="#6366F1" />
            </radialGradient>
          </defs>
          <ChibiLegs leftColor="#4C1D95" shoeColor="#312E81" shoeTrim="#FDE68A" walking={walking} sitting={sitting} />
          {/* Left arm */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="25" y="86" width="14" height="24" rx="7" fill={`url(#${uid}-robe)`} stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="110" r="6.5" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2" />
          </motion.g>
          {/* Right staff arm */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="86" width="14" height="24" rx="7" fill={`url(#${uid}-robe)`} stroke={OUTLINE} strokeWidth="2.4" />
            <line x1="99" y1="54" x2="99" y2="132" stroke="#D97706" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="99" cy="48" r="9.5" fill={`url(#${uid}-orb)`} stroke="#FEF08A" strokeWidth="2.2" />
            <circle cx="99" cy="48" r="14" stroke="#67E8F9" strokeOpacity="0.45" strokeWidth="2" />
          </motion.g>
          {/* Starry robe */}
          <path d="M38 82 H82 L94 122 C72 129 48 129 26 122 Z" fill={`url(#${uid}-robe)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M32 115 Q60 122 88 115" stroke="#FACC15" strokeWidth="3.2" fill="none" />
          <polygon points="60,91 63,98 70,99 65,104 66,111 60,107 54,111 55,104 50,99 57,98" fill="#FEF08A" stroke={OUTLINE} strokeWidth="1.4" />
          {/* Flowing lilac hair */}
          <ellipse cx="33" cy="65" rx="10" ry="18" fill="#C4B5FD" stroke={OUTLINE} strokeWidth="2.3" />
          <ellipse cx="87" cy="65" rx="10" ry="18" fill="#C4B5FD" stroke={OUTLINE} strokeWidth="2.3" />
          {/* Head */}
          <circle cx="60" cy="59" r="28" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#7C3AED" cy={63} />
          {/* Witch / Mage Starry Hat */}
          <ellipse cx="60" cy="41" rx="45" ry="11" fill={`url(#${uid}-robe)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M34 40 L58 6 C65 16 74 26 86 40 Z" fill={`url(#${uid}-robe)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M38 35 Q60 30 82 35" stroke="#FACC15" strokeWidth="4.8" fill="none" />
          <circle cx="56" cy="24" r="3.2" fill="#FEF08A" />
          <circle cx="70" cy="30" r="2.2" fill="#67E8F9" />
        </svg>
      );

    /* 10. Capitã Brisa — Chapéu pirata tricórnio + tapa-olho + capa marinha */
    case 'av-pirate':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Capitã Brisa" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-coat`} x1="28" y1="80" x2="92" y2="124" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="60%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#134E4A" />
            </linearGradient>
          </defs>
          {/* Flowing marine cape */}
          <path d="M34 82 H86 L97 122 Q60 130 23 122 Z" fill="#0F766E" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
          <ChibiLegs leftColor="#1E293B" shoeColor="#451A03" shoeTrim="#FACC15" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="23" y="86" width="16" height="24" rx="7.5" fill={`url(#${uid}-coat)`} stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="23" y="102" width="16" height="5" fill="#FACC15" />
            <circle cx="31" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="86" width="16" height="24" rx="7.5" fill={`url(#${uid}-coat)`} stroke={OUTLINE} strokeWidth="2.4" />
            <rect x="81" y="102" width="16" height="5" fill="#FACC15" />
            <circle cx="89" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Captain coat */}
          <rect x="35" y="82" width="50" height="36" rx="13" fill={`url(#${uid}-coat)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M51 82 H69 L66 116 H54 Z" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="1.8" />
          <rect x="35" y="103" width="50" height="7" fill="#78350F" stroke={OUTLINE} strokeWidth="1.8" />
          <rect x="54" y="101" width="12" height="11" rx="2.5" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.8" />
          {/* Hair waves */}
          <ellipse cx="32" cy="64" rx="10" ry="15" fill="#7C2D12" stroke={OUTLINE} strokeWidth="2.3" />
          <ellipse cx="88" cy="64" rx="10" ry="15" fill="#7C2D12" stroke={OUTLINE} strokeWidth="2.3" />
          {/* Head */}
          <circle cx="60" cy="58" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#0D9488" cy={62} eyepatchSide="right" />
          {/* Cute eyepatch */}
          <line x1="36" y1="45" x2="86" y2="62" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="73" cy="62" rx="8.5" ry="7.5" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.2" />
          <circle cx="71" cy="60" r="2" fill="#FFFFFF" fillOpacity="0.28" />
          {/* Tricorn Pirate Hat */}
          <path d="M16 42 C24 22 40 16 60 12 C80 16 96 22 104 42 C82 36 38 36 16 42 Z" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M20 40 C42 34 78 34 100 40" stroke="#FACC15" strokeWidth="3.5" fill="none" />
          {/* Cute anchor/compass badge */}
          <circle cx="60" cy="27" r="7" fill="#FEF08A" stroke={OUTLINE} strokeWidth="1.8" />
          <path d="M60 22 V32 M56 29 Q60 34 64 29 M57 25 H63" stroke="#0F766E" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );

    /* 11. Nova Clube — Exclusivo VIP Anual: jaqueta cyber esmeralda/dourada + visor holo */
    case 'av-club-cyber':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Nova Clube" fill="none">
          <defs>
            {skinGrad}
            <linearGradient id={`${uid}-jacket`} x1="26" y1="80" x2="94" y2="122" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="55%" stopColor="#059669" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <linearGradient id={`${uid}-holo`} x1="34" y1="48" x2="86" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#FEF08A" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.88" />
            </linearGradient>
          </defs>
          {/* Floating VIP Emerald Halo */}
          <ellipse cx="60" cy="14" rx="22" ry="5.5" stroke="#34D399" strokeWidth="3.2" />
          <ellipse cx="60" cy="14" rx="22" ry="5.5" stroke="#FEF08A" strokeWidth="1.4" strokeDasharray="6 4" />
          <ChibiLegs leftColor="#0F172A" shoeColor="#10B981" shoeTrim="#FEF08A" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="22" y="84" width="16" height="26" rx="8" fill={`url(#${uid}-jacket)`} stroke={OUTLINE} strokeWidth="2.5" />
            <rect x="22" y="100" width="16" height="5" fill="#FACC15" />
            <circle cx="30" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="82" y="84" width="16" height="26" rx="8" fill={`url(#${uid}-jacket)`} stroke={OUTLINE} strokeWidth="2.5" />
            <rect x="82" y="100" width="16" height="5" fill="#FACC15" />
            <circle cx="90" cy="111" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Cyber Club Jacket */}
          <rect x="33" y="80" width="54" height="38" rx="14" fill={`url(#${uid}-jacket)`} stroke={OUTLINE} strokeWidth="2.6" />
          <path d="M51 82 H69 L65 116 H55 Z" fill="#0F172A" stroke="#FACC15" strokeWidth="1.8" />
          <polygon points="60,89 65,97 60,105 55,97" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M33 88 Q60 76 87 88" stroke="#FACC15" strokeWidth="3.5" fill="none" />
          {/* Head */}
          <circle cx="60" cy="57" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Sleek futuristic hair */}
          <path d="M28 56 C27 25 45 19 60 19 C75 19 93 25 92 56 L86 46 C76 34 48 34 34 46 Z" fill="#064E3B" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M40 28 C52 24 68 24 80 28" stroke="#34D399" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#059669" cy={61} />
          {/* Translucent Holo Visor */}
          <rect x="32" y="51" width="56" height="16" rx="8" fill={`url(#${uid}-holo)`} fillOpacity="0.45" stroke="#34D399" strokeWidth="2.4" />
          <rect x="38" y="54" width="16" height="3.5" rx="2" fill="#FFFFFF" fillOpacity="0.8" />
          {/* VIP Ear pods */}
          <rect x="23" y="49" width="9" height="16" rx="4.5" fill="#FACC15" stroke={OUTLINE} strokeWidth="2" />
          <rect x="88" y="49" width="9" height="16" rx="4.5" fill="#FACC15" stroke={OUTLINE} strokeWidth="2" />
        </svg>
      );

    /* 12. Soberano Eterno — Exclusivo Vitalício: coroa flutuante + manto imperial + aura solar */
    case 'av-eternal-sovereign':
      return (
        <svg viewBox="0 0 120 150" className={className} role="img" aria-label="Soberano Eterno" fill="none">
          <defs>
            {skinGrad}
            <radialGradient id={`${uid}-aura`} cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.58" />
              <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-gold`} x1="28" y1="12" x2="92" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="48%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`${uid}-mantle`} x1="24" y1="80" x2="96" y2="132" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#450A0A" />
            </linearGradient>
          </defs>
          {/* Radiant Solar Halo behind head */}
          <circle cx="60" cy="58" r="46" fill={`url(#${uid}-aura)`} />
          <circle cx="60" cy="58" r="39" stroke="#FACC15" strokeWidth="2" strokeDasharray="5 5" strokeOpacity="0.8" />
          {/* Imperial Mantle */}
          <path d="M26 82 H94 L104 128 Q60 138 16 128 Z" fill={`url(#${uid}-mantle)`} stroke="#FACC15" strokeWidth="2.8" strokeLinejoin="round" />
          <ChibiLegs leftColor="#FEF3C7" shoeColor="#D97706" shoeTrim="#FEF08A" walking={walking} sitting={sitting} />
          {/* Arms */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '80% 15%' }} animate={armAnimLeft} transition={armTrans}>
            <rect x="23" y="84" width="16" height="25" rx="8" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="31" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 15%' }} animate={armAnimRight} transition={armTrans}>
            <rect x="81" y="84" width="16" height="25" rx="8" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2.4" />
            <circle cx="89" cy="110" r="7" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.2" />
          </motion.g>
          {/* Imperial Royal Robe & Ermine Trim */}
          <rect x="34" y="80" width="52" height="39" rx="14" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="2.6" />
          <rect x="32" y="79" width="56" height="10" rx="5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2.2" />
          <path d="M40 89 H80 L76 116 H44 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2" />
          <polygon points="60,93 64,101 60,109 56,101" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.8" />
          {/* Head */}
          <circle cx="60" cy="57" r="29" fill={`url(#${uid}-skin)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Golden-white royal hair */}
          <path d="M29 53 C29 25 46 21 60 21 C74 21 91 25 91 53 C82 40 42 40 29 53 Z" fill="#FEF3C7" stroke={OUTLINE} strokeWidth="2.4" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#D97706" cy={61} />
          {/* Floating Sovereign Crown */}
          <motion.g
            animate={{ y: [0, -3.5, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M38 24 L35 9 L49 17 L60 4 L71 17 L85 9 L82 24 Z" fill={`url(#${uid}-gold)`} stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="60" cy="14" r="3.4" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="45" cy="19" r="2.3" fill="#38BDF8" />
            <circle cx="75" cy="19" r="2.3" fill="#10B981" />
          </motion.g>
        </svg>
      );
  }
}

/**
 * Ilustração vetorial Chibi Toy-3D HD para todos os 12 pets do catálogo.
 */
export function PetVectorArt({
  petId,
  mood = 'idle',
  walking = false,
  pose = 'standing',
  className = 'h-full w-full',
}: PetVectorArtProps) {
  const uid = useSafeId();
  const sitting = pose === 'sitting';
  const earWiggle = walking ? { rotate: [-8, 8, -8] } : { rotate: [-2, 2, -2] };
  const tailWiggle = walking ? { rotate: [-18, 18, -18] } : { rotate: [-6, 8, -6] };
  const wingFlap = walking ? { rotate: [-20, 22, -20] } : { rotate: [-6, 10, -6] };

  switch (petId) {
    /* 1. Neko Kuro — Gatinho preto de olhos azuis brilhantes */
    case 'pet-cat':
    default:
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Neko Kuro" fill="none">
          <defs>
            <radialGradient id={`${uid}-fur`} cx="40%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="55%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>
          </defs>
          {/* Tail */}
          <motion.path
            d="M84 88 C104 82 108 58 96 52"
            stroke="#1E293B"
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
            style={{ transformBox: 'fill-box', transformOrigin: '10% 90%' }}
            animate={tailWiggle}
            transition={{ duration: walking ? 0.36 : 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Paws */}
          <ellipse cx="44" cy={sitting ? 100 : 103} rx="9" ry="7" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="76" cy={sitting ? 100 : 103} rx="9" ry="7" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.4" />
          {/* Chubby Body */}
          <ellipse cx="60" cy={sitting ? 84 : 80} rx="29" ry={sitting ? 22 : 25} fill={`url(#${uid}-fur)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="60" cy="86" rx="14" ry="11" fill="#94A3B8" fillOpacity="0.35" />
          {/* Ears */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '50% 90%' }} animate={earWiggle} transition={{ duration: 1.5, repeat: Infinity }}>
            <polygon points="30,45 26,14 50,30" fill={`url(#${uid}-fur)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="33,38 31,21 44,31" fill="#F472B6" />
            <polygon points="90,45 94,14 70,30" fill={`url(#${uid}-fur)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="87,38 89,21 76,31" fill="#F472B6" />
          </motion.g>
          {/* Head */}
          <ellipse cx="60" cy="52" rx="34" ry="28" fill={`url(#${uid}-fur)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="47" cy="34" rx="11" ry="4" transform="rotate(-14 47 34)" fill="#FFFFFF" fillOpacity="0.22" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#38BDF8" cy={52} spread={14} blushColor="#F472B6" eyeScale={1.08} />
          {/* Whiskers */}
          <g stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round">
            <line x1="20" y1="54" x2="32" y2="56" />
            <line x1="20" y1="62" x2="32" y2="61" />
            <line x1="100" y1="54" x2="88" y2="56" />
            <line x1="100" y1="62" x2="88" y2="61" />
          </g>
          {/* Bell collar */}
          <path d="M36 74 Q60 83 84 74" stroke="#EF4444" strokeWidth="4.8" strokeLinecap="round" fill="none" />
          <circle cx="60" cy="80" r="5" fill="#FACC15" stroke={OUTLINE} strokeWidth="1.6" />
        </svg>
      );

    /* 2. Shiba Turbo — Filhote Shiba caramelo */
    case 'pet-dog':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Shiba Turbo" fill="none">
          <defs>
            <radialGradient id={`${uid}-shiba`} cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          {/* Curly Shiba tail */}
          <motion.path
            d="M84 82 C106 76 108 54 92 52 C84 52 84 64 92 65"
            stroke="#F59E0B"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
            style={{ transformBox: 'fill-box', transformOrigin: '10% 90%' }}
            animate={tailWiggle}
            transition={{ duration: walking ? 0.3 : 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <ellipse cx="43" cy={sitting ? 100 : 103} rx="9.5" ry="7" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="77" cy={sitting ? 100 : 103} rx="9.5" ry="7" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="60" cy={sitting ? 84 : 80} rx="29" ry={sitting ? 22 : 25} fill={`url(#${uid}-shiba)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="60" cy="87" rx="16" ry="13" fill="#FFFBEB" />
          {/* Ears */}
          <polygon points="30,43 24,14 48,29" fill={`url(#${uid}-shiba)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="33,36 30,22 43,30" fill="#FFFBEB" />
          <polygon points="90,43 96,14 72,29" fill={`url(#${uid}-shiba)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="87,36 90,22 77,30" fill="#FFFBEB" />
          {/* Head */}
          <ellipse cx="60" cy="52" rx="35" ry="28" fill={`url(#${uid}-shiba)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Cream Shiba muzzle & eyebrows */}
          <ellipse cx="60" cy="63" rx="22" ry="14" fill="#FFFBEB" />
          <ellipse cx="46" cy="40" rx="5.5" ry="3.2" fill="#FFFBEB" />
          <ellipse cx="74" cy="40" rx="5.5" ry="3.2" fill="#FFFBEB" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#451A03" cy={52} spread={14} eyeScale={0.95} />
          <ellipse cx="60" cy="58" rx="4.5" ry="3.2" fill={OUTLINE} />
          {/* Red bandana */}
          <path d="M35 73 Q60 82 85 73 L60 91 Z" fill="#EF4444" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );

    /* 3. Coruja Sábia — Penas castanhas/creme + óculos dourados */
    case 'pet-owl':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Coruja Sábia" fill="none">
          <defs>
            <radialGradient id={`${uid}-owl`} cx="42%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="60%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </radialGradient>
          </defs>
          {/* Wings */}
          <motion.ellipse
            cx="26"
            cy="68"
            rx="12"
            ry="24"
            transform="rotate(18 26 68)"
            fill="#78350F"
            stroke={OUTLINE}
            strokeWidth="2.6"
            style={{ transformBox: 'fill-box', transformOrigin: '80% 20%' }}
            animate={wingFlap}
            transition={{ duration: walking ? 0.36 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.ellipse
            cx="94"
            cy="68"
            rx="12"
            ry="24"
            transform="rotate(-18 94 68)"
            fill="#78350F"
            stroke={OUTLINE}
            strokeWidth="2.6"
            style={{ transformBox: 'fill-box', transformOrigin: '20% 20%' }}
            animate={{ rotate: walking ? [20, -22, 20] : [6, -10, 6] }}
            transition={{ duration: walking ? 0.36 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Talons */}
          <ellipse cx="47" cy="102" rx="9" ry="5.5" fill="#F59E0B" stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="73" cy="102" rx="9" ry="5.5" fill="#F59E0B" stroke={OUTLINE} strokeWidth="2.2" />
          {/* Ear tufts */}
          <polygon points="34,32 28,12 48,22" fill="#78350F" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="86,32 92,12 72,22" fill="#78350F" stroke={OUTLINE} strokeWidth="2.4" strokeLinejoin="round" />
          {/* Round owl body */}
          <ellipse cx="60" cy="61" rx="34" ry="39" fill={`url(#${uid}-owl)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Belly feathers */}
          <ellipse cx="60" cy="76" rx="22" ry="20" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
          <path d="M48 73 Q52 77 56 73 M64 73 Q68 77 72 73 M54 83 Q60 88 66 83" stroke="#D97706" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Facial disc */}
          <circle cx="46" cy="46" r="14" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="74" cy="46" r="14" fill="#FFFBEB" stroke={OUTLINE} strokeWidth="2" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#D97706" cy={46} spread={14} mouthColor="#F59E0B" />
          {/* Beak */}
          <polygon points="55,52 65,52 60,62" fill="#F59E0B" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          {/* Wise gold glasses */}
          <circle cx="46" cy="46" r="13.5" stroke="#FACC15" strokeWidth="2.4" fill="none" />
          <circle cx="74" cy="46" r="13.5" stroke="#FACC15" strokeWidth="2.4" fill="none" />
          <line x1="59.5" y1="46" x2="60.5" y2="46" stroke="#FACC15" strokeWidth="2.6" />
        </svg>
      );

    /* 4. Kitsune Veloz — Raposa mística com múltiplas caudas */
    case 'pet-fox':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Kitsune Veloz" fill="none">
          <defs>
            <radialGradient id={`${uid}-fox`} cx="40%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="55%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#9A3412" />
            </radialGradient>
          </defs>
          {/* Twin fluffy tails */}
          <motion.g style={{ transformBox: 'fill-box', transformOrigin: '20% 80%' }} animate={tailWiggle} transition={{ duration: walking ? 0.34 : 1.7, repeat: Infinity }}>
            <path d="M80 86 C108 78 112 48 94 42 C82 54 84 70 80 86 Z" fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M94 42 C98 48 97 56 90 58 C88 52 90 46 94 42 Z" fill="#FFFBEB" />
          </motion.g>
          <path d="M36 86 C12 78 8 48 26 42 C38 54 36 70 36 86 Z" fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />
          <ellipse cx="44" cy="102" rx="8.5" ry="6.5" fill="#7C2D12" stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="76" cy="102" rx="8.5" ry="6.5" fill="#7C2D12" stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="60" cy={sitting ? 84 : 80} rx="27" ry={sitting ? 21 : 24} fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="60" cy="86" rx="15" ry="12" fill="#FFFBEB" />
          {/* Tall fox ears */}
          <polygon points="30,45 20,10 50,28" fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="33,38 26,18 45,30" fill="#FFFBEB" />
          <polygon points="90,45 100,10 70,28" fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="87,38 94,18 75,30" fill="#FFFBEB" />
          {/* Head */}
          <ellipse cx="60" cy="52" rx="34" ry="27" fill={`url(#${uid}-fox)`} stroke={OUTLINE} strokeWidth="2.8" />
          <path d="M27 56 C38 66 50 74 60 76 C70 74 82 66 93 56 C86 72 74 79 60 79 C46 79 34 72 27 56 Z" fill="#FFFBEB" />
          {/* Red shrine forehead mark */}
          <circle cx="60" cy="34" r="4" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.4" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#DC2626" cy={52} spread={14} />
          <ellipse cx="60" cy="59" rx="3.8" ry="2.8" fill={OUTLINE} />
        </svg>
      );

    /* 5. Robô Alu-64 — Autômato retrô com antena emissora */
    case 'pet-robot':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Robô Alu-64" fill="none">
          <defs>
            <linearGradient id={`${uid}-metal`} x1="26" y1="26" x2="94" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="55%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          {/* Floating antenna */}
          <line x1="60" y1="28" x2="60" y2="12" stroke="#64748B" strokeWidth="3.5" strokeLinecap="round" />
          <motion.circle
            cx="60"
            cy="10"
            r="5.5"
            fill="#22D3EE"
            stroke={OUTLINE}
            strokeWidth="2"
            animate={{ scale: [1, 1.25, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
          />
          {/* Hover thruster glow */}
          <ellipse cx="60" cy="105" rx="22" ry="6" fill="#22D3EE" fillOpacity="0.48" />
          {/* Little wheels / feet */}
          <rect x="40" y="92" width="12" height="12" rx="4" fill="#334155" stroke={OUTLINE} strokeWidth="2.2" />
          <rect x="68" y="92" width="12" height="12" rx="4" fill="#334155" stroke={OUTLINE} strokeWidth="2.2" />
          {/* Cube retro body */}
          <rect x="24" y="28" width="72" height="68" rx="22" fill={`url(#${uid}-metal)`} stroke={OUTLINE} strokeWidth="2.8" />
          <rect x="16" y="54" width="9" height="18" rx="4" fill="#06B6D4" stroke={OUTLINE} strokeWidth="2" />
          <rect x="95" y="54" width="9" height="18" rx="4" fill="#06B6D4" stroke={OUTLINE} strokeWidth="2" />
          {/* CRT Screen */}
          <rect x="33" y="38" width="54" height="36" rx="12" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.6" />
          {mood === 'happy' ? (
            <g stroke="#22D3EE" strokeWidth="3.4" strokeLinecap="round" fill="none">
              <path d="M41 56 Q47 48 53 56" />
              <path d="M67 56 Q73 48 79 56" />
            </g>
          ) : (
            <g>
              <circle cx="47" cy="54" r="6" fill="#22D3EE" />
              <circle cx="73" cy="54" r="6" fill="#22D3EE" />
              <circle cx="45" cy="52" r="2" fill="#FFFFFF" />
              <circle cx="71" cy="52" r="2" fill="#FFFFFF" />
            </g>
          )}
          <path d={mood === 'sad' ? 'M52 67 Q60 63 68 67' : 'M52 65 Q60 70 68 65'} stroke="#67E8F9" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* Chest badge */}
          <rect x="44" y="80" width="32" height="9" rx="4" fill="#0F172A" />
          <circle cx="51" cy="84.5" r="2.6" fill="#22C55E" />
          <circle cx="60" cy="84.5" r="2.6" fill="#FACC15" />
          <circle cx="69" cy="84.5" r="2.6" fill="#F43F5E" />
        </svg>
      );

    /* 6. Draco Melancia — Dragãozinho verde/rosa fofo */
    case 'pet-dragon':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Draco Melancia" fill="none">
          <defs>
            <radialGradient id={`${uid}-drag`} cx="38%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="60%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </radialGradient>
          </defs>
          {/* Little wings */}
          <motion.path
            d="M32 66 L12 46 L22 72 Z"
            fill="#F472B6"
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
            style={{ transformBox: 'fill-box', transformOrigin: '90% 80%' }}
            animate={wingFlap}
            transition={{ duration: walking ? 0.32 : 1.8, repeat: Infinity }}
          />
          <motion.path
            d="M88 66 L108 46 L98 72 Z"
            fill="#F472B6"
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
            style={{ transformBox: 'fill-box', transformOrigin: '10% 80%' }}
            animate={{ rotate: walking ? [20, -22, 20] : [6, -10, 6] }}
            transition={{ duration: walking ? 0.32 : 1.8, repeat: Infinity }}
          />
          {/* Tail */}
          <path d="M84 88 C102 88 110 74 102 68" stroke="#10B981" strokeWidth="10" strokeLinecap="round" fill="none" />
          {/* Little horns */}
          <polygon points="38,29 33,12 48,22" fill="#FEF08A" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="82,29 87,12 72,22" fill="#FEF08A" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Paws */}
          <ellipse cx="44" cy="102" rx="9" ry="6.5" fill="#059669" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="76" cy="102" rx="9" ry="6.5" fill="#059669" stroke={OUTLINE} strokeWidth="2.4" />
          {/* Body */}
          <ellipse cx="60" cy={sitting ? 84 : 81} rx="29" ry={sitting ? 21 : 24} fill={`url(#${uid}-drag)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Watermelon pink belly */}
          <ellipse cx="60" cy="86" rx="17" ry="13" fill="#FB7185" stroke="#FFFBEB" strokeWidth="2" />
          <circle cx="53" cy="84" r="1.7" fill="#1E293B" />
          <circle cx="67" cy="84" r="1.7" fill="#1E293B" />
          <circle cx="60" cy="91" r="1.7" fill="#1E293B" />
          {/* Head */}
          <ellipse cx="60" cy="50" rx="33" ry="27" fill={`url(#${uid}-drag)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="46" cy="33" rx="10" ry="3.5" transform="rotate(-14 46 33)" fill="#FFFFFF" fillOpacity="0.32" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#047857" cy={50} spread={14} blushColor="#FB7185" />
        </svg>
      );

    /* 7. Capivara Zen — Companheira marrom calma com laranjinha na cabeça */
    case 'pet-capy':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Capivara Zen" fill="none">
          <defs>
            <radialGradient id={`${uid}-capy`} cx="40%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="55%" stopColor="#B45309" />
              <stop offset="100%" stopColor="#78350F" />
            </radialGradient>
          </defs>
          <ellipse cx="42" cy="102" rx="9.5" ry="6.5" fill="#78350F" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="78" cy="102" rx="9.5" ry="6.5" fill="#78350F" stroke={OUTLINE} strokeWidth="2.4" />
          {/* Cozy potato body */}
          <ellipse cx="60" cy={sitting ? 82 : 79} rx="34" ry={sitting ? 23 : 26} fill={`url(#${uid}-capy)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="60" cy="87" rx="20" ry="12" fill="#FDE68A" fillOpacity="0.28" />
          {/* Cute round ears */}
          <circle cx="34" cy="32" r="7" fill="#92400E" stroke={OUTLINE} strokeWidth="2.4" />
          <circle cx="86" cy="32" r="7" fill="#92400E" stroke={OUTLINE} strokeWidth="2.4" />
          {/* Rounded capybara head */}
          <rect x="25" y="29" width="70" height="46" rx="22" fill={`url(#${uid}-capy)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Snout */}
          <ellipse cx="60" cy="60" rx="18" ry="11" fill="#78350F" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="53" cy="57" r="2.2" fill={OUTLINE} />
          <circle cx="67" cy="57" r="2.2" fill={OUTLINE} />
          <path d="M55 64 Q60 67 65 64" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Calm zen eyes */}
          {mood === 'sad' ? (
            <g stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M38 49 L46 47" />
              <path d="M82 49 L74 47" />
            </g>
          ) : (
            <g stroke={OUTLINE} strokeWidth="2.8" strokeLinecap="round" fill="none">
              <path d="M38 47 Q43 43 48 47" />
              <path d="M72 47 Q77 43 82 47" />
            </g>
          )}
          <ellipse cx="36" cy="56" rx="5" ry="2.8" fill="#FB7185" fillOpacity="0.48" />
          <ellipse cx="84" cy="56" rx="5" ry="2.8" fill="#FB7185" fillOpacity="0.48" />
          {/* Yuzu / Orange balanced on head */}
          <motion.g
            animate={{ y: walking ? [-2, 1, -2] : [0, -1, 0] }}
            transition={{ duration: walking ? 0.34 : 2.2, repeat: Infinity }}
          >
            <circle cx="60" cy="21" r="9.5" fill="#F97316" stroke={OUTLINE} strokeWidth="2.4" />
            <ellipse cx="57" cy="17" rx="3" ry="1.8" fill="#FEF08A" fillOpacity="0.65" />
            <path d="M60 12 Q67 6 70 12 Q65 15 60 12 Z" fill="#16A34A" stroke={OUTLINE} strokeWidth="1.6" />
          </motion.g>
        </svg>
      );

    /* 8. Panda Bambu — Fofinho P&B segurando bambu */
    case 'pet-panda':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Panda Bambu" fill="none">
          <defs>
            <radialGradient id={`${uid}-w`} cx="40%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </radialGradient>
          </defs>
          {/* Ears */}
          <circle cx="31" cy="27" r="11" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.6" />
          <circle cx="89" cy="27" r="11" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.6" />
          {/* Paws */}
          <ellipse cx="44" cy="102" rx="10" ry="7" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.4" />
          <ellipse cx="76" cy="102" rx="10" ry="7" fill="#1E293B" stroke={OUTLINE} strokeWidth="2.4" />
          {/* Body */}
          <ellipse cx="60" cy={sitting ? 84 : 81} rx="31" ry={sitting ? 22 : 25} fill={`url(#${uid}-w)`} stroke={OUTLINE} strokeWidth="2.8" />
          <path d="M31 74 Q60 88 89 74" stroke="#1E293B" strokeWidth="12" strokeLinecap="round" fill="none" />
          {/* Head */}
          <ellipse cx="60" cy="50" rx="34" ry="28" fill={`url(#${uid}-w)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Eye patches */}
          <ellipse cx="45" cy="50" rx="10.5" ry="9" transform="rotate(-18 45 50)" fill="#1E293B" />
          <ellipse cx="75" cy="50" rx="10.5" ry="9" transform="rotate(18 75 50)" fill="#1E293B" />
          {/* Shiny eyes */}
          {mood === 'happy' ? (
            <g stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" fill="none">
              <path d="M40 50 Q45 45 50 50" />
              <path d="M70 50 Q75 45 80 50" />
            </g>
          ) : (
            <g>
              <circle cx="46" cy="49" r="4.5" fill="#FFFFFF" />
              <circle cx="46" cy="49" r="2.2" fill="#0F172A" />
              <circle cx="74" cy="49" r="4.5" fill="#FFFFFF" />
              <circle cx="74" cy="49" r="2.2" fill="#0F172A" />
            </g>
          )}
          <ellipse cx="34" cy="58" rx="4.8" ry="2.6" fill="#FB7185" fillOpacity="0.55" />
          <ellipse cx="86" cy="58" rx="4.8" ry="2.6" fill="#FB7185" fillOpacity="0.55" />
          <ellipse cx="60" cy="58" rx="4.5" ry="3.2" fill="#1E293B" />
          {/* Bamboo stalk */}
          <line x1="94" y1="36" x2="88" y2="96" stroke="#16A34A" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M93 48 Q108 42 104 54 Q96 55 93 48 Z" fill="#4ADE80" stroke={OUTLINE} strokeWidth="1.6" />
          <path d="M91 66 Q78 60 81 70 Q87 72 91 66 Z" fill="#4ADE80" stroke={OUTLINE} strokeWidth="1.6" />
        </svg>
      );

    /* 9. Pinguim Polar — Azul ártico com cachecol */
    case 'pet-penguin':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Pinguim Polar" fill="none">
          <defs>
            <radialGradient id={`${uid}-peng`} cx="40%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0C4A6E" />
            </radialGradient>
          </defs>
          {/* Flippers */}
          <motion.ellipse
            cx="24"
            cy="72"
            rx="10"
            ry="20"
            transform="rotate(20 24 72)"
            fill="#0369A1"
            stroke={OUTLINE}
            strokeWidth="2.4"
            style={{ transformBox: 'fill-box', transformOrigin: '80% 20%' }}
            animate={wingFlap}
            transition={{ duration: walking ? 0.3 : 2, repeat: Infinity }}
          />
          <motion.ellipse
            cx="96"
            cy="72"
            rx="10"
            ry="20"
            transform="rotate(-20 96 72)"
            fill="#0369A1"
            stroke={OUTLINE}
            strokeWidth="2.4"
            style={{ transformBox: 'fill-box', transformOrigin: '20% 20%' }}
            animate={{ rotate: walking ? [20, -22, 20] : [6, -10, 6] }}
            transition={{ duration: walking ? 0.3 : 2, repeat: Infinity }}
          />
          {/* Orange webbed feet */}
          <ellipse cx="45" cy="102" rx="11" ry="6" fill="#F97316" stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="75" cy="102" rx="11" ry="6" fill="#F97316" stroke={OUTLINE} strokeWidth="2.2" />
          {/* Round egg body */}
          <ellipse cx="60" cy="63" rx="34" ry="39" fill={`url(#${uid}-peng)`} stroke={OUTLINE} strokeWidth="2.8" />
          {/* Snowy white belly & face heart */}
          <ellipse cx="60" cy="70" rx="23" ry="28" fill="#FFFFFF" />
          <circle cx="48" cy="46" r="12" fill="#FFFFFF" />
          <circle cx="72" cy="46" r="12" fill="#FFFFFF" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#0C4A6E" cy={46} spread={13} mouthColor="#F97316" />
          {/* Cute orange beak */}
          <ellipse cx="60" cy="54" rx="7" ry="4.5" fill="#F97316" stroke={OUTLINE} strokeWidth="2" />
          {/* Striped cozy scarf */}
          <path d="M31 66 Q60 76 89 66" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M31 66 Q60 76 89 66" stroke="#FEF08A" strokeWidth="9" strokeLinecap="round" strokeDasharray="7 8" fill="none" />
          <rect x="70" y="69" width="10" height="19" rx="4" fill="#EF4444" stroke={OUTLINE} strokeWidth="2" />
        </svg>
      );

    /* 10. Axolote Rosa — Guelras rosadas fofas + sorriso doce */
    case 'pet-axolotl':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Axolote Rosa" fill="none">
          <defs>
            <radialGradient id={`${uid}-axo`} cx="40%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FBCFE8" />
              <stop offset="55%" stopColor="#F472B6" />
              <stop offset="100%" stopColor="#DB2777" />
            </radialGradient>
          </defs>
          {/* Tail */}
          <motion.path
            d="M84 86 C108 82 112 62 100 58"
            stroke="#F472B6"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
            style={{ transformBox: 'fill-box', transformOrigin: '10% 85%' }}
            animate={tailWiggle}
            transition={{ duration: walking ? 0.34 : 1.9, repeat: Infinity }}
          />
          {/* Frilly external gills */}
          <g stroke={OUTLINE} strokeWidth="2" strokeLinecap="round">
            <path d="M27 42 L10 34" stroke="#EC4899" strokeWidth="7" />
            <path d="M26 52 L8 50" stroke="#EC4899" strokeWidth="7" />
            <path d="M29 61 L13 66" stroke="#EC4899" strokeWidth="7" />
            <path d="M93 42 L110 34" stroke="#EC4899" strokeWidth="7" />
            <path d="M94 52 L112 50" stroke="#EC4899" strokeWidth="7" />
            <path d="M91 61 L107 66" stroke="#EC4899" strokeWidth="7" />
          </g>
          {/* Tiny paws */}
          <ellipse cx="44" cy="101" rx="8.5" ry="6" fill="#F9A8D4" stroke={OUTLINE} strokeWidth="2.2" />
          <ellipse cx="76" cy="101" rx="8.5" ry="6" fill="#F9A8D4" stroke={OUTLINE} strokeWidth="2.2" />
          {/* Body */}
          <ellipse cx="60" cy={sitting ? 84 : 81} rx="27" ry={sitting ? 20 : 23} fill={`url(#${uid}-axo)`} stroke={OUTLINE} strokeWidth="2.6" />
          <ellipse cx="60" cy="85" rx="14" ry="11" fill="#FCE7F3" />
          {/* Big soft oval head */}
          <ellipse cx="60" cy="51" rx="35" ry="27" fill={`url(#${uid}-axo)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="48" cy="33" rx="12" ry="4" transform="rotate(-12 48 33)" fill="#FFFFFF" fillOpacity="0.48" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#831843" cy={52} spread={15} blushColor="#FB7185" eyeScale={0.95} />
        </svg>
      );

    /* 11. Fênix Solar — Exclusivo VIP Anual: asas de chamas/ouro flutuante */
    case 'pet-phoenix':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Fênix Solar" fill="none">
          <defs>
            <radialGradient id={`${uid}-aura`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.6" />
              <stop offset="65%" stopColor="#F97316" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-wing`} x1="10" y1="26" x2="110" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="58" r="52" fill={`url(#${uid}-aura)`} />
          {/* Flame Wings */}
          <motion.path
            d="M36 62 C18 48 6 28 18 22 C30 28 32 42 40 50 Z"
            fill={`url(#${uid}-wing)`}
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
            style={{ transformBox: 'fill-box', transformOrigin: '90% 80%' }}
            animate={wingFlap}
            transition={{ duration: walking ? 0.28 : 1.4, repeat: Infinity }}
          />
          <motion.path
            d="M84 62 C102 48 114 28 102 22 C90 28 88 42 80 50 Z"
            fill={`url(#${uid}-wing)`}
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
            style={{ transformBox: 'fill-box', transformOrigin: '10% 80%' }}
            animate={{ rotate: walking ? [20, -22, 20] : [6, -10, 6] }}
            transition={{ duration: walking ? 0.28 : 1.4, repeat: Infinity }}
          />
          {/* Flowing flame tail */}
          <path d="M46 92 C42 108 54 114 60 100 C66 114 78 108 74 92 Z" fill={`url(#${uid}-wing)`} stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Crown crest */}
          <path d="M50 28 L46 12 L56 22 L60 7 L64 22 L74 12 L70 28 Z" fill="#FEF08A" stroke={OUTLINE} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Glowing round body */}
          <ellipse cx="60" cy="63" rx="28" ry="32" fill={`url(#${uid}-wing)`} stroke={OUTLINE} strokeWidth="2.8" />
          <ellipse cx="60" cy="70" rx="16" ry="18" fill="#FEF08A" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#9A3412" cy={49} spread={12} blushColor="#EF4444" />
          <polygon points="56,55 64,55 60,64" fill="#FEF08A" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          {/* VIP spark */}
          <circle cx="24" cy="78" r="3" fill="#FEF08A" />
          <circle cx="96" cy="76" r="2.6" fill="#34D399" />
        </svg>
      );

    /* 12. Slime Coroa — Exclusivo Vitalício: gelatina dourada brilhante com coroa real */
    case 'pet-slime-crown':
      return (
        <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Slime Coroa" fill="none">
          <defs>
            <radialGradient id={`${uid}-slime`} cx="36%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#CA8A04" />
            </radialGradient>
            <radialGradient id={`${uid}-sglow`} cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="70" r="46" fill={`url(#${uid}-sglow)`} />
          {/* Jiggly golden slime drop body */}
          <motion.path
            d="M19 84 C19 52 38 35 60 35 C82 35 101 52 101 84 C101 100 84 106 60 106 C36 106 19 100 19 84 Z"
            fill={`url(#${uid}-slime)`}
            stroke={OUTLINE}
            strokeWidth="2.8"
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
            animate={walking ? { scaleY: [0.9, 1.08, 0.9], scaleX: [1.08, 0.93, 1.08] } : { scaleY: [1, 1.04, 1], scaleX: [1, 0.97, 1] }}
            transition={{ duration: walking ? 0.36 : 1.9, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Jelly specular gloss */}
          <ellipse cx="42" cy="54" rx="12" ry="6" transform="rotate(-24 42 54)" fill="#FFFFFF" fillOpacity="0.72" />
          <circle cx="32" cy="68" r="4" fill="#FFFFFF" fillOpacity="0.6" />
          <ChibiEyesAndMouth mood={mood} eyeColor="#92400E" cy={72} spread={15} blushColor="#F97316" />
          {/* Royal jeweled crown floating slightly */}
          <motion.g
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path d="M40 35 L36 16 L50 25 L60 11 L70 25 L84 16 L80 35 Z" fill="#F59E0B" stroke={OUTLINE} strokeWidth="2.6" strokeLinejoin="round" />
            <circle cx="60" cy="24" r="3.8" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="47" cy="28" r="2.6" fill="#38BDF8" />
            <circle cx="73" cy="28" r="2.6" fill="#10B981" />
          </motion.g>
          {/* Floating golden sparkles */}
          <circle cx="22" cy="40" r="3" fill="#FEF08A" />
          <circle cx="98" cy="36" r="2.6" fill="#FFFFFF" />
        </svg>
      );
  }
}
