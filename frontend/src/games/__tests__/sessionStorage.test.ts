import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSIONS_STORAGE_KEY,
  buildSessionKey,
  clearGameSession,
  hasAnySessionForGame,
  hasGameSession,
  hydrateGameSessions,
  loadGameSession,
  resetSessionsCacheForTests,
  saveGameSession,
  subscribeSessionsChange,
} from '../../utils/sessionStorage';

interface MockIdbContext {
  records: Map<string, unknown>;
  idb: IDBFactory;
}

function createMockIndexedDB(initialEntries: Array<[string, unknown]> = []): MockIdbContext {
  const records = new Map<string, unknown>(initialEntries);
  const storeNames = new Set<string>();

  const idb = {
    open: (_name: string, _version?: number) => {
      const request: {
        result: unknown;
        error: DOMException | null;
        onsuccess: ((ev: Event) => void) | null;
        onerror: ((ev: Event) => void) | null;
        onupgradeneeded: ((ev: Event) => void) | null;
        onblocked: ((ev: Event) => void) | null;
      } = {
        result: null,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
      };

      const db = {
        objectStoreNames: {
          contains: (name: string) => storeNames.has(name),
        },
        createObjectStore: (name: string) => {
          storeNames.add(name);
          return {};
        },
        close: () => {},
        transaction: (_storeName: string, _mode: IDBTransactionMode) => {
          const tx: {
            oncomplete: ((ev: Event) => void) | null;
            onerror: ((ev: Event) => void) | null;
            onabort: ((ev: Event) => void) | null;
            objectStore: () => unknown;
          } = {
            oncomplete: null,
            onerror: null,
            onabort: null,
            objectStore: () => ({
              openCursor: () => {
                const cursorReq: {
                  result: { key: string; value: unknown; continue: () => void } | null;
                  onsuccess: ((ev: Event) => void) | null;
                  onerror: ((ev: Event) => void) | null;
                } = {
                  result: null,
                  onsuccess: null,
                  onerror: null,
                };
                const items = Array.from(records.entries());
                let idx = 0;

                const step = () => {
                  queueMicrotask(() => {
                    if (idx < items.length) {
                      const [key, value] = items[idx++];
                      cursorReq.result = { key, value, continue: step };
                    } else {
                      cursorReq.result = null;
                    }
                    cursorReq.onsuccess?.(new Event('success'));
                  });
                };

                step();
                return cursorReq;
              },
              put: (value: unknown, key: string) => {
                records.set(key, value);
                queueMicrotask(() => tx.oncomplete?.(new Event('complete')));
                return {};
              },
              delete: (key: string) => {
                records.delete(key);
                queueMicrotask(() => tx.oncomplete?.(new Event('complete')));
                return {};
              },
            }),
          };
          return tx;
        },
      };

      request.result = db;
      queueMicrotask(() => {
        if (!storeNames.has('sessions')) {
          request.onupgradeneeded?.(new Event('upgradeneeded'));
        }
        request.onsuccess?.(new Event('success'));
      });

      return request as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return { records, idb };
}

describe('Persistência de Sessões (Retomar de Onde Parou)', () => {
  const memoryMap = new Map<string, string>();
  const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalIndexedDbDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');

  beforeEach(() => {
    resetSessionsCacheForTests();
    memoryMap.clear();
    const mockStorage: Storage = {
      get length() {
        return memoryMap.size;
      },
      clear: () => memoryMap.clear(),
      getItem: (key: string) => memoryMap.get(key) ?? null,
      key: (index: number) => Array.from(memoryMap.keys())[index] ?? null,
      removeItem: (key: string) => {
        memoryMap.delete(key);
      },
      setItem: (key: string, value: string) => {
        memoryMap.set(key, value);
      },
    };
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'indexedDB', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    resetSessionsCacheForTests();
    if (originalLocalStorageDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorageDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
    if (originalIndexedDbDescriptor) {
      Object.defineProperty(globalThis, 'indexedDB', originalIndexedDbDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'indexedDB');
    }
  });

  it('salva, consulta e limpa sessões de partidas sem afetar outros jogos', () => {
    const arrowsKey = buildSessionKey('arrows', 'easy');
    const spiderKey = buildSessionKey('spider', 'normal');

    expect(hasGameSession(arrowsKey)).toBe(false);
    expect(hasAnySessionForGame('arrows')).toBe(false);

    saveGameSession(arrowsKey, { level: 3, lives: 2, removed: ['a1'] });
    saveGameSession(spiderKey, { moves: 12 });

    expect(hasGameSession(arrowsKey)).toBe(true);
    expect(hasAnySessionForGame('arrows')).toBe(true);
    expect(hasAnySessionForGame('battleship')).toBe(false);

    const loaded = loadGameSession<{ level: number; lives: number; removed: string[] }>(arrowsKey);
    expect(loaded).toEqual({ level: 3, lives: 2, removed: ['a1'] });

    clearGameSession(arrowsKey);
    expect(hasGameSession(arrowsKey)).toBe(false);
    expect(hasAnySessionForGame('arrows')).toBe(false);
    expect(hasGameSession(spiderKey)).toBe(true);
  });

  it('hidrata sessões do IndexedDB e migra silenciosamente dados legados do localStorage', async () => {
    const chessKey = buildSessionKey('chess', 'hard');
    const sudokuKey = buildSessionKey('sudoku', 'normal');

    // Dados pré-existentes no IndexedDB (devem prevalecer em caso de colisão)
    const { records, idb } = createMockIndexedDB([[chessKey, { moves: 18, source: 'idb' }]]);
    Object.defineProperty(globalThis, 'indexedDB', {
      value: idb,
      configurable: true,
      writable: true,
    });

    // Dados legados no localStorage (sudoku deve migrar; chess no IDB não deve ser sobrescrito)
    memoryMap.set(
      SESSIONS_STORAGE_KEY,
      JSON.stringify({
        [chessKey]: { moves: 2, source: 'legacy' },
        [sudokuKey]: { filled: 42 },
      }),
    );

    const onChange = vi.fn();
    const unsubscribe = subscribeSessionsChange(onChange);

    await hydrateGameSessions();
    // Idempotência: segunda chamada não deve falhar nem duplicar notificação
    await hydrateGameSessions();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(loadGameSession<{ moves: number; source: string }>(chessKey)).toEqual({
      moves: 18,
      source: 'idb',
    });
    expect(loadGameSession<{ filled: number }>(sudokuKey)).toEqual({ filled: 42 });
    expect(hasAnySessionForGame('sudoku')).toBe(true);
    expect(records.get(sudokuKey)).toEqual({ filled: 42 });
    expect(records.get(chessKey)).toEqual({ moves: 18, source: 'idb' });

    unsubscribe();
  });

  it('notifica subscribeSessionsChange em saveGameSession e clearGameSession até desinscrição', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSessionsChange(listener);
    const ludoKey = buildSessionKey('ludo', 'easy');

    saveGameSession(ludoKey, { turn: 2 });
    expect(listener).toHaveBeenCalledTimes(1);

    clearGameSession(ludoKey);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    saveGameSession(ludoKey, { turn: 3 });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('funciona em fallback seguro via localStorage quando indexedDB não existe', async () => {
    const key = buildSessionKey('backgammon', 'normal');
    memoryMap.set(SESSIONS_STORAGE_KEY, JSON.stringify({ [key]: { round: 5 } }));

    await expect(hydrateGameSessions()).resolves.toBeUndefined();
    expect(loadGameSession<{ round: number }>(key)).toEqual({ round: 5 });

    saveGameSession(key, { round: 6 });
    expect(JSON.parse(memoryMap.get(SESSIONS_STORAGE_KEY) ?? '{}')).toEqual({
      [key]: { round: 6 },
    });
  });
});
