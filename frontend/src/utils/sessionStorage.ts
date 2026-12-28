import type { GameId } from '../types/game';

export const SESSIONS_STORAGE_KEY = 'offline-arcade-sessions-v1';
export const SESSIONS_DB_NAME = 'offline-arcade-sessions-db';
export const SESSIONS_DB_VERSION = 1;
export const SESSIONS_STORE_NAME = 'sessions';

const SESSIONS_MIGRATION_FLAG_KEY = 'offline-arcade-sessions-migrated-v1';

type SessionStoreMap = Record<string, unknown>;
type SessionChangeListener = () => void;

// Cache síncrono em memória para manter leituras instantâneas nos jogos
const memoryCache = new Map<string, unknown>();
const listeners = new Set<SessionChangeListener>();
const dirtyKeys = new Set<string>();

let cacheLoadedFromLocalStorage = false;
let lastSeenStorageRef: Storage | null = null;
let hydrated = false;
let hydratedFromIdb = false;
let hydratePromise: Promise<void> | null = null;
let dbPromise: Promise<IDBDatabase | null> | null = null;
let openDbInstance: IDBDatabase | null = null;

function notifyListeners(): void {
  for (const listener of Array.from(listeners)) {
    try {
      listener();
    } catch {
      // Ignora erro de ouvinte isolado para não interromper os demais
    }
  }
}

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

function getIndexedDB(): IDBFactory | null {
  try {
    if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
  } catch {
    return null;
  }
  return null;
}

function readLegacyLocalStorage(): SessionStoreMap {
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

function writeCacheToLocalStorage(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const map: SessionStoreMap = {};
    for (const [key, value] of memoryCache.entries()) {
      map[key] = value;
    }
    storage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora caso o storage esteja bloqueado ou sem espaço
  }
}

function removeKeyFromLegacyLocalStorage(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const legacy = readLegacyLocalStorage();
    if (!(key in legacy)) return;
    delete legacy[key];
    storage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(legacy));
  } catch {
    // Melhor esforço para evitar ressurreição em fallback
  }
}

function hasMigrationCompleted(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(SESSIONS_MIGRATION_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function markMigrationCompleted(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SESSIONS_MIGRATION_FLAG_KEY, '1');
  } catch {
    // Ignora se localStorage estiver bloqueado
  }
}

function ensureMemoryCacheLoaded(): void {
  if (hydratedFromIdb) return;

  const storage = getStorage();
  // Se o ambiente de teste trocou a referência de localStorage, recarrega o cache
  if (cacheLoadedFromLocalStorage && storage === lastSeenStorageRef) {
    return;
  }

  memoryCache.clear();
  lastSeenStorageRef = storage;
  cacheLoadedFromLocalStorage = true;

  const legacy = readLegacyLocalStorage();
  for (const [key, value] of Object.entries(legacy)) {
    if (value !== null && value !== undefined) {
      memoryCache.set(key, value);
    }
  }
}

function openSessionsDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;

  const idb = getIndexedDB();
  if (!idb) return Promise.resolve(null);

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = idb.open(SESSIONS_DB_NAME, SESSIONS_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SESSIONS_STORE_NAME)) {
          db.createObjectStore(SESSIONS_STORE_NAME);
        }
      };

      request.onsuccess = () => {
        openDbInstance = request.result;
        resolve(request.result);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function readAllFromIdb(db: IDBDatabase): Promise<Map<string, unknown>> {
  return new Promise((resolve) => {
    const entries = new Map<string, unknown>();
    try {
      const tx = db.transaction(SESSIONS_STORE_NAME, 'readonly');
      const store = tx.objectStore(SESSIONS_STORE_NAME);
      const cursorReq = store.openCursor();

      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && cursor.value !== null && cursor.value !== undefined) {
            entries.set(cursor.key, cursor.value);
          }
          cursor.continue();
        } else {
          resolve(entries);
        }
      };

      cursorReq.onerror = () => resolve(entries);
      tx.onerror = () => resolve(entries);
      tx.onabort = () => resolve(entries);
    } catch {
      resolve(entries);
    }
  });
}

function writeBatchToIdb(db: IDBDatabase, entries: Array<[string, unknown]>): Promise<boolean> {
  if (entries.length === 0) return Promise.resolve(true);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SESSIONS_STORE_NAME);
      for (const [key, value] of entries) {
        store.put(value, key);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function persistPutAsync(key: string, payload: unknown): Promise<void> {
  const db = await openSessionsDb();
  if (!db) {
    writeCacheToLocalStorage();
    return;
  }

  const ok = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SESSIONS_STORE_NAME);
      store.put(payload, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });

  if (!ok) {
    writeCacheToLocalStorage();
  }
}

async function persistDeleteAsync(key: string): Promise<void> {
  const db = await openSessionsDb();
  if (!db) {
    writeCacheToLocalStorage();
    return;
  }

  const ok = await new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(SESSIONS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SESSIONS_STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });

  if (!ok) {
    writeCacheToLocalStorage();
  }
}

// Hidrata o cache em memória via IndexedDB e migra silenciosamente dados legados do localStorage
export function hydrateGameSessions(): Promise<void> {
  if (hydrated) return Promise.resolve();
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    const db = await openSessionsDb();
    if (!db) {
      const prevSize = memoryCache.size;
      ensureMemoryCacheLoaded();
      hydrated = true;
      if (memoryCache.size !== prevSize) {
        notifyListeners();
      }
      return;
    }

    const idbEntries = await readAllFromIdb(db);
    let changed = false;

    for (const [key, value] of idbEntries.entries()) {
      if (dirtyKeys.has(key)) continue;
      if (!memoryCache.has(key) || memoryCache.get(key) !== value) {
        memoryCache.set(key, value);
        changed = true;
      }
    }

    // Migração silenciosa única das chaves legadas ainda ausentes no IndexedDB
    if (!hasMigrationCompleted()) {
      const legacy = readLegacyLocalStorage();
      const toMigrate: Array<[string, unknown]> = [];

      for (const [key, value] of Object.entries(legacy)) {
        if (value === null || value === undefined) continue;
        if (idbEntries.has(key) || dirtyKeys.has(key)) continue;
        toMigrate.push([key, value]);
        if (!memoryCache.has(key) || memoryCache.get(key) !== value) {
          memoryCache.set(key, value);
          changed = true;
        }
      }

      if (toMigrate.length > 0) {
        const migrated = await writeBatchToIdb(db, toMigrate);
        if (migrated) {
          markMigrationCompleted();
        }
      } else if (Object.keys(legacy).length > 0) {
        markMigrationCompleted();
      }
    }

    hydratedFromIdb = true;
    hydrated = true;
    dirtyKeys.clear();

    if (changed) {
      notifyListeners();
    }
  })()
    .catch(() => {
      ensureMemoryCacheLoaded();
      hydrated = true;
    })
    .finally(() => {
      hydratePromise = null;
    });

  return hydratePromise;
}

export function subscribeSessionsChange(listener: SessionChangeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Limpa cache, ouvintes e estado de hidratação para testes unitários isolados
export function resetSessionsCacheForTests(): void {
  memoryCache.clear();
  listeners.clear();
  dirtyKeys.clear();
  cacheLoadedFromLocalStorage = false;
  lastSeenStorageRef = null;
  hydrated = false;
  hydratedFromIdb = false;
  hydratePromise = null;
  dbPromise = null;
  if (openDbInstance) {
    try {
      openDbInstance.close();
    } catch {
      // Ignora erro ao fechar conexão de teste
    }
    openDbInstance = null;
  }
}

export function buildSessionKey(gameId: GameId, slot: string): string {
  return `${gameId}:${slot}`;
}

export function saveGameSession<T>(key: string, payload: T): void {
  ensureMemoryCacheLoaded();
  memoryCache.set(key, payload);
  if (!hydrated) {
    dirtyKeys.add(key);
  }
  notifyListeners();

  if (getIndexedDB()) {
    void persistPutAsync(key, payload);
  } else {
    writeCacheToLocalStorage();
  }
}

export function loadGameSession<T>(key: string): T | null {
  ensureMemoryCacheLoaded();
  const value = memoryCache.get(key);
  if (value === undefined || value === null) return null;
  return value as T;
}

export function clearGameSession(key: string): void {
  ensureMemoryCacheLoaded();
  const existed = memoryCache.has(key);
  if (!existed && hydrated) return;

  if (existed) {
    memoryCache.delete(key);
  }
  if (!hydrated) {
    dirtyKeys.add(key);
  }

  if (existed) {
    notifyListeners();
  }

  if (getIndexedDB()) {
    removeKeyFromLegacyLocalStorage(key);
    void persistDeleteAsync(key);
  } else if (existed) {
    writeCacheToLocalStorage();
  }
}

export function hasGameSession(key: string): boolean {
  ensureMemoryCacheLoaded();
  const value = memoryCache.get(key);
  return value !== undefined && value !== null;
}

export function hasAnySessionForGame(gameId: GameId): boolean {
  ensureMemoryCacheLoaded();
  const prefix = `${gameId}:`;
  for (const [key, value] of memoryCache.entries()) {
    if (key.startsWith(prefix) && value !== null && value !== undefined) {
      return true;
    }
  }
  return false;
}
