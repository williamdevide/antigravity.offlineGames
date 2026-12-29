import type { CosmeticExclusiveSource, CosmeticRarity } from './cosmetics';

export type FurnitureSlot = 'rug' | 'sofa' | 'lamp' | 'poster' | 'corner';

export interface FurnitureItem {
  id: string;
  slot: FurnitureSlot;
  name: string;
  description: string;
  cost: number;
  rarity: CosmeticRarity;
  accent: string;
  secondary: string;
  defaultUnlocked?: boolean;
  exclusiveTo?: CosmeticExclusiveSource;
}

export const FURNITURE_SLOTS: readonly { id: FurnitureSlot; label: string }[] = [
  { id: 'rug', label: 'Tapete' },
  { id: 'sofa', label: 'Sofá' },
  { id: 'lamp', label: 'Luminária' },
  { id: 'poster', label: 'Quadro' },
  { id: 'corner', label: 'Cantinho' },
] as const;

export const FURNITURE_ITEMS: readonly FurnitureItem[] = [
  // Tapetes (6)
  {
    id: 'furn-rug-warm',
    slot: 'rug',
    name: 'Tapete Aconchego',
    description: 'Trama macia em tons dourados para aquecer o centro da sala.',
    cost: 0,
    rarity: 'comum',
    accent: '#F59E0B',
    secondary: '#FEF3C7',
    defaultUnlocked: true,
  },
  {
    id: 'furn-rug-checker',
    slot: 'rug',
    name: 'Tapete Xadrez Retrô',
    description: 'Quadriculado clássico inspirado nos salões de jogos de tabuleiro.',
    cost: 6,
    rarity: 'comum',
    accent: '#EF4444',
    secondary: '#1E293B',
  },
  {
    id: 'furn-rug-neon',
    slot: 'rug',
    name: 'Tapete Neon Wave',
    description: 'Linhas luminosas ciano e violeta com estilo fliperama futurista.',
    cost: 14,
    rarity: 'epico',
    accent: '#06B6D4',
    secondary: '#7C3AED',
  },
  {
    id: 'furn-rug-tatami',
    slot: 'rug',
    name: 'Tapete Tatame Zen',
    description: 'Esteira trançada em bambu verde com borda suave de serenidade oriental.',
    cost: 10,
    rarity: 'raro',
    accent: '#16A34A',
    secondary: '#D9F99D',
  },
  {
    id: 'furn-rug-cloud',
    slot: 'rug',
    name: 'Tapete Nuvem Celeste',
    description: 'Tapete felpudo em formato de nuvem fofa com tons suaves de céu.',
    cost: 16,
    rarity: 'epico',
    accent: '#38BDF8',
    secondary: '#E0F2FE',
  },
  {
    id: 'furn-rug-royal-crest',
    slot: 'rug',
    name: 'Brasão Real Vitalício',
    description: 'Tapete cerimonial exclusivo Vitalício com emblema dourado imperial.',
    cost: 0,
    rarity: 'lendario',
    accent: '#D97706',
    secondary: '#7F1D1D',
    exclusiveTo: 'vip_lifetime',
  },

  // Sofás (6)
  {
    id: 'furn-sofa-puff',
    slot: 'sofa',
    name: 'Puff Nuvem',
    description: 'Assento fofo e confortável para descansar entre partidas.',
    cost: 8,
    rarity: 'comum',
    accent: '#3B82F6',
    secondary: '#DBEAFE',
  },
  {
    id: 'furn-sofa-retro',
    slot: 'sofa',
    name: 'Sofá Veludo Retrô',
    description: 'Sofá de dois lugares com almofadas quentes de design vintage.',
    cost: 16,
    rarity: 'raro',
    accent: '#EA580C',
    secondary: '#FDE68A',
  },
  {
    id: 'furn-sofa-royal',
    slot: 'sofa',
    name: 'Sofá Trono Real',
    description: 'Estofado imperial carmesim com acabamento dourado de campeão.',
    cost: 30,
    rarity: 'lendario',
    accent: '#D97706',
    secondary: '#7F1D1D',
  },
  {
    id: 'furn-sofa-hammock',
    slot: 'sofa',
    name: 'Rede Tropical',
    description: 'Rede listrada suspensa que traz clima de brisa e descanso.',
    cost: 14,
    rarity: 'raro',
    accent: '#0D9488',
    secondary: '#CCFBF1',
  },
  {
    id: 'furn-sofa-gaming',
    slot: 'sofa',
    name: 'Sofá Gamer Pro',
    description: 'Poltrona ergonômica com LEDs ciano e apoio lateral de campeão.',
    cost: 22,
    rarity: 'epico',
    accent: '#06B6D4',
    secondary: '#0F172A',
  },
  {
    id: 'furn-sofa-club-lounge',
    slot: 'sofa',
    name: 'Lounge Clube Anual',
    description: 'Sofá VIP exclusivo do Clube Anual em veludo esmeralda e friso dourado.',
    cost: 0,
    rarity: 'lendario',
    accent: '#10B981',
    secondary: '#064E3B',
    exclusiveTo: 'vip_annual',
  },

  // Luminárias (6)
  {
    id: 'furn-lamp-cozy',
    slot: 'lamp',
    name: 'Luminária Pendente',
    description: 'Luz amarela acolhedora que ilumina a sala em qualquer horário.',
    cost: 0,
    rarity: 'comum',
    accent: '#FBBF24',
    secondary: '#92400E',
    defaultUnlocked: true,
  },
  {
    id: 'furn-lamp-pixel',
    slot: 'lamp',
    name: 'Luminária Cubo Pixel',
    description: 'Bloco geométrico esmeralda com brilho retrô de 8 bits.',
    cost: 10,
    rarity: 'raro',
    accent: '#10B981',
    secondary: '#064E3B',
  },
  {
    id: 'furn-lamp-astral',
    slot: 'lamp',
    name: 'Lustre Astral',
    description: 'Anéis celestes flutuantes que irradiam luz cósmica suave.',
    cost: 22,
    rarity: 'epico',
    accent: '#818CF8',
    secondary: '#312E81',
  },
  {
    id: 'furn-lamp-sakura',
    slot: 'lamp',
    name: 'Lanterna Sakura',
    description: 'Lanterna de papel delicada decorada com pétalas de cerejeira.',
    cost: 12,
    rarity: 'raro',
    accent: '#F472B6',
    secondary: '#831843',
  },
  {
    id: 'furn-lamp-lava',
    slot: 'lamp',
    name: 'Luminária Lava',
    description: 'Bolhas laranjas hipnóticas flutuando em cilindro cósmico.',
    cost: 18,
    rarity: 'epico',
    accent: '#F97316',
    secondary: '#3B0764',
  },
  {
    id: 'furn-lamp-sun',
    slot: 'lamp',
    name: 'Globo Solar Dourado',
    description: 'Esfera solar radiante com coroa de raios quentes e brilho nobre.',
    cost: 28,
    rarity: 'lendario',
    accent: '#F59E0B',
    secondary: '#FEF3C7',
  },

  // Quadros (6)
  {
    id: 'furn-poster-arrows',
    slot: 'poster',
    name: 'Quadro Setas Pop',
    description: 'Arte geométrica vibrante celebrando os puzzles de direção.',
    cost: 5,
    rarity: 'comum',
    accent: '#6366F1',
    secondary: '#E0E7FF',
  },
  {
    id: 'furn-poster-arcade',
    slot: 'poster',
    name: 'Pôster Fliperama 84',
    description: 'Ilustração nostálgica de pôr do sol synthwave em moldura escura.',
    cost: 12,
    rarity: 'raro',
    accent: '#EC4899',
    secondary: '#1E1B4B',
  },
  {
    id: 'furn-poster-galaxy',
    slot: 'poster',
    name: 'Tela Galáxia Viva',
    description: 'Nebulosa luminosa em alta definição que transforma a parede.',
    cost: 26,
    rarity: 'lendario',
    accent: '#0EA5E9',
    secondary: '#0F172A',
  },
  {
    id: 'furn-poster-cat',
    slot: 'poster',
    name: 'Quadro Gatinho Café',
    description: 'Ilustração aconchegante de um gatinho feliz com xícara fumegante.',
    cost: 7,
    rarity: 'comum',
    accent: '#B45309',
    secondary: '#FEF3C7',
  },
  {
    id: 'furn-poster-trophy',
    slot: 'poster',
    name: 'Mural dos Campeões',
    description: 'Quadro emoldurado com troféus dourados e fitas de vitória.',
    cost: 20,
    rarity: 'epico',
    accent: '#EAB308',
    secondary: '#1E293B',
  },
  {
    id: 'furn-poster-window-space',
    slot: 'poster',
    name: 'Escotilha Espacial',
    description: 'Vigía circular blindada com vista panorâmica para a órbita estelar.',
    cost: 30,
    rarity: 'lendario',
    accent: '#38BDF8',
    secondary: '#020617',
  },

  // Cantinho (6)
  {
    id: 'furn-corner-bonsai',
    slot: 'corner',
    name: 'Bonsai Zen',
    description: 'Árvore em miniatura que traz foco e serenidade para o ambiente.',
    cost: 9,
    rarity: 'comum',
    accent: '#16A34A',
    secondary: '#78350F',
  },
  {
    id: 'furn-corner-cabinet',
    slot: 'corner',
    name: 'Estante Colecionador',
    description: 'Armário de madeira com jogos de caixa, dados e peças raras.',
    cost: 18,
    rarity: 'raro',
    accent: '#B45309',
    secondary: '#FEF3C7',
  },
  {
    id: 'furn-corner-arcade',
    slot: 'corner',
    name: 'Mini Fliperama',
    description: 'Gabinete arcade funcional com tela brilhante e joystick clássico.',
    cost: 32,
    rarity: 'epico',
    accent: '#F43F5E',
    secondary: '#1E293B',
  },
  {
    id: 'furn-corner-globe',
    slot: 'corner',
    name: 'Globo Mágico Estelar',
    description: 'Esfera encantada que flutua sobre um pedestal dourado reluzente.',
    cost: 40,
    rarity: 'lendario',
    accent: '#F59E0B',
    secondary: '#4C1D95',
  },
  {
    id: 'furn-corner-vinyl',
    slot: 'corner',
    name: 'Vitrola Retrô',
    description: 'Toca-discos clássico de madeira com disco de vinil pronto para girar.',
    cost: 15,
    rarity: 'raro',
    accent: '#EA580C',
    secondary: '#431407',
  },
  {
    id: 'furn-corner-aquarium',
    slot: 'corner',
    name: 'Aquário Coral',
    description: 'Tanque iluminado com recife colorido, bolhas e peixinho vibrante.',
    cost: 24,
    rarity: 'epico',
    accent: '#0EA5E9',
    secondary: '#082F49',
  },
] as const;

export const VIP_ANNUAL_EXCLUSIVE_FURNITURE: readonly string[] = ['furn-sofa-club-lounge'];
export const VIP_LIFETIME_EXCLUSIVE_FURNITURE: readonly string[] = ['furn-rug-royal-crest'];

export const DEFAULT_UNLOCKED_FURNITURE_IDS: readonly string[] = FURNITURE_ITEMS.filter(
  (item) => item.defaultUnlocked,
).map((item) => item.id);

export const DEFAULT_EQUIPPED_FURNITURE: Record<FurnitureSlot, string | null> = {
  rug: 'furn-rug-warm',
  sofa: null,
  lamp: 'furn-lamp-cozy',
  poster: null,
  corner: null,
};

export function getFurnitureById(id: string | null | undefined): FurnitureItem | undefined {
  if (!id) return undefined;
  return FURNITURE_ITEMS.find((item) => item.id === id);
}
