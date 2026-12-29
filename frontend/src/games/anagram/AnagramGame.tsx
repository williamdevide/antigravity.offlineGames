import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CornerDownLeft,
  Delete,
  Eraser,
  Lightbulb,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import { playFeel } from '../shared/gameFeel';
import { normalizePtBr } from '../shared/gridEngine';
import {
  backspaceAnagram,
  clearAnagramSelection,
  computeAnagramStars,
  createAnagramGame,
  deselectAnagramTile,
  getAnagramCurrentWord,
  selectAnagramLetter,
  selectAnagramTile,
  shuffleAnagramTiles,
  submitAnagramWord,
  useAnagramHint,
  type AnagramState,
} from './engine';

interface AnagramGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

export function AnagramGame({ difficulty, onBack }: AnagramGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'anagram', difficulty);
  const sessionKey = useMemo(() => buildSessionKey('anagram' as never, difficulty), [difficulty]);

  const [state, setState] = useState<AnagramState>(() => {
    const saved = loadGameSession<AnagramState>(sessionKey);
    if (saved && saved.status === 'playing' && saved.challenge && Array.isArray(saved.tiles)) {
      return saved;
    }
    return createAnagramGame(difficulty, initialLevel);
  });

  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bonus' | 'bad' | 'info' } | null>(null);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const concludedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (state.status === 'playing') {
      saveGameSession(sessionKey, state);
    } else {
      clearGameSession(sessionKey);
    }
  }, [sessionKey, state]);

  // Conclusão fora do updater
  useEffect(() => {
    if (concludedRef.current || state.status !== 'won') return;
    concludedRef.current = true;
    const stars = computeAnagramStars(state);
    completeLevel('anagram' as never, difficulty, stars, state.score);
    playFeel('victory');
    scheduleTimer(() => {
      setResult({
        won: true,
        stars,
        title: 'Mestre dos Anagramas!',
        subtitle: state.keywordFound
          ? `Palavra-chave "${state.challenge.keyword}" descoberta!`
          : `Você atingiu a meta de ${state.challenge.targetWords} palavras.`,
      });
    }, 450);
  }, [completeLevel, difficulty, scheduleTimer, state]);

  const showToast = useCallback(
    (text: string, tone: 'good' | 'bonus' | 'bad' | 'info') => {
      setFeedback({ text, tone });
      scheduleTimer(() => {
        setFeedback((curr) => (curr?.text === text ? null : curr));
      }, 1600);
    },
    [scheduleTimer],
  );

  const handleSubmit = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
    const outcome = submitAnagramWord(state);
    setState(outcome.state);
    switch (outcome.result) {
      case 'keyword':
        playFeel('combo');
        showToast(`Palavra-chave ${outcome.displayWord}! +${outcome.points} pts`, 'bonus');
        break;
      case 'curated':
        playFeel('tap');
        showToast(`${outcome.displayWord}! +${outcome.points} pts`, 'good');
        break;
      case 'extra':
        playFeel('combo');
        showToast(`Extra ${outcome.displayWord}! +${outcome.points} pts`, 'bonus');
        break;
      case 'already_found':
        showToast('Palavra já encontrada', 'info');
        break;
      case 'too_short':
        playFeel('error');
        showToast('Mínimo de 3 letras', 'bad');
        break;
      case 'invalid_letters':
        playFeel('error');
        showToast('Use apenas as peças disponíveis', 'bad');
        break;
      case 'not_found':
        playFeel('error');
        showToast('Palavra não reconhecida', 'bad');
        break;
      default:
        break;
    }
  }, [pauseOverlay, result, showToast, state]);

  const handleHint = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
    const { state: next, hint } = useAnagramHint(state);
    if (!hint) {
      showToast('Sem dicas disponíveis', 'info');
      return;
    }
    setState(next);
    audioEngine.playHint();
    showToast(`Dica: ${hint.preview}`, 'info');
  }, [pauseOverlay, result, showToast, state]);

  const handleShuffle = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
    playFeel('tap');
    setState((curr) => shuffleAnagramTiles(curr, Date.now() + Math.floor(Math.random() * 1000)));
  }, [pauseOverlay, result]);

  const resetGame = useCallback(
    (nextLevel: number) => {
      clearTimers();
      concludedRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setFeedback(null);
      setPauseOverlay('none');
      setState(createAnagramGame(difficulty, nextLevel));
    },
    [clearTimers, difficulty, sessionKey],
  );

  // Teclado físico
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pauseOverlay !== 'none' || result || state.status !== 'playing') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setState((curr) => backspaceAnagram(curr));
      } else if (e.key === ' ') {
        e.preventDefault();
        handleShuffle();
      } else if (/^[a-zA-ZÀ-ÿ]$/.test(e.key)) {
        e.preventDefault();
        setState((curr) => selectAnagramLetter(curr, e.key));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleShuffle, handleSubmit, pauseOverlay, result, state.status]);

  const currentWord = getAnagramCurrentWord(state);
  const selectedSet = useMemo(() => new Set(state.selectedTileIds), [state.selectedTileIds]);
  const tilesById = useMemo(() => new Map(state.tiles.map((t) => [t.id, t])), [state.tiles]);
  const progressPct = Math.min(
    100,
    Math.round((state.foundWords.length / Math.max(1, state.challenge.targetWords)) * 100),
  );

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/colorsort-bg.webp"
      overlayClassName="bg-slate-950/30 dark:bg-slate-950/65"
    >
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Anagrama PT-BR"
          levelLabel={`Nível ${state.level} • ${state.challenge.category}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('anagram' as never, difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={() => setPauseOverlay((c) => (c === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => resetGame(state.level)}
        />

        <main className="mx-auto flex min-h-0 w-full max-w-lg min-w-0 flex-1 flex-col gap-2.5 overflow-x-hidden overflow-y-auto px-3 py-2">
          {/* Progresso e pontuação */}
          <div className="milkfed-card rounded-2xl border p-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
              <span className="milkfed-text-primary">
                Meta <strong className="font-mono font-black">{Math.min(state.foundWords.length, state.challenge.targetWords)}/{state.challenge.targetWords}</strong>
              </span>
              <span className="milkfed-text-secondary">
                Extras: <strong className="milkfed-text-primary font-mono font-black">{state.extraWords.length}</strong>
              </span>
              <span className="milkfed-text-secondary">
                Pts: <strong className="milkfed-text-primary font-mono font-black">{state.score}</strong>
              </span>
            </div>
            <div className="milkfed-muted mt-2 h-2.5 w-full overflow-hidden rounded-full border">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="milkfed-elevated mt-2.5 rounded-2xl border border-l-4 border-l-[#FF6B00] px-3 py-2 shadow-xs">
              <div className="text-xs font-black tracking-wider text-[var(--accent-strong)] uppercase">
                Pista ({state.challenge.keywordNormalized.length} letras)
              </div>
              <p className="milkfed-text-primary mt-0.5 text-[15px] leading-snug font-extrabold sm:text-base">
                {state.challenge.clue}
              </p>
            </div>
            {state.hintReveal && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-950 dark:bg-amber-950/70 dark:text-amber-200">
                <Lightbulb className="h-4 w-4" />
                <span className="font-mono tracking-widest">{state.hintReveal.preview}</span>
              </div>
            )}
          </div>

          {/* Lista de palavras encontradas */}
          <div className="milkfed-card min-h-[78px] rounded-2xl border p-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="milkfed-text-secondary text-[13px] font-black tracking-wide uppercase">
                Encontradas ({state.foundWords.length})
              </span>
              {state.keywordFound && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-slate-950">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Palavra-chave!</span>
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {state.foundWords.length === 0 && state.extraWords.length === 0 ? (
                <span className="milkfed-text-secondary text-[13px] leading-snug font-bold">
                  Monte palavras de 3 a {state.challenge.keywordNormalized.length} letras usando as peças abaixo.
                </span>
              ) : (
                <>
                  {state.foundWords.map((word) => {
                    const isKey = normalizePtBr(word) === state.challenge.keywordNormalized;
                    return (
                      <span
                        key={word}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-sm font-extrabold ${
                          isKey
                            ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-500/60'
                            : 'bg-emerald-500 text-white'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{word}</span>
                      </span>
                    );
                  })}
                  {state.extraWords.map((word) => (
                    <span
                      key={`extra-${word}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-2.5 py-1 font-mono text-sm font-extrabold text-white"
                    >
                      <span>{word}</span>
                    </span>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Feedback inline */}
          {feedback && (
            <div
              className={`rounded-2xl px-3 py-2 text-center text-sm font-black shadow-xs ${
                feedback.tone === 'bonus'
                  ? 'bg-amber-400 text-slate-950'
                  : feedback.tone === 'good'
                    ? 'bg-emerald-500 text-white'
                    : feedback.tone === 'bad'
                      ? 'bg-rose-500 text-white'
                      : 'bg-indigo-600 text-white'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Bandeja da palavra montada */}
          <div className="milkfed-card flex min-h-[76px] flex-col items-center justify-center rounded-3xl border p-3 shadow-sm">
            <div className="flex min-h-[52px] w-full flex-wrap items-center justify-center gap-1.5">
              {state.selectedTileIds.length === 0 ? (
                <span className="milkfed-text-secondary font-mono text-[15px] font-bold tracking-wide">
                  {currentWord || 'Toque nas letras'}
                </span>
              ) : (
                state.selectedTileIds.map((id) => {
                  const tile = tilesById.get(id);
                  if (!tile) return null;
                  return (
                    <button
                      key={`sel-${id}`}
                      type="button"
                      onClick={() => {
                        playFeel('tap');
                        setState((curr) => deselectAnagramTile(curr, id));
                      }}
                      aria-label={`Remover letra ${tile.letter}`}
                      className="flex h-12 w-11 items-center justify-center rounded-2xl border-b-4 border-indigo-700 bg-indigo-600 font-mono text-xl font-black text-white shadow-sm transition-transform active:scale-95"
                    >
                      {tile.letter}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Peças táteis embaralhadas */}
          <div className="flex flex-wrap items-center justify-center gap-2 py-1" aria-label="Peças disponíveis">
            {state.tiles.map((tile) => {
              const used = selectedSet.has(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used || state.status !== 'playing' || pauseOverlay !== 'none'}
                  onClick={() => {
                    playFeel('tap');
                    setState((curr) => selectAnagramTile(curr, tile.id));
                  }}
                  aria-label={`Selecionar letra ${tile.letter}`}
                  className={`flex h-14 w-12 items-center justify-center rounded-2xl border-b-4 font-mono text-2xl font-black shadow-md transition-all active:translate-y-0.5 active:scale-95 sm:h-14 sm:w-14 ${
                    used
                      ? 'border-slate-300 bg-slate-200/50 text-transparent shadow-none dark:border-slate-800 dark:bg-slate-800/40'
                      : 'milkfed-elevated milkfed-text-primary border-amber-400/90 hover:brightness-105'
                  }`}
                >
                  {tile.letter}
                </button>
              );
            })}
          </div>

          {/* Ações */}
          <div className="pb-safe mt-auto flex flex-col gap-2 pt-1">
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={handleShuffle}
                aria-label="Embaralhar letras"
                className="milkfed-elevated milkfed-text-primary flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 text-[13px] leading-none font-black shadow-xs active:scale-95 sm:text-sm"
              >
                <Shuffle className="h-4 w-4" />
                <span>Misturar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playFeel('tap');
                  setState((curr) => backspaceAnagram(curr));
                }}
                disabled={state.selectedTileIds.length === 0}
                className="milkfed-elevated milkfed-text-primary flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 text-[13px] leading-none font-black shadow-xs active:scale-95 disabled:opacity-45 sm:text-sm"
              >
                <Delete className="h-4 w-4" />
                <span>Apagar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playFeel('tap');
                  setState((curr) => clearAnagramSelection(curr));
                }}
                disabled={state.selectedTileIds.length === 0}
                className="milkfed-elevated milkfed-text-primary flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 text-[13px] leading-none font-black shadow-xs active:scale-95 disabled:opacity-45 sm:text-sm"
              >
                <Eraser className="h-4 w-4" />
                <span>Limpar</span>
              </button>
              <button
                type="button"
                onClick={handleHint}
                disabled={state.hintsLeft <= 0}
                className="milkfed-elevated milkfed-text-primary flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-b-2 px-1 text-[13px] leading-none font-black shadow-xs active:scale-95 disabled:opacity-45 sm:text-sm"
              >
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <span>Dica ({state.hintsLeft})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={state.selectedTileIds.length < 3}
              className="arcade-btn-3d flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-b-[#C2410C] bg-[#FF6B00] px-4 text-[15px] font-black text-white shadow-md disabled:opacity-50"
            >
              <CornerDownLeft className="h-4.5 w-4.5" />
              <span>Enviar Palavra</span>
            </button>
          </div>
        </main>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Anagrama PT-BR"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => resetGame(state.level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={() => {
          clearTimers();
          concludedRef.current = true;
          clearGameSession(sessionKey);
          recordDefeat(1);
          audioEngine.playDefeat();
          setPauseOverlay('none');
          setResult({
            won: false,
            stars: 0,
            title: 'Partida Encerrada',
            subtitle: `A palavra-chave era "${state.challenge.keyword}".`,
          });
        }}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Palavras', value: `${state.foundWords.length}/${state.challenge.targetWords}` },
          { label: 'Extras', value: state.extraWords.length },
          { label: 'Pontuação', value: state.score },
        ]}
        onNextLevel={result?.won ? () => resetGame(state.level + 1) : undefined}
        onRetry={() => resetGame(state.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
