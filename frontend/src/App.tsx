import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Difficulty, GameId } from './types/game';
import { useGameStore } from './store/useGameStore';
import { HubScreen } from './components/HubScreen';
import { DifficultyModal } from './components/DifficultyModal';
import { ArrowsGame } from './games/arrows/ArrowsGame';
import { BattleshipGame } from './games/battleship/BattleshipGame';
import { SpiderGame } from './games/spider/SpiderGame';
import { SoccerGame } from './games/soccer/SoccerGame';

type ActiveRoute =
  | { screen: 'hub' }
  | { screen: 'game'; gameId: GameId; difficulty: Difficulty; soccerMode: '1p' | '2p' };

export function App() {
  const { theme } = useGameStore();
  const [route, setRoute] = useState<ActiveRoute>({ screen: 'hub' });
  const [modalGameId, setModalGameId] = useState<GameId | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#020617' : '#F8FAFC');
    }
  }, [theme]);

  const handleStartGame = (
    gameId: GameId,
    difficulty: Difficulty,
    mode: '1p' | '2p' = '1p',
  ) => {
    setModalGameId(null);
    setRoute({ screen: 'game', gameId, difficulty, soccerMode: mode });
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      <AnimatePresence mode="wait">
        {route.screen === 'hub' ? (
          <motion.div
            key="hub"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="h-full w-full"
          >
            <HubScreen onSelectGame={(id) => setModalGameId(id)} />
          </motion.div>
        ) : (
          <motion.div
            key={`${route.gameId}-${route.difficulty}-${route.soccerMode}`}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.2 }}
            className="h-full w-full"
          >
            {route.gameId === 'arrows' && (
              <ArrowsGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'battleship' && (
              <BattleshipGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'spider' && (
              <SpiderGame
                difficulty={route.difficulty}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
            {route.gameId === 'soccer' && (
              <SoccerGame
                difficulty={route.difficulty}
                mode={route.soccerMode}
                onBack={() => setRoute({ screen: 'hub' })}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <DifficultyModal
        gameId={modalGameId}
        onClose={() => setModalGameId(null)}
        onStart={handleStartGame}
      />
    </div>
  );
}
