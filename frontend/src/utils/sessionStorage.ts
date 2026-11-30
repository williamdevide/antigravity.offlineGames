import type { GameId } from '../types/game';

export const SESSIONS_STORAGE_KEY = 'offline-arcade-sessions-v1';

type SessionStoreMap = Record<string, unknown>;

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readAllSessions(): SessionStoreMap {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as SessionStoreMap;
    }
  } catch {
    return {};
  }
  return {};
}

function writeAllSessions(map: SessionStoreMap): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora caso o storage esteja bloqueado ou sem espaço
  }
}

export function buildSessionKey(gameId: GameId, slot: string): string {
  return `${gameId}:${slot}`;
}

export function saveGameSession<T>(key: string, payload: T): void {
  const all = readAllSessions();
  all[key] = payload;
  writeAllSessions(all);
}

export function loadGameSession<T>(key: string): T | null {
  const all = readAllSessions();
  const value = all[key];
  if (value === undefined || value === null) return null;
  return value as T;
}

export function clearGameSession(key: string): void {
  const all = readAllSessions();
  if (!(key in all)) return;
  delete all[key];
  writeAllSessions(all);
}

export function hasGameSession(key: string): boolean {
  const all = readAllSessions();
  return key in all && all[key] !== null && all[key] !== undefined;
}

export function hasAnySessionForGame(gameId: GameId): boolean {
  const prefix = `${gameId}:`;
  const all = readAllSessions();
  return Object.keys(all).some((k) => k.startsWith(prefix) && all[k] !== null && all[k] !== undefined);
}
