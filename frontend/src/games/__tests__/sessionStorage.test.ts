import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildSessionKey,
  clearGameSession,
  hasAnySessionForGame,
  hasGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';

describe('Persistência de Sessões (Retomar de Onde Parou)', () => {
  const memoryMap = new Map<string, string>();
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  beforeEach(() => {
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
  });

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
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
});
