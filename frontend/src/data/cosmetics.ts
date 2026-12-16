export type CosmeticCategory = 'avatar' | 'outfit' | 'pet';
export type CosmeticRarity = 'comum' | 'raro' | 'epico' | 'lendario';
export type HouseRoomThemeId = 'day' | 'night' | 'kitchen' | 'garden';

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  cost: number;
  accent: string;
  imageUrl: string;
  rarity: CosmeticRarity;
  defaultUnlocked?: boolean;
}

export interface HouseRoomTheme {
  id: HouseRoomThemeId;
  name: string;
  bgUrl: string;
  accent: string;
  isNight?: boolean;
}

export const HOUSE_ROOM_THEMES: readonly HouseRoomTheme[] = [
  {
    id: 'day',
    name: 'Quarto Dia',
    bgUrl: '/house/room-day.webp',
    accent: '#F59E0B',
  },
  {
    id: 'night',
    name: 'Quarto Noite',
    bgUrl: '/house/room-night.webp',
    accent: '#6366F1',
    isNight: true,
  },
  {
    id: 'kitchen',
    name: 'Cozinha',
    bgUrl: '/house/room-kitchen.webp',
    accent: '#EA580C',
  },
  {
    id: 'garden',
    name: 'Jardim',
    bgUrl: '/house/room-garden.webp',
    accent: '#10B981',
  },
];

export const AVATAR_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'av-astro',
    category: 'avatar',
    name: 'Haruto Shonen',
    description: 'Protagonista anime de jaqueta branca e olhar determinado.',
    cost: 0,
    accent: '#0EA5E9',
    imageUrl: '/cosmetics/avatars/av-astro.webp',
    rarity: 'comum',
    defaultUnlocked: true,
  },
  {
    id: 'av-luna',
    category: 'avatar',
    name: 'Sara Estelar',
    description: 'Heroína anime loira com tiara alada e olhos rubi brilhantes.',
    cost: 4,
    accent: '#EC4899',
    imageUrl: '/cosmetics/avatars/av-luna.webp',
    rarity: 'raro',
  },
  {
    id: 'av-robo',
    category: 'avatar',
    name: 'Lina Prateada',
    description: 'Estrategista anime de cabelos prateados e olhos dourados.',
    cost: 8,
    accent: '#06B6D4',
    imageUrl: '/cosmetics/avatars/av-robo.webp',
    rarity: 'raro',
  },
  {
    id: 'av-ninja',
    category: 'avatar',
    name: 'Akane Pirata',
    description: 'Aventureira ágil com bandana e lenço carmesim esvoaçante.',
    cost: 12,
    accent: '#E11D48',
    imageUrl: '/cosmetics/avatars/av-ninja.webp',
    rarity: 'epico',
  },
  {
    id: 'av-wizard',
    category: 'avatar',
    name: 'Ayla Guardiã',
    description: 'Guerreira arcana de rabo de cavalo âmbar e armadura celeste.',
    cost: 16,
    accent: '#7C3AED',
    imageUrl: '/cosmetics/avatars/av-wizard.webp',
    rarity: 'epico',
  },
  {
    id: 'av-king',
    category: 'avatar',
    name: 'Puck Comandante',
    description: 'Nobre estrategista de manto azul e dourado das lendas RPG.',
    cost: 22,
    accent: '#F59E0B',
    imageUrl: '/cosmetics/avatars/av-king.webp',
    rarity: 'lendario',
  },
];

export const OUTFIT_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'out-casual',
    category: 'outfit',
    name: 'Mochila Aventura',
    description: 'Equipamento inicial de explorador com aura celeste suave.',
    cost: 0,
    accent: '#3B82F6',
    imageUrl: '/cosmetics/outfits/out-casual.webp',
    rarity: 'comum',
    defaultUnlocked: true,
  },
  {
    id: 'out-jersey',
    category: 'outfit',
    name: 'Escudo Seleção',
    description: 'Aura verde-esmeralda protetora para duelos em campo.',
    cost: 3,
    accent: '#16A34A',
    imageUrl: '/cosmetics/outfits/out-jersey.webp',
    rarity: 'comum',
  },
  {
    id: 'out-sailor',
    category: 'outfit',
    name: 'Mapa dos Mares',
    description: 'Aura oceânica de navegação e brisa marinha da esquadra.',
    cost: 6,
    accent: '#0284C7',
    imageUrl: '/cosmetics/outfits/out-sailor.webp',
    rarity: 'raro',
  },
  {
    id: 'out-tuxedo',
    category: 'outfit',
    name: 'Grimório Rubi',
    description: 'Aura escarlate mística com energia clássica de cassino.',
    cost: 9,
    accent: '#DC2626',
    imageUrl: '/cosmetics/outfits/out-tuxedo.webp',
    rarity: 'raro',
  },
  {
    id: 'out-hoodie',
    category: 'outfit',
    name: 'Elmo Neon Steel',
    description: 'Aura violeta cyber com partículas brilhantes ao redor.',
    cost: 12,
    accent: '#9333EA',
    imageUrl: '/cosmetics/outfits/out-hoodie.webp',
    rarity: 'epico',
  },
  {
    id: 'out-space',
    category: 'outfit',
    name: 'Cetro Astral',
    description: 'Halo cristalino ciano com anel orbital de energia estelar.',
    cost: 15,
    accent: '#0EA5E9',
    imageUrl: '/cosmetics/outfits/out-space.webp',
    rarity: 'epico',
  },
  {
    id: 'out-samurai',
    category: 'outfit',
    name: 'Peitoral Shogun',
    description: 'Aura de aço e brasas carmesim digna de grandes mestres.',
    cost: 20,
    accent: '#EA580C',
    imageUrl: '/cosmetics/outfits/out-samurai.webp',
    rarity: 'lendario',
  },
  {
    id: 'out-royal',
    category: 'outfit',
    name: 'Armadura Dourada',
    description: 'Resplendor imperial dourado com coroa de estrelas.',
    cost: 25,
    accent: '#D97706',
    imageUrl: '/cosmetics/outfits/out-royal.webp',
    rarity: 'lendario',
  },
];

export const PET_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'pet-cat',
    category: 'pet',
    name: 'Neko Kuro',
    description: 'Gatinho estiloso de olhos azuis brilhantes e traço anime.',
    cost: 5,
    accent: '#64748B',
    imageUrl: '/cosmetics/pets/pet-cat.webp',
    rarity: 'comum',
  },
  {
    id: 'pet-dog',
    category: 'pet',
    name: 'Shiba Turbo',
    description: 'Filhote Shiba caramelo fiel com expressão determinada.',
    cost: 7,
    accent: '#F59E0B',
    imageUrl: '/cosmetics/pets/pet-dog.webp',
    rarity: 'comum',
  },
  {
    id: 'pet-owl',
    category: 'pet',
    name: 'Coruja Sábia',
    description: 'Guardiã atenta das estratégias em Xadrez e Sudoku.',
    cost: 10,
    accent: '#92400E',
    imageUrl: '/cosmetics/pets/pet-owl.webp',
    rarity: 'raro',
  },
  {
    id: 'pet-fox',
    category: 'pet',
    name: 'Kitsune Veloz',
    description: 'Raposa ágil laranja e branca de santuários tradicionais.',
    cost: 14,
    accent: '#EA580C',
    imageUrl: '/cosmetics/pets/pet-fox.webp',
    rarity: 'epico',
  },
  {
    id: 'pet-robot',
    category: 'pet',
    name: 'Robô Alu-64',
    description: 'Autômato retrô com antena emissora de sinais vitais.',
    cost: 18,
    accent: '#06B6D4',
    imageUrl: '/cosmetics/pets/pet-robot.webp',
    rarity: 'epico',
  },
  {
    id: 'pet-dragon',
    category: 'pet',
    name: 'Draco Melancia',
    description: 'Dragãozinho alegre amante de melancia e estrelas.',
    cost: 24,
    accent: '#10B981',
    imageUrl: '/cosmetics/pets/pet-dragon.webp',
    rarity: 'lendario',
  },
];

export const ALL_COSMETICS: readonly CosmeticItem[] = [
  ...AVATAR_ITEMS,
  ...OUTFIT_ITEMS,
  ...PET_ITEMS,
];

export const DEFAULT_UNLOCKED_IDS: readonly string[] = ['av-astro', 'out-casual'];

export function getCosmeticById(id: string | null | undefined): CosmeticItem | undefined {
  if (!id) return undefined;
  return ALL_COSMETICS.find((item) => item.id === id);
}

export function getHouseRoomTheme(id?: string): HouseRoomTheme {
  return HOUSE_ROOM_THEMES.find((t) => t.id === id) ?? HOUSE_ROOM_THEMES[0];
}
