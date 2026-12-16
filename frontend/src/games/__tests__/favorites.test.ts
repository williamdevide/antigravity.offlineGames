import { describe, expect, it } from 'vitest';
import { GAMES_CATALOG, sortGamesWithFavorites } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';

describe('Favoritos no Hub — Persistência e Ordenação Alfabética', () => {
  it('coloca jogos favoritados primeiro em ordem alfabética antes dos jogos normais', () => {
    const sorted = sortGamesWithFavorites(GAMES_CATALOG, ['chess', 'checkers', 'battleship']);
    expect(sorted.slice(0, 3).map((g) => g.title)).toEqual([
      'Batalha Naval',
      'Damas',
      'Xadrez',
    ]);
    // Os demais jogos seguem na ordem padrão do catálogo sem os favoritos duplicados
    expect(sorted.length).toBe(GAMES_CATALOG.length);
    expect(sorted[3].id).toBe('arrows');
  });

  it('toggleFavoriteGame adiciona e remove favoritos na store', () => {
    useGameStore.setState({ favoriteGames: [] });
    useGameStore.getState().toggleFavoriteGame('sudoku');
    useGameStore.getState().toggleFavoriteGame('ludo');
    expect(useGameStore.getState().favoriteGames).toEqual(['sudoku', 'ludo']);

    useGameStore.getState().toggleFavoriteGame('sudoku');
    expect(useGameStore.getState().favoriteGames).toEqual(['ludo']);
  });
});
