export type CosmeticCategory = 'avatar' | 'outfit' | 'pet';
export type CosmeticRarity = 'comum' | 'raro' | 'epico' | 'lendario';
export type CosmeticExclusiveSource = 'vip_annual' | 'vip_lifetime' | 'founder_kit';
export type HouseRoomThemeId = 'day' | 'night' | 'kitchen' | 'garden';

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  cost: number;
  accent: string;
  imageUrl: string;
  walkImageUrl?: string;
  rarity: CosmeticRarity;
  defaultUnlocked?: boolean;
  exclusiveTo?: CosmeticExclusiveSource;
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
    name: 'Haruto Boné',
    description: 'Explorador ágil de corpo inteiro com boné vermelho e macacão clássico.',
    cost: 0,
    accent: '#EF4444',
    imageUrl: '/cosmetics/avatars/av-astro.webp',
    walkImageUrl: '/cosmetics/avatars/av-astro-walk.webp',
    rarity: 'comum',
    defaultUnlocked: true,
  },
  {
    id: 'av-luna',
    category: 'avatar',
    name: 'Luna Pop',
    description: 'Personagem estilizada de cabelos vibrantes e vestido turquesa animado.',
    cost: 4,
    accent: '#EC4899',
    imageUrl: '/cosmetics/avatars/av-luna.webp',
    walkImageUrl: '/cosmetics/avatars/av-luna-walk.webp',
    rarity: 'raro',
  },
  {
    id: 'av-robo',
    category: 'avatar',
    name: 'Mecha Volt',
    description: 'Robô futurista articulado com armadura branca e propulsores dourados.',
    cost: 8,
    accent: '#F59E0B',
    imageUrl: '/cosmetics/avatars/av-robo.webp',
    walkImageUrl: '/cosmetics/avatars/av-robo-walk.webp',
    rarity: 'raro',
  },
  {
    id: 'av-ninja',
    category: 'avatar',
    name: 'Kuro Ninja',
    description: 'Ninja sombrio de corpo inteiro com bandana prateada e corrida veloz.',
    cost: 12,
    accent: '#7C3AED',
    imageUrl: '/cosmetics/avatars/av-ninja.webp',
    walkImageUrl: '/cosmetics/avatars/av-ninja-walk.webp',
    rarity: 'epico',
  },
  {
    id: 'av-wizard',
    category: 'avatar',
    name: 'Ayla Exploradora',
    description: 'Aventureira de chapéu clássico que percorre a sala com passos ágeis.',
    cost: 16,
    accent: '#9A3412',
    imageUrl: '/cosmetics/avatars/av-wizard.webp',
    walkImageUrl: '/cosmetics/avatars/av-wizard-walk.webp',
    rarity: 'epico',
  },
  {
    id: 'av-king',
    category: 'avatar',
    name: 'Sir Arthur',
    description: 'Cavaleiro real de armadura completa, escudo e espada lendária.',
    cost: 22,
    accent: '#D97706',
    imageUrl: '/cosmetics/avatars/av-king.webp',
    walkImageUrl: '/cosmetics/avatars/av-king-walk.webp',
    rarity: 'lendario',
  },
  {
    id: 'av-chef',
    category: 'avatar',
    name: 'Chef Brioche',
    description: 'Mestre da confeitaria com toque branco alto, avental listrado e bom humor.',
    cost: 6,
    accent: '#EA580C',
    imageUrl: '/cosmetics/avatars/av-chef.webp',
    rarity: 'comum',
  },
  {
    id: 'av-skater',
    category: 'avatar',
    name: 'Kaito Skate',
    description: 'Skatista urbano de boné invertido, moletom celeste e shape estiloso.',
    cost: 10,
    accent: '#0EA5E9',
    imageUrl: '/cosmetics/avatars/av-skater.webp',
    rarity: 'raro',
  },
  {
    id: 'av-mage',
    category: 'avatar',
    name: 'Sora Arcana',
    description: 'Maga estelar de chapéu pontudo com runas luminosas e cajado cristalino.',
    cost: 18,
    accent: '#8B5CF6',
    imageUrl: '/cosmetics/avatars/av-mage.webp',
    rarity: 'epico',
  },
  {
    id: 'av-pirate',
    category: 'avatar',
    name: 'Capitã Brisa',
    description: 'Navegadora destemida de chapéu tricórnio, capa marinha e tapa-olho charmoso.',
    cost: 20,
    accent: '#0D9488',
    imageUrl: '/cosmetics/avatars/av-pirate.webp',
    rarity: 'epico',
  },
  {
    id: 'av-club-cyber',
    category: 'avatar',
    name: 'Nova Clube',
    description: 'Visual exclusivo do Clube VIP Anual com jaqueta cyber esmeralda e visor holo.',
    cost: 0,
    accent: '#10B981',
    imageUrl: '/cosmetics/avatars/av-club-cyber.webp',
    rarity: 'lendario',
    exclusiveTo: 'vip_annual',
  },
  {
    id: 'av-eternal-sovereign',
    category: 'avatar',
    name: 'Soberano Eterno',
    description: 'Edição Vitalícia com coroa dourada flutuante, manto imperial e aura solar.',
    cost: 0,
    accent: '#F59E0B',
    imageUrl: '/cosmetics/avatars/av-eternal-sovereign.webp',
    rarity: 'lendario',
    exclusiveTo: 'vip_lifetime',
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
    description: 'Aura escarlate mística inspirada nos salões clássicos de cartas.',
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
    description: 'Gatinho estiloso de olhos azuis brilhantes com animação de caminhada.',
    cost: 5,
    accent: '#64748B',
    imageUrl: '/cosmetics/pets/pet-cat.webp',
    walkImageUrl: '/cosmetics/pets/pet-cat-walk.webp',
    rarity: 'comum',
  },
  {
    id: 'pet-dog',
    category: 'pet',
    name: 'Shiba Turbo',
    description: 'Filhote Shiba caramelo fiel que corre ao seu lado pela casa.',
    cost: 7,
    accent: '#F59E0B',
    imageUrl: '/cosmetics/pets/pet-dog.webp',
    walkImageUrl: '/cosmetics/pets/pet-dog-walk.webp',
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
  {
    id: 'pet-capy',
    category: 'pet',
    name: 'Capivara Zen',
    description: 'Companheira tranquila e carinhosa que equilibra uma laranjinha na cabeça.',
    cost: 6,
    accent: '#B45309',
    imageUrl: '/cosmetics/pets/pet-capy.webp',
    rarity: 'comum',
  },
  {
    id: 'pet-panda',
    category: 'pet',
    name: 'Panda Bambu',
    description: 'Urso fofinho de olhos brilhantes que nunca larga seu ramo de bambu.',
    cost: 11,
    accent: '#16A34A',
    imageUrl: '/cosmetics/pets/pet-panda.webp',
    rarity: 'raro',
  },
  {
    id: 'pet-penguin',
    category: 'pet',
    name: 'Pinguim Polar',
    description: 'Pequeno explorador ártico aquecido por um cachecol listrado azul.',
    cost: 13,
    accent: '#0284C7',
    imageUrl: '/cosmetics/pets/pet-penguin.webp',
    rarity: 'raro',
  },
  {
    id: 'pet-axolotl',
    category: 'pet',
    name: 'Axolote Rosa',
    description: 'Mascote aquático radiante com guelras rosadas e sorriso contagioso.',
    cost: 17,
    accent: '#EC4899',
    imageUrl: '/cosmetics/pets/pet-axolotl.webp',
    rarity: 'epico',
  },
  {
    id: 'pet-phoenix',
    category: 'pet',
    name: 'Fênix Solar',
    description: 'Ave mítica exclusiva do Clube VIP Anual com asas douradas e chamas vivas.',
    cost: 0,
    accent: '#F97316',
    imageUrl: '/cosmetics/pets/pet-phoenix.webp',
    rarity: 'lendario',
    exclusiveTo: 'vip_annual',
  },
  {
    id: 'pet-slime-crown',
    category: 'pet',
    name: 'Slime Coroa',
    description: 'Mascote Vitalício de gelatina dourada reluzente com coroa real.',
    cost: 0,
    accent: '#EAB308',
    imageUrl: '/cosmetics/pets/pet-slime-crown.webp',
    rarity: 'lendario',
    exclusiveTo: 'vip_lifetime',
  },
];

export const VIP_ANNUAL_EXCLUSIVE_COSMETICS: readonly string[] = ['av-club-cyber', 'pet-phoenix'];
export const VIP_LIFETIME_EXCLUSIVE_COSMETICS: readonly string[] = [
  'av-eternal-sovereign',
  'pet-slime-crown',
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
