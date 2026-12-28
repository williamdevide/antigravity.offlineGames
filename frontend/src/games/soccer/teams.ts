export type TeamId =
  | 'bra'
  | 'arg'
  | 'ger'
  | 'eng'
  | 'fra'
  | 'usa'
  | 'cmr'
  | 'jpn'
  | 'esp'
  | 'ita';

export interface SoccerAttributes {
  speed: number; // Velocidade ao atravessar distâncias (60-99)
  power: number; // Força de chute na bola e choque em jogadores (60-99)
  dexterity: number; // Destreza para efeito/curva em raspões (60-99)
  stamina: number; // Energia: jogadas até cansar e receber debuff (60-99)
}

export interface SoccerPlayerSpec {
  id: string;
  name: string;
  number: number;
  role: 'gk' | 'def' | 'mid' | 'atk';
  stats: SoccerAttributes;
}

export interface SoccerTeam {
  id: TeamId;
  name: string;
  code: string;
  primary: string;
  secondary: string;
  text: string;
  formation: 'classic' | 'diamond' | 'wall' | 'attack';
  identitySummary: string;
  baseStats: SoccerAttributes;
  players: SoccerPlayerSpec[];
}

/**
 * 10 Seleções com identidades equilibradas inspiradas em estilos futebolísticos genéricos
 * e 5 craques fictícios originais por seleção (escalando 3, 4 ou 5 conforme a dificuldade).
 */
export const NATIONAL_TEAMS: SoccerTeam[] = [
  {
    id: 'bra',
    name: 'Brasil',
    code: 'BRA',
    primary: '#009C3B',
    secondary: '#FFDF00',
    text: '#FFFFFF',
    formation: 'attack',
    identitySummary: 'Ginga e Efeito Máximo',
    baseStats: { speed: 88, power: 83, dexterity: 95, stamina: 79 },
    players: [
      { id: 'bra-1', name: 'Guará', number: 1, role: 'gk', stats: { speed: 78, power: 82, dexterity: 86, stamina: 88 } },
      { id: 'bra-2', name: 'Caiçara', number: 2, role: 'def', stats: { speed: 91, power: 80, dexterity: 89, stamina: 92 } },
      { id: 'bra-3', name: 'Zé Faísca', number: 10, role: 'mid', stats: { speed: 85, power: 84, dexterity: 97, stamina: 76 } },
      { id: 'bra-4', name: 'Tucano', number: 9, role: 'atk', stats: { speed: 95, power: 91, dexterity: 93, stamina: 72 } },
      { id: 'bra-5', name: 'Boto Rei', number: 10, role: 'atk', stats: { speed: 92, power: 88, dexterity: 98, stamina: 82 } },
    ],
  },
  {
    id: 'arg',
    name: 'Argentina',
    code: 'ARG',
    primary: '#38BDF8',
    secondary: '#FFFFFF',
    text: '#0F172A',
    formation: 'diamond',
    identitySummary: 'Raça e Curva Cirúrgica',
    baseStats: { speed: 85, power: 84, dexterity: 93, stamina: 82 },
    players: [
      { id: 'arg-1', name: 'Pampero', number: 1, role: 'gk', stats: { speed: 80, power: 84, dexterity: 84, stamina: 87 } },
      { id: 'arg-2', name: 'Ñandú', number: 4, role: 'def', stats: { speed: 87, power: 83, dexterity: 86, stamina: 95 } },
      { id: 'arg-3', name: 'Chimango', number: 8, role: 'mid', stats: { speed: 77, power: 82, dexterity: 96, stamina: 80 } },
      { id: 'arg-4', name: 'Facón', number: 9, role: 'atk', stats: { speed: 84, power: 95, dexterity: 86, stamina: 79 } },
      { id: 'arg-5', name: 'Lobizón', number: 10, role: 'atk', stats: { speed: 92, power: 83, dexterity: 98, stamina: 76 } },
    ],
  },
  {
    id: 'ger',
    name: 'Alemanha',
    code: 'GER',
    primary: '#1E293B',
    secondary: '#F8FAFC',
    text: '#FFFFFF',
    formation: 'wall',
    identitySummary: 'Força Bruta & Fôlego',
    baseStats: { speed: 80, power: 94, dexterity: 78, stamina: 91 },
    players: [
      { id: 'ger-1', name: 'Bärwald', number: 1, role: 'gk', stats: { speed: 82, power: 91, dexterity: 81, stamina: 92 } },
      { id: 'ger-2', name: 'Stahlherz', number: 5, role: 'def', stats: { speed: 81, power: 90, dexterity: 87, stamina: 92 } },
      { id: 'ger-3', name: 'Donnerfuß', number: 8, role: 'mid', stats: { speed: 82, power: 96, dexterity: 80, stamina: 93 } },
      { id: 'ger-4', name: 'Falkenau', number: 11, role: 'atk', stats: { speed: 83, power: 91, dexterity: 76, stamina: 90 } },
      { id: 'ger-5', name: 'Wolfram K.', number: 13, role: 'atk', stats: { speed: 79, power: 96, dexterity: 82, stamina: 88 } },
    ],
  },
  {
    id: 'eng',
    name: 'Inglaterra',
    code: 'ENG',
    primary: '#F8FAFC',
    secondary: '#CE1124',
    text: '#0F172A',
    formation: 'classic',
    identitySummary: 'Chute Pesado & Disputa',
    baseStats: { speed: 82, power: 91, dexterity: 80, stamina: 86 },
    players: [
      { id: 'eng-1', name: 'Bulwark', number: 1, role: 'gk', stats: { speed: 79, power: 88, dexterity: 81, stamina: 89 } },
      { id: 'eng-2', name: 'Stonewall', number: 6, role: 'def', stats: { speed: 80, power: 89, dexterity: 82, stamina: 90 } },
      { id: 'eng-3', name: 'Brickhouse', number: 8, role: 'mid', stats: { speed: 83, power: 95, dexterity: 83, stamina: 88 } },
      { id: 'eng-4', name: 'Cannonby', number: 9, role: 'atk', stats: { speed: 84, power: 93, dexterity: 84, stamina: 83 } },
      { id: 'eng-5', name: 'Lord Blitz', number: 10, role: 'atk', stats: { speed: 86, power: 92, dexterity: 78, stamina: 84 } },
    ],
  },
  {
    id: 'fra',
    name: 'França',
    code: 'FRA',
    primary: '#1D4ED8',
    secondary: '#EF4444',
    text: '#FFFFFF',
    formation: 'diamond',
    identitySummary: 'Velocidade & Classe',
    baseStats: { speed: 91, power: 83, dexterity: 89, stamina: 81 },
    players: [
      { id: 'fra-1', name: 'Rempart', number: 16, role: 'gk', stats: { speed: 82, power: 80, dexterity: 83, stamina: 85 } },
      { id: 'fra-2', name: 'Brumaire', number: 15, role: 'def', stats: { speed: 90, power: 89, dexterity: 81, stamina: 88 } },
      { id: 'fra-3', name: 'Velours', number: 10, role: 'mid', stats: { speed: 84, power: 84, dexterity: 95, stamina: 79 } },
      { id: 'fra-4', name: 'Éclair', number: 12, role: 'atk', stats: { speed: 96, power: 84, dexterity: 90, stamina: 78 } },
      { id: 'fra-5', name: 'Maestro Lune', number: 10, role: 'atk', stats: { speed: 86, power: 86, dexterity: 97, stamina: 80 } },
    ],
  },
  {
    id: 'usa',
    name: 'Estados Unidos',
    code: 'USA',
    primary: '#1E3A8A',
    secondary: '#DC2626',
    text: '#FFFFFF',
    formation: 'classic',
    identitySummary: 'Atletismo & Resistência',
    baseStats: { speed: 87, power: 83, dexterity: 76, stamina: 95 },
    players: [
      { id: 'usa-1', name: 'Mustang', number: 1, role: 'gk', stats: { speed: 82, power: 85, dexterity: 77, stamina: 94 } },
      { id: 'usa-2', name: 'Ironwood', number: 22, role: 'def', stats: { speed: 81, power: 88, dexterity: 72, stamina: 95 } },
      { id: 'usa-3', name: 'Starling', number: 10, role: 'mid', stats: { speed: 84, power: 80, dexterity: 84, stamina: 91 } },
      { id: 'usa-4', name: 'Tumbleweed', number: 8, role: 'atk', stats: { speed: 88, power: 85, dexterity: 79, stamina: 94 } },
      { id: 'usa-5', name: 'Prairie Jax', number: 10, role: 'atk', stats: { speed: 93, power: 79, dexterity: 80, stamina: 96 } },
    ],
  },
  {
    id: 'cmr',
    name: 'Camarões',
    code: 'CMR',
    primary: '#007A5E',
    secondary: '#FCD116',
    text: '#FFFFFF',
    formation: 'attack',
    identitySummary: 'Explosão & Potência',
    baseStats: { speed: 93, power: 91, dexterity: 79, stamina: 79 },
    players: [
      { id: 'cmr-1', name: 'Baobab', number: 1, role: 'gk', stats: { speed: 84, power: 88, dexterity: 79, stamina: 84 } },
      { id: 'cmr-2', name: 'Kolossi', number: 4, role: 'def', stats: { speed: 86, power: 94, dexterity: 74, stamina: 85 } },
      { id: 'cmr-3', name: 'Harmattan', number: 10, role: 'mid', stats: { speed: 89, power: 93, dexterity: 81, stamina: 77 } },
      { id: 'cmr-4', name: 'Mamba Rei', number: 9, role: 'atk', stats: { speed: 91, power: 88, dexterity: 84, stamina: 81 } },
      { id: 'cmr-5', name: 'Foudroyant', number: 9, role: 'atk', stats: { speed: 97, power: 89, dexterity: 85, stamina: 76 } },
    ],
  },
  {
    id: 'jpn',
    name: 'Japão',
    code: 'JPN',
    primary: '#1E40AF',
    secondary: '#FFFFFF',
    text: '#FFFFFF',
    formation: 'diamond',
    identitySummary: 'Agilidade & Disciplina',
    baseStats: { speed: 94, power: 73, dexterity: 86, stamina: 92 },
    players: [
      { id: 'jpn-1', name: 'Kabuto', number: 23, role: 'gk', stats: { speed: 88, power: 74, dexterity: 82, stamina: 91 } },
      { id: 'jpn-2', name: 'Tsubame', number: 5, role: 'def', stats: { speed: 95, power: 75, dexterity: 81, stamina: 96 } },
      { id: 'jpn-3', name: 'Kitsune', number: 7, role: 'mid', stats: { speed: 90, power: 78, dexterity: 90, stamina: 90 } },
      { id: 'jpn-4', name: 'Hayate', number: 10, role: 'atk', stats: { speed: 87, power: 74, dexterity: 94, stamina: 87 } },
      { id: 'jpn-5', name: 'Ninja Ren', number: 4, role: 'atk', stats: { speed: 91, power: 81, dexterity: 87, stamina: 91 } },
    ],
  },
  {
    id: 'esp',
    name: 'Espanha',
    code: 'ESP',
    primary: '#B91C1C',
    secondary: '#FACC15',
    text: '#FFFFFF',
    formation: 'diamond',
    identitySummary: 'Tiki-Taka & Toque Fino',
    baseStats: { speed: 85, power: 78, dexterity: 94, stamina: 86 },
    players: [
      { id: 'esp-1', name: 'Muralla', number: 1, role: 'gk', stats: { speed: 86, power: 80, dexterity: 86, stamina: 89 } },
      { id: 'esp-2', name: 'Brasero', number: 5, role: 'def', stats: { speed: 82, power: 89, dexterity: 80, stamina: 93 } },
      { id: 'esp-3', name: 'Duende', number: 6, role: 'mid', stats: { speed: 82, power: 75, dexterity: 97, stamina: 88 } },
      { id: 'esp-4', name: 'Farolillo', number: 8, role: 'atk', stats: { speed: 87, power: 74, dexterity: 98, stamina: 84 } },
      { id: 'esp-5', name: 'Pícaro', number: 7, role: 'atk', stats: { speed: 89, power: 84, dexterity: 92, stamina: 82 } },
    ],
  },
  {
    id: 'ita',
    name: 'Itália',
    code: 'ITA',
    primary: '#1D4ED8',
    secondary: '#FFFFFF',
    text: '#FFFFFF',
    formation: 'wall',
    identitySummary: 'Catenaccio & Precisão',
    baseStats: { speed: 79, power: 87, dexterity: 88, stamina: 90 },
    players: [
      { id: 'ita-1', name: 'Bastione', number: 1, role: 'gk', stats: { speed: 78, power: 89, dexterity: 85, stamina: 93 } },
      { id: 'ita-2', name: 'Scudo', number: 3, role: 'def', stats: { speed: 82, power: 91, dexterity: 86, stamina: 94 } },
      { id: 'ita-3', name: 'Gondolo', number: 21, role: 'mid', stats: { speed: 75, power: 82, dexterity: 96, stamina: 87 } },
      { id: 'ita-4', name: 'Fulmine', number: 10, role: 'atk', stats: { speed: 82, power: 83, dexterity: 93, stamina: 84 } },
      { id: 'ita-5', name: 'Capriccio', number: 10, role: 'atk', stats: { speed: 84, power: 81, dexterity: 95, stamina: 83 } },
    ],
  },
];

export function getTeamById(id?: string): SoccerTeam {
  return NATIONAL_TEAMS.find((t) => t.id === id) ?? NATIONAL_TEAMS[0];
}

export function getOpponentTeamForLevel(level: number, excludeTeamId?: string): SoccerTeam {
  const pool = NATIONAL_TEAMS.filter((t) => t.id !== excludeTeamId);
  const index = (Math.max(1, level) - 1) % pool.length;
  return pool[index];
}

export function getNextChampionshipOpponent(
  playerTeamId: string,
  defeatedTeamIds: readonly string[],
): SoccerTeam {
  const pool = NATIONAL_TEAMS.filter((t) => t.id !== playerTeamId);
  const defeatedSet = new Set(defeatedTeamIds);
  return pool.find((t) => !defeatedSet.has(t.id)) ?? pool[0];
}

/**
 * Calcula quantas jogadas seguidas o botão suporta antes de cansar (3 a 6 conforme Energia).
 */
export function getMaxStaminaCharges(staminaStat: number): number {
  return Math.max(3, Math.min(6, Math.round(2 + (staminaStat - 60) / 10)));
}
