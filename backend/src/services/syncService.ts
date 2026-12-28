/**
 * Contrato extensível de sincronização em nuvem (Firebase Auth / Cloud Firestore).
 * Permite plugar credenciais reais futuramente sem alterar a arquitetura offline-first do frontend.
 */

export type GameId = string;
export type Difficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface GameProgressRecord {
  level: number;
  wins: number;
  stars: number;
  bestScore: number;
}

export interface PlayerProfileSnapshot {
  playerId: string;
  updatedAt: string;
  schemaVersion?: number;
  progress: Record<GameId, Record<Difficulty, GameProgressRecord>>;
  gamePrefs?: Record<string, Record<string, unknown>>;
  favoriteGames?: string[];
}

export interface ISyncService {
  readonly mode: 'offline-stub' | 'firebase-firestore';
  saveSnapshot(snapshot: PlayerProfileSnapshot): Promise<{ synced: boolean; updatedAt: string }>;
  loadSnapshot(playerId: string): Promise<PlayerProfileSnapshot | null>;
}

/**
 * Implementação local de referência enquanto as credenciais Firebase não são configuradas.
 * Para ativar Firebase Firestore no futuro, substitua por um adaptador usando `firebase-admin`.
 */
export class InMemorySyncStub implements ISyncService {
  public readonly mode = 'offline-stub' as const;
  private readonly store = new Map<string, PlayerProfileSnapshot>();

  async saveSnapshot(snapshot: PlayerProfileSnapshot): Promise<{ synced: boolean; updatedAt: string }> {
    const normalized: PlayerProfileSnapshot = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(snapshot.playerId, normalized);
    return { synced: true, updatedAt: normalized.updatedAt };
  }

  async loadSnapshot(playerId: string): Promise<PlayerProfileSnapshot | null> {
    return this.store.get(playerId) ?? null;
  }
}
