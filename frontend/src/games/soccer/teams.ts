export interface SoccerTeam {
  id: string;
  name: string;
  code: string;
  primary: string;
  secondary: string;
  text: string;
  formation: 'classic' | 'diamond' | 'wall' | 'attack';
}

export const PLAYER_TEAM: SoccerTeam = {
  id: 'arcade-fc',
  name: 'Brasil Arcade',
  code: 'BRA',
  primary: '#16A34A',
  secondary: '#FACC15',
  text: '#FFFFFF',
  formation: 'classic',
};

export const OPPONENT_TEAMS: SoccerTeam[] = [
  { id: 'arg', name: 'Argentina', code: 'ARG', primary: '#38BDF8', secondary: '#FFFFFF', text: '#0F172A', formation: 'classic' },
  { id: 'fra', name: 'França', code: 'FRA', primary: '#2563EB', secondary: '#EF4444', text: '#FFFFFF', formation: 'diamond' },
  { id: 'esp', name: 'Espanha', code: 'ESP', primary: '#DC2626', secondary: '#FACC15', text: '#FFFFFF', formation: 'attack' },
  { id: 'ger', name: 'Alemanha', code: 'GER', primary: '#1E293B', secondary: '#F8FAFC', text: '#FFFFFF', formation: 'wall' },
  { id: 'ita', name: 'Itália', code: 'ITA', primary: '#1D4ED8', secondary: '#FFFFFF', text: '#FFFFFF', formation: 'wall' },
  { id: 'por', name: 'Portugal', code: 'POR', primary: '#B91C1C', secondary: '#15803D', text: '#FFFFFF', formation: 'diamond' },
  { id: 'eng', name: 'Inglaterra', code: 'ENG', primary: '#F8FAFC', secondary: '#DC2626', text: '#0F172A', formation: 'classic' },
  { id: 'ned', name: 'Holanda', code: 'NED', primary: '#EA580C', secondary: '#1E293B', text: '#FFFFFF', formation: 'attack' },
  { id: 'uru', name: 'Uruguai', code: 'URU', primary: '#0284C7', secondary: '#0F172A', text: '#FFFFFF', formation: 'wall' },
  { id: 'cro', name: 'Croácia', code: 'CRO', primary: '#E11D48', secondary: '#FFFFFF', text: '#FFFFFF', formation: 'diamond' },
  { id: 'jpn', name: 'Japão', code: 'JPN', primary: '#1E40AF', secondary: '#60A5FA', text: '#FFFFFF', formation: 'attack' },
  { id: 'bel', name: 'Bélgica', code: 'BEL', primary: '#991B1B', secondary: '#F59E0B', text: '#FFFFFF', formation: 'classic' },
];

export const PLAYER_2_TEAM: SoccerTeam = {
  id: 'p2-rival',
  name: 'Rival 2P',
  code: 'P2',
  primary: '#E11D48',
  secondary: '#FDE047',
  text: '#FFFFFF',
  formation: 'classic',
};

export function getOpponentForLevel(level: number): SoccerTeam {
  const index = (Math.max(1, level) - 1) % OPPONENT_TEAMS.length;
  return OPPONENT_TEAMS[index];
}
