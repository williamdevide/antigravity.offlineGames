export type CosmeticCategory = 'avatar' | 'outfit' | 'pet';

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  cost: number;
  accent: string;
  defaultUnlocked?: boolean;
}

export const AVATAR_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'av-astro',
    category: 'avatar',
    name: 'Léo Arcade',
    description: 'Jovem campeão retrô de boné clássico e brilho curioso.',
    cost: 0,
    accent: '#4F46E5',
    defaultUnlocked: true,
  },
  {
    id: 'av-luna',
    category: 'avatar',
    name: 'Luna Pixel',
    description: 'Gamer estilosa com fones neon e energia sem limites.',
    cost: 4,
    accent: '#EC4899',
  },
  {
    id: 'av-robo',
    category: 'avatar',
    name: 'Bit-8 Bot',
    description: 'Androide amigável com visor LED de pontuações máximas.',
    cost: 8,
    accent: '#06B6D4',
  },
  {
    id: 'av-ninja',
    category: 'avatar',
    name: 'Kage Flash',
    description: 'Ninja ágil especialista em vitórias rápidas sem erros.',
    cost: 12,
    accent: '#0F172A',
  },
  {
    id: 'av-wizard',
    category: 'avatar',
    name: 'Mago Cosmo',
    description: 'Sábio estelar capaz de decifrar qualquer quebra-cabeça.',
    cost: 16,
    accent: '#7C3AED',
  },
  {
    id: 'av-king',
    category: 'avatar',
    name: 'Rei 16-Bit',
    description: 'Lenda dourada dos fliperamas clássicos e pódios invictos.',
    cost: 22,
    accent: '#F59E0B',
  },
];

export const OUTFIT_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'out-casual',
    category: 'outfit',
    name: 'Camiseta Arcade',
    description: 'Visual leve de treino com emblema oficial do fliperama.',
    cost: 0,
    accent: '#3B82F6',
    defaultUnlocked: true,
  },
  {
    id: 'out-jersey',
    category: 'outfit',
    name: 'Camisa 10 Seleção',
    description: 'Manto verde e dourado pronto para o Futebol de Botão.',
    cost: 3,
    accent: '#16A34A',
  },
  {
    id: 'out-sailor',
    category: 'outfit',
    name: 'Quepe Almirante',
    description: 'Uniforme azul marinho com quepe dourado da Batalha Naval.',
    cost: 6,
    accent: '#0284C7',
  },
  {
    id: 'out-tuxedo',
    category: 'outfit',
    name: 'Gala do Cassino',
    description: 'Smoking elegante com gravata borboleta do Spider.',
    cost: 9,
    accent: '#334155',
  },
  {
    id: 'out-hoodie',
    category: 'outfit',
    name: 'Moletom Neon',
    description: 'Moletom gamer roxo com detalhes brilhantes 80s.',
    cost: 12,
    accent: '#9333EA',
  },
  {
    id: 'out-space',
    category: 'outfit',
    name: 'Traje Orbital',
    description: 'Armadura espacial branca com cinto propulsor estelar.',
    cost: 15,
    accent: '#0EA5E9',
  },
  {
    id: 'out-samurai',
    category: 'outfit',
    name: 'Armadura Shogun',
    description: 'Peitoral carmesim com elmo dourado de estratégia.',
    cost: 20,
    accent: '#DC2626',
  },
  {
    id: 'out-royal',
    category: 'outfit',
    name: 'Manto Real',
    description: 'Capa real vermelha com coroa cravejada de estrelas.',
    cost: 25,
    accent: '#D97706',
  },
];

export const PET_ITEMS: readonly CosmeticItem[] = [
  {
    id: 'pet-cat',
    category: 'pet',
    name: 'Miau Pixel',
    description: 'Gatinho laranja curioso que ronrona a cada jogada.',
    cost: 5,
    accent: '#F97316',
  },
  {
    id: 'pet-dog',
    category: 'pet',
    name: 'Toby Turbo',
    description: 'Cachorrinho caramelo fiel com lenço vermelho no pescoço.',
    cost: 7,
    accent: '#D97706',
  },
  {
    id: 'pet-owl',
    category: 'pet',
    name: 'Coruja Sábia',
    description: 'Parceira atenta para decifrar tabuleiros difíceis.',
    cost: 10,
    accent: '#8B5CF6',
  },
  {
    id: 'pet-fox',
    category: 'pet',
    name: 'Raposa Estelar',
    description: 'Raposa veloz com cauda fofa brilhando em degradê.',
    cost: 14,
    accent: '#EA580C',
  },
  {
    id: 'pet-robot',
    category: 'pet',
    name: 'Mini Drone 64',
    description: 'Companheiro voador que projeta corações e pixels.',
    cost: 18,
    accent: '#06B6D4',
  },
  {
    id: 'pet-dragon',
    category: 'pet',
    name: 'Draco Dourado',
    description: 'Dragãozinho lendário guardião das estrelas máximas.',
    cost: 24,
    accent: '#10B981',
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
