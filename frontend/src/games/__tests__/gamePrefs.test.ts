import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  let needsShim = typeof globalThis.localStorage === 'undefined';
  if (!needsShim) {
    try {
      globalThis.localStorage.getItem('__probe__');
      needsShim = typeof globalThis.localStorage.setItem !== 'function';
    } catch {
      needsShim = true;
    }
  }
  if (needsShim) {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value));
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
        clear: () => {
          store.clear();
        },
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  }
  if (typeof globalThis.window === 'undefined') {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: globalThis.localStorage },
    });
  }
});

import { useGameStore } from '../../store/useGameStore';

describe('Preferências Modulares por Jogo (gamePrefs)', () => {
  beforeEach(() => {
    useGameStore.setState({
      theme: 'light',
      soundEnabled: true,
      gamePrefs: {},
      checkersVariant: 'br',
      soccerMatchFormat: '3goals',
    });
  });

  it('retorna fallback quando preferência não existe e lê valores salvos inclusive falsy', () => {
    const store = useGameStore.getState();

    expect(store.getGamePref('sudoku', 'autoNotes', true)).toBe(true);
    expect(store.getGamePref('sudoku', 'timerLimit', 0)).toBe(0);

    store.setGamePref('sudoku', 'autoNotes', false);
    store.setGamePref('sudoku', 'timerLimit', 0);
    store.setGamePref('sudoku', 'label', '');

    const updated = useGameStore.getState();
    expect(updated.getGamePref('sudoku', 'autoNotes', true)).toBe(false);
    expect(updated.getGamePref('sudoku', 'timerLimit', 99)).toBe(0);
    expect(updated.getGamePref('sudoku', 'label', 'default')).toBe('');
  });

  it('aplica patchGamePrefs preservando chaves irmãs e mantendo isolamento entre jogos', () => {
    const store = useGameStore.getState();

    store.setGamePref('chess', 'boardTheme', 'wood');
    store.patchGamePrefs('chess', { showHints: true, moveSpeed: 'fast' });
    store.patchGamePrefs('ludo', { boardTheme: 'neon', quickStart: true });

    const state = useGameStore.getState();
    expect(state.getGamePref('chess', 'boardTheme', 'classic')).toBe('wood');
    expect(state.getGamePref('chess', 'showHints', false)).toBe(true);
    expect(state.getGamePref('chess', 'moveSpeed', 'normal')).toBe('fast');

    expect(state.getGamePref('ludo', 'boardTheme', 'classic')).toBe('neon');
    expect(state.getGamePref('ludo', 'quickStart', false)).toBe(true);
    expect(state.getGamePref('ludo', 'showHints', false)).toBe(false);
    expect(state.getGamePref('arrows', 'boardTheme', 'classic')).toBe('classic');
  });

  it('preserva gamePrefs e preferências de usuário ao executar resetProgress', () => {
    useGameStore.getState().setTheme('dark');
    useGameStore.getState().setGamePref('colorsort', 'tubeStyle', 'crystal');
    useGameStore.getState().completeLevel('colorsort', 'easy', 3, 500);

    useGameStore.getState().resetProgress();

    const state = useGameStore.getState();
    expect(state.progress.colorsort.easy.wins).toBe(0);
    expect(state.theme).toBe('dark');
    expect(state.soundEnabled).toBe(true);
    expect(state.getGamePref('colorsort', 'tubeStyle', 'classic')).toBe('crystal');
  });

  it('mantém ações legadas intactas e espelhadas em gamePrefs', () => {
    useGameStore.getState().setCheckersVariant('us');
    useGameStore.getState().setSoccerMatchFormat('5goals');

    const state = useGameStore.getState();
    expect(state.checkersVariant).toBe('us');
    expect(state.soccerMatchFormat).toBe('5goals');
    expect(state.getGamePref('checkers', 'variant', 'br')).toBe('us');
    expect(state.getGamePref('soccer', 'matchFormat', '3goals')).toBe('5goals');
  });

  it('sanitiza gamePrefs inválidos no merge da persistência', () => {
    const merge = useGameStore.persist.getOptions().merge;
    expect(merge).toBeTypeOf('function');

    const merged = merge!(
      {
        gamePrefs: {
          chess: { boardTheme: 'marble', invalidUndef: undefined },
          brokenArray: ['nope'] as unknown as Record<string, unknown>,
        },
      },
      useGameStore.getState(),
    );

    expect(merged.gamePrefs).toEqual({
      chess: { boardTheme: 'marble' },
    });
  });
});
