import { useId } from 'react';
import { motion } from 'framer-motion';

export type CharacterMood = 'idle' | 'happy' | 'sad';

interface AvatarCharacterProps {
  avatarId: string;
  outfitId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  size?: number;
  className?: string;
}

interface PetCompanionProps {
  petId: string;
  mood?: CharacterMood;
  flipX?: boolean;
  size?: number;
  className?: string;
}

interface HomeSceneBackdropProps {
  compact?: boolean;
  className?: string;
}

const AVATAR_PALETTE: Record<
  string,
  {
    skinTop: string;
    skinBottom: string;
    blush: string;
    outline: string;
    irisTop: string;
    irisBottom: string;
  }
> = {
  'av-astro': {
    skinTop: '#FFE0BD',
    skinBottom: '#FDBA74',
    blush: '#FB7185',
    outline: '#3B2314',
    irisTop: '#2563EB',
    irisBottom: '#60A5FA',
  },
  'av-luna': {
    skinTop: '#FFE8D6',
    skinBottom: '#FED7AA',
    blush: '#F472B6',
    outline: '#4A154B',
    irisTop: '#9333EA',
    irisBottom: '#E879F9',
  },
  'av-robo': {
    skinTop: '#F8FAFC',
    skinBottom: '#CBD5E1',
    blush: '#38BDF8',
    outline: '#1E293B',
    irisTop: '#06B6D4',
    irisBottom: '#67E8F9',
  },
  'av-ninja': {
    skinTop: '#FFE0BD',
    skinBottom: '#FDBA74',
    blush: '#F43F5E',
    outline: '#0F172A',
    irisTop: '#059669',
    irisBottom: '#34D399',
  },
  'av-wizard': {
    skinTop: '#FFF1D6',
    skinBottom: '#FDE68A',
    blush: '#A78BFA',
    outline: '#2E1065',
    irisTop: '#7C3AED',
    irisBottom: '#C084FC',
  },
  'av-king': {
    skinTop: '#FFE0BD',
    skinBottom: '#FDBA74',
    blush: '#FB7185',
    outline: '#451A03',
    irisTop: '#D97706',
    irisBottom: '#FDE047',
  },
};

const OUTFIT_PALETTE: Record<
  string,
  {
    top: string;
    bottom: string;
    sleeve: string;
    accent: string;
    shoe: string;
    outline: string;
  }
> = {
  'out-casual': {
    top: '#3B82F6',
    bottom: '#1D4ED8',
    sleeve: '#2563EB',
    accent: '#38BDF8',
    shoe: '#EF4444',
    outline: '#1E3A8A',
  },
  'out-jersey': {
    top: '#22C55E',
    bottom: '#15803D',
    sleeve: '#16A34A',
    accent: '#FACC15',
    shoe: '#0F172A',
    outline: '#14532D',
  },
  'out-sailor': {
    top: '#1E3A8A',
    bottom: '#0F172A',
    sleeve: '#1E40AF',
    accent: '#FBBF24',
    shoe: '#1E293B',
    outline: '#0F172A',
  },
  'out-tuxedo': {
    top: '#334155',
    bottom: '#0F172A',
    sleeve: '#1E293B',
    accent: '#EF4444',
    shoe: '#0F172A',
    outline: '#020617',
  },
  'out-hoodie': {
    top: '#9333EA',
    bottom: '#6B21A8',
    sleeve: '#7E22CE',
    accent: '#22D3EE',
    shoe: '#EC4899',
    outline: '#3B0764',
  },
  'out-space': {
    top: '#F8FAFC',
    bottom: '#CBD5E1',
    sleeve: '#E2E8F0',
    accent: '#0EA5E9',
    shoe: '#F59E0B',
    outline: '#334155',
  },
  'out-samurai': {
    top: '#EF4444',
    bottom: '#991B1B',
    sleeve: '#DC2626',
    accent: '#FBBF24',
    shoe: '#450A0A',
    outline: '#450A0A',
  },
  'out-royal': {
    top: '#DC2626',
    bottom: '#991B1B',
    sleeve: '#B91C1C',
    accent: '#FACC15',
    shoe: '#78350F',
    outline: '#450A03',
  },
};

function ChibiEye({
  cx,
  cy,
  irisGradId,
  outline,
  mood,
}: {
  cx: number;
  cy: number;
  irisGradId: string;
  outline: string;
  mood: CharacterMood;
}) {
  if (mood === 'happy') {
    return (
      <path
        d={`M ${cx - 8} ${cy + 2} Q ${cx} ${cy - 8} ${cx + 8} ${cy + 2}`}
        stroke={outline}
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
      />
    );
  }

  return (
    <g>
      {/* Sclera branca */}
      <ellipse cx={cx} cy={cy} rx="7.6" ry="9.4" fill="#FFFFFF" />
      {/* Íris colorida vertical */}
      <ellipse cx={cx} cy={cy + 0.6} rx="5.8" ry="7.6" fill={`url(#${irisGradId})`} />
      {/* Pupila */}
      <ellipse cx={cx} cy={cy + 1} rx="3.1" ry="4.1" fill="#0F172A" />
      {/* Brilhos duplos estilo anime */}
      <circle cx={cx - 2.3} cy={cy - 3.1} r="2.3" fill="#FFFFFF" />
      <circle cx={cx + 2.4} cy={cy + 3.2} r="1.15" fill="#FFFFFF" opacity="0.92" />
      {/* Cílios superiores marcantes */}
      <path
        d={`M ${cx - 8.5} ${cy - 2.2} Q ${cx} ${cy - 11.2} ${cx + 8.5} ${cy - 2.2}`}
        stroke={outline}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {mood === 'sad' && (
        <ellipse cx={cx} cy={cy + 7.2} rx="4.6" ry="1.8" fill="#BAE6FD" opacity="0.85" />
      )}
    </g>
  );
}

/**
 * Personagem Chibi SVG estilo jogo mobile (proporções cabeça-corpo anime chibi,
 * olhos grandes brilhantes em gradiente, sombreado cel-shading e troca ao vivo de roupas).
 */
export function AvatarCharacter({
  avatarId,
  outfitId,
  mood = 'idle',
  flipX = false,
  size = 84,
  className = '',
}: AvatarCharacterProps) {
  const uid = useId().replace(/:/g, '');
  const skin = AVATAR_PALETTE[avatarId] ?? AVATAR_PALETTE['av-astro'];
  const outfit = OUTFIT_PALETTE[outfitId] ?? OUTFIT_PALETTE['out-casual'];
  const height = Math.round(size * (165 / 140));

  const bodyMotion =
    mood === 'happy'
      ? { y: [0, -8, 0], rotate: [0, -3.5, 3.5, 0] }
      : mood === 'sad'
        ? { y: [0, 3, 2] }
        : { y: [0, -2.5, 0] };

  const bodyTransition =
    mood === 'happy'
      ? { duration: 0.85, repeat: Infinity, ease: 'easeInOut' as const }
      : mood === 'sad'
        ? { duration: 1.8, repeat: Infinity, repeatType: 'reverse' as const }
        : { duration: 2.3, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.div
      animate={bodyMotion}
      transition={bodyTransition}
      style={{ width: size, height }}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 140 165"
        width={size}
        height={height}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={flipX ? { transform: 'scaleX(-1)' } : undefined}
        aria-label={`Avatar Chibi ${avatarId}`}
      >
        <defs>
          <linearGradient id={`skin-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={skin.skinTop} />
            <stop offset="100%" stopColor={skin.skinBottom} />
          </linearGradient>
          <linearGradient id={`outfit-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={outfit.top} />
            <stop offset="100%" stopColor={outfit.bottom} />
          </linearGradient>
          <linearGradient id={`iris-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={skin.irisTop} />
            <stop offset="100%" stopColor={skin.irisBottom} />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor="#FDE047" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
          </radialGradient>
        </defs>

        {mood === 'happy' && <circle cx="70" cy="78" r="64" fill={`url(#glow-${uid})`} />}

        {/* Sombra fofa */}
        <ellipse cx="70" cy="155" rx="30" ry="6" fill="#0F172A" opacity="0.28" />

        {/* Cabelo traseiro longo da Luna (marias-chiquinhas vibrantes) */}
        {avatarId === 'av-luna' && (
          <g stroke={skin.outline} strokeWidth="2.4">
            <path d="M35 55 Q15 68 20 98 Q32 95 38 78 Z" fill="#DB2777" />
            <path d="M105 55 Q125 68 120 98 Q108 95 102 78 Z" fill="#DB2777" />
            <path d="M34 45 Q24 85 38 96 L102 96 Q116 85 106 45 Z" fill="#BE185D" />
          </g>
        )}

        {/* Capa / Cachecol atrás do corpo */}
        {(outfitId === 'out-royal' || outfitId === 'out-samurai') && (
          <path
            d="M42 100 L24 146 Q70 156 116 146 L98 100 Z"
            fill={outfitId === 'out-royal' ? '#991B1B' : '#450A0A'}
            stroke={outfit.outline}
            strokeWidth="2.4"
          />
        )}
        {avatarId === 'av-ninja' && (
          <path
            d="M84 96 Q114 96 122 114 Q106 120 92 108 Z"
            fill="#EF4444"
            stroke="#0F172A"
            strokeWidth="2.2"
          />
        )}

        {/* Perninhas & Botas/Tênis Chibi */}
        <rect x="52" y="131" width="13" height="17" rx="6" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
        <rect x="75" y="131" width="13" height="17" rx="6" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
        <path
          d="M46 146 C46 139 67 139 67 148 L67 151 C67 153 46 153 46 150 Z"
          fill={outfit.shoe}
          stroke={outfit.outline}
          strokeWidth="2.2"
        />
        <path
          d="M73 146 C73 139 94 139 94 148 L94 151 C94 153 73 153 73 150 Z"
          fill={outfit.shoe}
          stroke={outfit.outline}
          strokeWidth="2.2"
        />
        {/* Sola branca chibi */}
        <path d="M47 150 L66 150" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M74 150 L93 150" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />

        {/* Braços & Mãozinhas */}
        {mood === 'happy' ? (
          <>
            <path d="M46 105 Q25 88 29 66" stroke={outfit.sleeve} strokeWidth="14" strokeLinecap="round" />
            <path d="M46 105 Q25 88 29 66" stroke={outfit.outline} strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.35" />
            <circle cx="29" cy="63" r="7" fill={`url(#skin-${uid})`} stroke={skin.outline} strokeWidth="2.2" />
            <path d="M94 105 Q115 88 111 66" stroke={outfit.sleeve} strokeWidth="14" strokeLinecap="round" />
            <circle cx="111" cy="63" r="7" fill={`url(#skin-${uid})`} stroke={skin.outline} strokeWidth="2.2" />
          </>
        ) : (
          <>
            <path d="M47 104 Q32 117 36 128" stroke={outfit.sleeve} strokeWidth="13" strokeLinecap="round" />
            <circle cx="36" cy="129" r="6.5" fill={`url(#skin-${uid})`} stroke={skin.outline} strokeWidth="2.2" />
            <path d="M93 104 Q108 117 104 128" stroke={outfit.sleeve} strokeWidth="13" strokeLinecap="round" />
            <circle cx="104" cy="129" r="6.5" fill={`url(#skin-${uid})`} stroke={skin.outline} strokeWidth="2.2" />
          </>
        )}

        {/* Tronco Chibi compacto com cel-shading */}
        <path
          d="M46 98 C46 94 94 94 94 98 L98 128 C98 135 88 138 70 138 C52 138 42 135 42 128 Z"
          fill={`url(#outfit-${uid})`}
          stroke={outfit.outline}
          strokeWidth="2.6"
        />
        {/* Sombreamento lateral cel-shade */}
        <path
          d="M84 97 L92 98 L96 128 Q91 135 80 136 Q87 124 84 97 Z"
          fill="#0F172A"
          opacity="0.14"
        />

        {/* Detalhes detalhados de cada Roupa */}
        {outfitId === 'out-casual' && (
          <>
            <path d="M56 96 Q70 105 84 96" stroke="#FFFFFF" strokeWidth="3" fill="none" />
            <circle cx="70" cy="117" r="9" fill={outfit.accent} stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M66 117 L74 117 M70 113 L70 121" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}
        {outfitId === 'out-jersey' && (
          <>
            <path d="M56 96 L70 108 L84 96" stroke="#FACC15" strokeWidth="3.2" fill="none" />
            <rect x="44" y="129" width="52" height="5" fill="#FACC15" opacity="0.9" />
            <text x="70" y="125" textAnchor="middle" fill="#FEF08A" fontSize="16" fontWeight="900" fontFamily="sans-serif">
              10
            </text>
          </>
        )}
        {outfitId === 'out-sailor' && (
          <>
            <path d="M47 97 L70 117 L93 97 L84 95 L70 107 L56 95 Z" fill="#F8FAFC" stroke="#0284C7" strokeWidth="1.8" />
            <path d="M62 114 L78 120 L78 114 L62 120 Z" fill="#FBBF24" />
            <rect x="44" y="127" width="52" height="4.5" fill="#FBBF24" />
          </>
        )}
        {outfitId === 'out-tuxedo' && (
          <>
            <path d="M55 96 L70 126 L85 96 Z" fill="#FFFFFF" />
            <path d="M62 101 L78 109 L78 101 L62 109 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.2" />
            <circle cx="70" cy="119" r="2" fill="#0F172A" />
          </>
        )}
        {outfitId === 'out-hoodie' && (
          <>
            <path d="M49 97 Q70 112 91 97" stroke="#E879F9" strokeWidth="3.4" fill="none" />
            <rect x="52" y="114" width="36" height="16" rx="6" fill="#581C87" stroke="#22D3EE" strokeWidth="1.8" />
            <line x1="62" y1="103" x2="62" y2="113" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="78" y1="103" x2="78" y2="113" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
        {outfitId === 'out-space' && (
          <>
            <rect x="54" y="103" width="32" height="16" rx="5" fill="#0EA5E9" stroke="#0F172A" strokeWidth="1.8" />
            <circle cx="62" cy="111" r="2.8" fill="#FDE047" />
            <circle cx="70" cy="111" r="2.8" fill="#4ADE80" />
            <circle cx="78" cy="111" r="2.8" fill="#F472B6" />
            <rect x="43" y="124" width="54" height="6" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
          </>
        )}
        {outfitId === 'out-samurai' && (
          <>
            <path d="M47 101 L93 101 M46 112 L94 112 M45 123 L95 123" stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="64" y="99" width="12" height="28" rx="3" fill="#1E293B" stroke="#FBBF24" strokeWidth="1.5" />
          </>
        )}
        {outfitId === 'out-royal' && (
          <>
            <path d="M46 97 Q70 111 94 97 L88 109 Q70 118 52 109 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
            <circle cx="56" cy="105" r="1.8" fill="#1E293B" />
            <circle cx="84" cy="105" r="1.8" fill="#1E293B" />
            <rect x="43" y="123" width="54" height="7" rx="2" fill="#FBBF24" />
            <circle cx="70" cy="126.5" r="5" fill="#38BDF8" stroke="#FFF" strokeWidth="1.5" />
          </>
        )}

        {/* Pescoço delicado */}
        <rect x="63" y="90" width="14" height="10" rx="4" fill={skin.skinBottom} />

        {/* Orelhinhas Chibi */}
        {avatarId !== 'av-robo' && (
          <>
            <ellipse cx="30" cy="64" rx="6" ry="8" fill={skin.skinBottom} stroke={skin.outline} strokeWidth="2.4" />
            <ellipse cx="110" cy="64" rx="6" ry="8" fill={skin.skinBottom} stroke={skin.outline} strokeWidth="2.4" />
          </>
        )}

        {/* Cabeça Chibi orgânica */}
        {avatarId === 'av-robo' ? (
          <g>
            <line x1="70" y1="24" x2="70" y2="12" stroke="#1E293B" strokeWidth="3.5" />
            <circle cx="70" cy="10" r="6" fill="#FACC15" stroke="#1E293B" strokeWidth="2.2" />
            <rect
              x="29"
              y="24"
              width="82"
              height="68"
              rx="26"
              fill={`url(#skin-${uid})`}
              stroke={skin.outline}
              strokeWidth="2.8"
            />
            <rect x="37" y="38" width="66" height="39" rx="16" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M43 43 Q60 39 74 43" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.25" />
          </g>
        ) : (
          <path
            d="M31 57 C31 25 109 25 109 57 C109 84 90 95 70 95 C50 95 31 84 31 57 Z"
            fill={`url(#skin-${uid})`}
            stroke={skin.outline}
            strokeWidth="2.8"
          />
        )}

        {/* Expressão facial anime Chibi */}
        {avatarId === 'av-robo' ? (
          <g>
            {mood === 'happy' ? (
              <>
                <path d="M48 58 Q55 48 62 58" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" fill="none" />
                <path d="M78 58 Q85 48 92 58" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" fill="none" />
              </>
            ) : mood === 'sad' ? (
              <>
                <line x1="48" y1="52" x2="61" y2="59" stroke="#F87171" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="92" y1="52" x2="79" y2="59" stroke="#F87171" strokeWidth="3.5" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="55" cy="56" rx="6.5" ry="8" fill="#22D3EE" />
                <ellipse cx="85" cy="56" rx="6.5" ry="8" fill="#22D3EE" />
                <circle cx="53" cy="52" r="2.2" fill="#FFFFFF" />
                <circle cx="83" cy="52" r="2.2" fill="#FFFFFF" />
              </>
            )}
            <ellipse cx="44" cy="66" rx="4" ry="2.2" fill="#F472B6" opacity="0.55" />
            <ellipse cx="96" cy="66" rx="4" ry="2.2" fill="#F472B6" opacity="0.55" />
            <path
              d={mood === 'sad' ? 'M61 70 Q70 64 79 70' : 'M61 67 Q70 74 79 67'}
              stroke={mood === 'sad' ? '#F87171' : '#38BDF8'}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ) : (
          <g>
            {/* Blush rosado */}
            <ellipse cx="43" cy="70" rx="6.8" ry="3.6" fill={skin.blush} opacity="0.48" />
            <ellipse cx="97" cy="70" rx="6.8" ry="3.6" fill={skin.blush} opacity="0.48" />

            <ChibiEye cx={52} cy={61} irisGradId={`iris-${uid}`} outline={skin.outline} mood={mood} />
            <ChibiEye cx={88} cy={61} irisGradId={`iris-${uid}`} outline={skin.outline} mood={mood} />

            {/* Sobrancelhas */}
            {mood === 'sad' ? (
              <>
                <path d="M43 49 L57 46" stroke={skin.outline} strokeWidth="2.4" strokeLinecap="round" />
                <path d="M97 49 L83 46" stroke={skin.outline} strokeWidth="2.4" strokeLinecap="round" />
                <path d="M101 58 Q107 67 101 71 Q95 67 101 58 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="1.2" />
              </>
            ) : (
              <>
                <path d="M44 47 Q52 44 59 47" stroke={skin.outline} strokeWidth="2.2" strokeLinecap="round" fill="none" />
                <path d="M81 47 Q88 44 96 47" stroke={skin.outline} strokeWidth="2.2" strokeLinecap="round" fill="none" />
              </>
            )}

            {/* Boca (oculta apenas no Ninja com máscara neutra) */}
            {avatarId !== 'av-ninja' &&
              (mood === 'happy' ? (
                <path d="M60 75 Q70 88 80 75 Z" fill="#F43F5E" stroke={skin.outline} strokeWidth="2" />
              ) : mood === 'sad' ? (
                <path d="M62 82 Q70 75 78 82" stroke={skin.outline} strokeWidth="2.6" strokeLinecap="round" fill="none" />
              ) : (
                <path d="M63 76 Q70 82 77 76" stroke={skin.outline} strokeWidth="2.5" strokeLinecap="round" fill="none" />
              ))}
          </g>
        )}

        {/* Cabelos e acessórios característicos de cada Avatar */}
        {avatarId === 'av-astro' && (
          <g>
            {/* Mechas frontais repicadas */}
            <path
              d="M29 56 Q28 24 70 21 Q112 24 111 56 Q102 38 89 48 Q79 34 69 47 Q57 35 45 48 Z"
              fill="#312E81"
              stroke="#1E1B4B"
              strokeWidth="2.4"
            />
            <path d="M44 35 Q70 28 96 35" stroke="#818CF8" strokeWidth="3.2" strokeLinecap="round" opacity="0.65" />
            {/* Boné Arcade estiloso */}
            <path d="M34 39 Q52 14 88 20 Q105 25 106 39 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.4" />
            <rect x="64" y="34" width="46" height="7" rx="3.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
            <circle cx="62" cy="27" r="5" fill="#FACC15" />
          </g>
        )}

        {avatarId === 'av-luna' && (
          <g>
            {/* Franja anime com brilho */}
            <path
              d="M29 56 Q31 23 70 21 Q109 23 111 56 Q98 37 86 49 Q73 33 62 49 Q47 36 29 56 Z"
              fill="#EC4899"
              stroke="#4A154B"
              strokeWidth="2.4"
            />
            <path d="M45 34 Q70 27 95 34" stroke="#FBCFE8" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
            {/* Headset gatinho neon */}
            <path d="M31 54 A39 39 0 0 1 109 54" stroke="#06B6D4" strokeWidth="5" fill="none" />
            <path d="M34 30 L28 14 L46 23 Z" fill="#22D3EE" stroke="#0E7490" strokeWidth="2" />
            <path d="M106 30 L112 14 L94 23 Z" fill="#22D3EE" stroke="#0E7490" strokeWidth="2" />
            <rect x="23" y="48" width="11" height="20" rx="5.5" fill="#06B6D4" stroke="#0F172A" strokeWidth="2" />
            <rect x="106" y="48" width="11" height="20" rx="5.5" fill="#06B6D4" stroke="#0F172A" strokeWidth="2" />
          </g>
        )}

        {avatarId === 'av-ninja' && (
          <g>
            {/* Máscara inferior */}
            <path
              d="M32 69 Q70 62 108 69 Q104 94 70 95 C36 94 32 69 32 69 Z"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="2.4"
            />
            {/* Cabelo espetado escuro + Bandana ninja */}
            <path
              d="M28 52 L22 33 L41 35 L48 16 L66 28 L82 14 L94 31 L116 29 L111 52 Q92 40 70 43 Q48 40 28 52 Z"
              fill="#0F172A"
              stroke="#020617"
              strokeWidth="2.2"
            />
            <rect x="31" y="34" width="78" height="10" rx="4" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
            <rect x="58" y="35" width="24" height="8" rx="2.5" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
          </g>
        )}

        {avatarId === 'av-wizard' && (
          <g>
            {/* Barbinha mística fofa + cabelo prateado */}
            <path d="M53 86 Q70 105 87 86 Q77 91 70 89 Q63 91 53 86 Z" fill="#F8FAFC" stroke="#4C1D95" strokeWidth="1.8" />
            <path
              d="M29 53 Q33 28 70 28 Q107 28 111 53 Q95 39 70 44 Q45 39 29 53 Z"
              fill="#DDD6FE"
              stroke="#4C1D95"
              strokeWidth="2.2"
            />
            {/* Chapéu de Mago */}
            <ellipse cx="70" cy="34" rx="46" ry="9" fill="#5B21B6" stroke="#2E1065" strokeWidth="2.4" />
            <path d="M40 33 L70 3 L100 33 Z" fill="#7C3AED" stroke="#2E1065" strokeWidth="2.4" />
            <path d="M48 29 Q70 25 92 29" stroke="#FACC15" strokeWidth="4" fill="none" />
            <path d="M70 12 L72 17 L77 18 L72 20 L70 25 L68 20 L63 18 L68 17 Z" fill="#FDE047" />
          </g>
        )}

        {avatarId === 'av-king' && (
          <g>
            <path
              d="M29 54 Q33 23 70 21 Q107 23 111 54 Q95 35 79 47 Q69 33 56 47 Q43 35 29 54 Z"
              fill="#B45309"
              stroke="#451A03"
              strokeWidth="2.4"
            />
            <path d="M45 34 Q70 27 95 34" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
            <path d="M41 31 L46 9 L59 22 L70 6 L81 22 L94 9 L99 31 Z" fill="#FACC15" stroke="#78350F" strokeWidth="2.4" />
            <circle cx="70" cy="21" r="4" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.2" />
            <circle cx="53" cy="23" r="2.6" fill="#38BDF8" />
            <circle cx="87" cy="23" r="2.6" fill="#34D399" />
          </g>
        )}

        {/* Sobreposição de chapéus da roupa */}
        {outfitId === 'out-sailor' && avatarId !== 'av-wizard' && avatarId !== 'av-king' && (
          <g>
            <path d="M42 32 L98 32 L91 16 L49 16 Z" fill="#F8FAFC" stroke="#0284C7" strokeWidth="2.2" />
            <rect x="44" y="29" width="52" height="4.5" rx="2" fill="#0F172A" />
            <circle cx="70" cy="23" r="3.2" fill="#FBBF24" />
          </g>
        )}
        {outfitId === 'out-royal' && avatarId !== 'av-king' && (
          <path d="M45 27 L49 11 L60 20 L70 8 L80 20 L91 11 L95 27 Z" fill="#FACC15" stroke="#78350F" strokeWidth="2.2" />
        )}

        {/* Estrelinhas da vitória */}
        {mood === 'happy' && (
          <>
            <path d="M18 28 L21 20 L24 28 L32 31 L24 34 L21 42 L18 34 L10 31 Z" fill="#FACC15" />
            <path d="M119 22 L121 16 L123 22 L129 24 L123 26 L121 32 L119 26 L113 24 Z" fill="#38BDF8" />
          </>
        )}
      </svg>
    </motion.div>
  );
}

/**
 * Companheiro Pet Chibi SVG expressivo com sombreamento e olhinhos brilhantes.
 */
export function PetCompanion({
  petId,
  mood = 'idle',
  flipX = false,
  size = 56,
  className = '',
}: PetCompanionProps) {
  const petMotion =
    mood === 'happy'
      ? { y: [0, -7, 0], rotate: [0, 6, -6, 0] }
      : mood === 'sad'
        ? { y: [0, 2, 1] }
        : { y: [0, -2.5, 0] };

  return (
    <motion.div
      animate={petMotion}
      transition={{ duration: mood === 'happy' ? 0.78 : 2.1, repeat: Infinity, ease: 'easeInOut' }}
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 110 110"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={flipX ? { transform: 'scaleX(-1)' } : undefined}
        aria-label={`Pet Chibi ${petId}`}
      >
        <ellipse cx="55" cy="99" rx="26" ry="5.5" fill="#0F172A" opacity="0.26" />

        {petId === 'pet-cat' && (
          <g>
            <path d="M74 79 Q98 67 88 47" stroke="#F97316" strokeWidth="9" strokeLinecap="round" />
            <ellipse cx="55" cy="74" rx="22" ry="19" fill="#FB923C" stroke="#431407" strokeWidth="2.6" />
            <ellipse cx="55" cy="77" rx="12" ry="11" fill="#FFF7ED" />
            <path d="M31 44 L26 19 L47 32 Z" fill="#FB923C" stroke="#431407" strokeWidth="2.5" />
            <path d="M79 44 L84 19 L63 32 Z" fill="#FB923C" stroke="#431407" strokeWidth="2.5" />
            <path d="M33 38 L31 25 L43 32 Z" fill="#FDA4AF" />
            <path d="M77 38 L79 25 L67 32 Z" fill="#FDA4AF" />
            <ellipse cx="55" cy="48" rx="24" ry="20" fill="#FDBA74" stroke="#431407" strokeWidth="2.6" />
            <ellipse cx="38" cy="54" rx="4.5" ry="2.5" fill="#FB7185" opacity="0.55" />
            <ellipse cx="72" cy="54" rx="4.5" ry="2.5" fill="#FB7185" opacity="0.55" />
            <circle cx="45" cy="46" r="4.6" fill="#0F172A" />
            <circle cx="65" cy="46" r="4.6" fill="#0F172A" />
            <circle cx="43.5" cy="44" r="1.7" fill="#FFFFFF" />
            <circle cx="63.5" cy="44" r="1.7" fill="#FFFFFF" />
            <polygon points="55,51 51.5,55 58.5,55" fill="#FB7185" />
            <path d={mood === 'sad' ? 'M49 60 Q55 56 61 60' : 'M48 56 Q55 62 62 56'} stroke="#431407" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {petId === 'pet-dog' && (
          <g>
            <path d="M75 74 Q96 63 90 50" stroke="#D97706" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="55" cy="74" rx="22" ry="18" fill="#F59E0B" stroke="#451A03" strokeWidth="2.6" />
            <ellipse cx="29" cy="50" rx="9" ry="17" fill="#92400E" stroke="#451A03" strokeWidth="2.4" />
            <ellipse cx="81" cy="50" rx="9" ry="17" fill="#92400E" stroke="#451A03" strokeWidth="2.4" />
            <ellipse cx="55" cy="47" rx="23" ry="20" fill="#FBBF24" stroke="#451A03" strokeWidth="2.6" />
            <ellipse cx="55" cy="54" rx="13" ry="10" fill="#FEF3C7" />
            <path d="M39 65 Q55 75 71 65 L65 76 Q55 81 45 76 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.8" />
            <circle cx="45" cy="44" r="4.5" fill="#0F172A" />
            <circle cx="65" cy="44" r="4.5" fill="#0F172A" />
            <circle cx="43.5" cy="42" r="1.6" fill="#FFFFFF" />
            <circle cx="63.5" cy="42" r="1.6" fill="#FFFFFF" />
            <ellipse cx="55" cy="51" rx="5" ry="3.5" fill="#0F172A" />
            <path d={mood === 'sad' ? 'M49 60 Q55 56 61 60' : 'M49 56 Q55 62 61 56'} stroke="#451A03" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {petId === 'pet-owl' && (
          <g>
            <ellipse cx="55" cy="61" rx="26" ry="31" fill="#7C3AED" stroke="#2E1065" strokeWidth="2.8" />
            <ellipse cx="55" cy="70" rx="16" ry="18" fill="#EDE9FE" />
            <path d="M32 34 L27 18 L43 29 Z" fill="#6D28D9" stroke="#2E1065" strokeWidth="2.2" />
            <path d="M78 34 L83 18 L67 29 Z" fill="#6D28D9" stroke="#2E1065" strokeWidth="2.2" />
            <circle cx="45" cy="47" r="10" fill="#FFFFFF" stroke="#2E1065" strokeWidth="2.2" />
            <circle cx="65" cy="47" r="10" fill="#FFFFFF" stroke="#2E1065" strokeWidth="2.2" />
            <circle cx="45" cy="47" r="4.8" fill="#0F172A" />
            <circle cx="65" cy="47" r="4.8" fill="#0F172A" />
            <circle cx="43.3" cy="44.8" r="1.8" fill="#FFFFFF" />
            <circle cx="63.3" cy="44.8" r="1.8" fill="#FFFFFF" />
            <polygon points="55,51 50,59 60,59" fill="#F59E0B" stroke="#78350F" strokeWidth="1.6" />
          </g>
        )}

        {petId === 'pet-fox' && (
          <g>
            <path d="M74 75 Q102 62 90 42 Q81 51 71 64 Z" fill="#EA580C" stroke="#431407" strokeWidth="2.4" />
            <circle cx="89" cy="44" r="6.5" fill="#FFFFFF" />
            <ellipse cx="53" cy="74" rx="21" ry="18" fill="#F97316" stroke="#431407" strokeWidth="2.6" />
            <path d="M31 43 L28 16 L48 31 Z" fill="#EA580C" stroke="#431407" strokeWidth="2.4" />
            <path d="M75 43 L78 16 L58 31 Z" fill="#EA580C" stroke="#431407" strokeWidth="2.4" />
            <ellipse cx="53" cy="48" rx="24" ry="19" fill="#FB923C" stroke="#431407" strokeWidth="2.6" />
            <path d="M33 51 Q53 68 73 51 Q63 66 53 66 Q43 66 33 51 Z" fill="#FFFFFF" />
            <circle cx="44" cy="46" r="4.4" fill="#0F172A" />
            <circle cx="62" cy="46" r="4.4" fill="#0F172A" />
            <circle cx="42.5" cy="44" r="1.6" fill="#FFFFFF" />
            <circle cx="60.5" cy="44" r="1.6" fill="#FFFFFF" />
            <circle cx="53" cy="54" r="3.6" fill="#0F172A" />
          </g>
        )}

        {petId === 'pet-robot' && (
          <g>
            <line x1="55" y1="26" x2="55" y2="12" stroke="#0F172A" strokeWidth="3.5" />
            <circle cx="55" cy="11" r="5.5" fill="#22D3EE" stroke="#0F172A" strokeWidth="2.2" />
            <rect x="27" y="27" width="56" height="46" rx="18" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.8" />
            <rect x="35" y="37" width="40" height="22" rx="9" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
            <ellipse cx="46" cy="48" rx="4.5" ry="5.5" fill={mood === 'sad' ? '#F87171' : '#34D399'} />
            <ellipse cx="64" cy="48" rx="4.5" ry="5.5" fill={mood === 'sad' ? '#F87171' : '#34D399'} />
            <circle cx="44.5" cy="45.5" r="1.5" fill="#FFFFFF" />
            <circle cx="62.5" cy="45.5" r="1.5" fill="#FFFFFF" />
            <path d="M44 78 L66 78" stroke="#06B6D4" strokeWidth="6" strokeLinecap="round" />
            <path d="M47 86 L63 86" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
          </g>
        )}

        {petId === 'pet-dragon' && (
          <g>
            <path d="M27 52 L11 36 L21 63 Z" fill="#FBBF24" stroke="#064E3B" strokeWidth="2.4" />
            <path d="M83 52 L99 36 L89 63 Z" fill="#FBBF24" stroke="#064E3B" strokeWidth="2.4" />
            <path d="M70 81 Q93 74 90 57" stroke="#10B981" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="55" cy="72" rx="21" ry="19" fill="#10B981" stroke="#064E3B" strokeWidth="2.6" />
            <ellipse cx="55" cy="75" rx="12" ry="13" fill="#FDE68A" />
            <path d="M39 29 L33 14 L47 24 Z" fill="#F59E0B" stroke="#064E3B" strokeWidth="2" />
            <path d="M71 29 L77 14 L63 24 Z" fill="#F59E0B" stroke="#064E3B" strokeWidth="2" />
            <ellipse cx="55" cy="46" rx="22" ry="19" fill="#34D399" stroke="#064E3B" strokeWidth="2.6" />
            <circle cx="46" cy="45" r="4.5" fill="#0F172A" />
            <circle cx="64" cy="45" r="4.5" fill="#0F172A" />
            <circle cx="44.5" cy="43" r="1.6" fill="#FFFFFF" />
            <circle cx="62.5" cy="43" r="1.6" fill="#FFFFFF" />
            <path d="M47 56 Q55 62 63 56" stroke="#064E3B" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}

/**
 * Cenário ilustrado da "Minha Casa" estilo sala gamer retrô com fliperama, puff, janela e tapete.
 */
export function HomeSceneBackdrop({ compact = false, className = '' }: HomeSceneBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const h = compact ? 150 : 230;
  const floorY = compact ? 102 : 156;

  return (
    <svg
      viewBox={`0 0 420 ${h}`}
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none h-full w-full ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`wall-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="55%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={`floor-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#92400E" />
          <stop offset="100%" stopColor="#451A03" />
        </linearGradient>
      </defs>

      {/* Parede + rodapé */}
      <rect x="0" y="0" width="420" height={floorY} fill={`url(#wall-${uid})`} />
      <rect x="0" y={floorY - 6} width="420" height="6" fill="#475569" opacity="0.55" />

      {/* Mini Máquina Arcade retrô à esquerda */}
      <g transform={`translate(14, ${compact ? 38 : 76})`}>
        <rect x="0" y="0" width="38" height="64" rx="5" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
        <rect x="5" y="8" width="28" height="20" rx="3" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
        <circle cx="14" cy="18" r="3" fill="#FACC15" />
        <rect x="20" y="15" width="8" height="6" rx="1" fill="#F472B6" />
        <rect x="3" y="34" width="32" height="6" rx="2" fill="#EF4444" />
        <circle cx="11" cy="34" r="2.2" fill="#FFFFFF" />
      </g>

      {/* Prateleira com mini console e troféu */}
      <rect x="74" y={compact ? 28 : 44} width="78" height="7" rx="3" fill="#B45309" />
      <rect x="82" y={compact ? 14 : 30} width="22" height="14" rx="3" fill="#38BDF8" />
      <rect x="116" y={compact ? 14 : 30} width="18" height="14" rx="4" fill="#FACC15" />

      {/* Janela noturna com cortinas e lua */}
      <g>
        <rect
          x={compact ? 250 : 242}
          y={compact ? 14 : 22}
          width="86"
          height={compact ? 58 : 82}
          rx="10"
          fill="#0F172A"
          stroke="#A5B4FC"
          strokeWidth="3.5"
        />
        <line
          x1={compact ? 293 : 285}
          y1={compact ? 14 : 22}
          x2={compact ? 293 : 285}
          y2={compact ? 72 : 104}
          stroke="#A5B4FC"
          strokeWidth="2.4"
        />
        <circle cx={compact ? 270 : 262} cy={compact ? 32 : 46} r="2.2" fill="#FDE047" />
        <circle cx={compact ? 310 : 302} cy={compact ? 45 : 64} r="2" fill="#FDE047" />
        <circle cx={compact ? 314 : 308} cy={compact ? 27 : 38} r="6.5" fill="#FEF08A" />
        {/* Cortinas laterais */}
        <path
          d={`M ${compact ? 244 : 236} ${compact ? 12 : 20} L ${compact ? 260 : 254} ${compact ? 12 : 20} L ${compact ? 255 : 248} ${compact ? 75 : 108} L ${compact ? 244 : 236} ${compact ? 75 : 108} Z`}
          fill="#6366F1"
          opacity="0.78"
        />
      </g>

      {/* Piso de madeira + tábuas sutis */}
      <rect x="0" y={floorY} width="420" height={h - floorY} fill={`url(#floor-${uid})`} />
      <line x1="0" y1={floorY + 20} x2="420" y2={floorY + 20} stroke="#451A03" strokeWidth="1.4" opacity="0.45" />
      <line x1="0" y1={floorY + 42} x2="420" y2={floorY + 42} stroke="#451A03" strokeWidth="1.4" opacity="0.45" />

      {/* Tapete gamer aconchegante */}
      <ellipse
        cx={compact ? 146 : 210}
        cy={compact ? 126 : 194}
        rx={compact ? 94 : 132}
        ry={compact ? 16 : 23}
        fill="#4F46E5"
        stroke="#FACC15"
        strokeWidth="2.8"
        opacity="0.92"
      />
      <ellipse
        cx={compact ? 146 : 210}
        cy={compact ? 126 : 194}
        rx={compact ? 68 : 96}
        ry={compact ? 10 : 15}
        fill="#6366F1"
        opacity="0.65"
      />

      {/* Puff gamer + Plantinha à direita */}
      {!compact && (
        <ellipse cx="366" cy="170" rx="28" ry="15" fill="#EC4899" stroke="#831843" strokeWidth="2.4" />
      )}
      <rect x="366" y={compact ? 78 : 130} width="24" height="22" rx="4" fill="#EA580C" />
      <ellipse cx="378" cy={compact ? 70 : 120} rx="13" ry="12" fill="#22C55E" />
      <ellipse cx="368" cy={compact ? 74 : 125} rx="8" ry="7" fill="#16A34A" />
    </svg>
  );
}
