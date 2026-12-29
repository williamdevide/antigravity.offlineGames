import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Heart, Lightbulb, Sparkles } from 'lucide-react';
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
import {
  HANGMAN_MAX_MISTAKES,
  advanceHangmanRound,
  computeHangmanStars,
  createHangmanMatch,
  getCurrentHangmanWord,
  getHangmanDisplayChars,
  guessHangmanLetter,
  useHangmanHint,
  type HangmanState,
} from './engine';

interface HangmanGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

function readSafeLevel(
  progress: ReturnType<typeof useGameStore.getState>['progress'],
  gameId: string,
  difficulty: Difficulty,
): number {
  const map = progress as unknown as Record<string, typeof progress.arrows | undefined>;
  return map[gameId]?.[difficulty]?.level ?? 1;
}

/**
 * Ilustração SVG minimalista clean em traço suave (sem violência gráfica).
 * Desenha os 6 estágios de erro de forma leve e amigável.
 */
function HangmanMinimalFigure({ mistakes }: { mistakes: number }) {
  return (
    <svg
      viewBox="0 0 180 156"
      className="h-28 w-28 shrink-0 sm:h-36 sm:w-40"
      aria-label={`Erros: ${mistakes} de ${HANGMAN_MAX_MISTAKES}`}
      role="img"
    >
      {/* Estrutura minimalista de apoio */}
      <path
        d="M28 142 H104 M54 142 V20 H118 V36"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-slate-400 dark:text-slate-500"
      />
      {/* Detalhe decorativo na base */}
      <circle cx="54" cy="20" r="3" className="fill-indigo-400 dark:fill-indigo-300" />

      {/* 1: Cabeça */}
      {mistakes >= 1 && (
        <g className="text-slate-800 dark:text-slate-100">
          <circle
            cx="118"
            cy="52"
            r="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
          />
          {mistakes >= 6 ? (
            <>
              <path
                d="M112 49 L115 52 M115 49 L112 52 M121 49 L124 52 M124 49 L121 52"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M113 59 Q118 55 123 59"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="113" cy="50" r="1.7" fill="currentColor" />
              <circle cx="123" cy="50" r="1.7" fill="currentColor" />
              <path
                d={mistakes >= 4 ? 'M113 58 Q118 55 123 58' : 'M113 56 Q118 60 123 56'}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          )}
        </g>
      )}

      {/* 2: Tronco */}
      {mistakes >= 2 && (
        <line
          x1="118"
          y1="67"
          x2="118"
          y2="105"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="text-indigo-600 dark:text-indigo-400"
        />
      )}

      {/* 3: Braço esquerdo */}
      {mistakes >= 3 && (
        <line
          x1="118"
          y1="77"
          x2="96"
          y2="92"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="text-indigo-600 dark:text-indigo-400"
        />
      )}

      {/* 4: Braço direito */}
      {mistakes >= 4 && (
        <line
          x1="118"
          y1="77"
          x2="140"
          y2="92"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="text-indigo-600 dark:text-indigo-400"
        />
      )}

      {/* 5: Perna esquerda */}
      {mistakes >= 5 && (
        <line
          x1="118"
          y1="105"
          x2="101"
          y2="132"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="text-rose-500 dark:text-rose-400"
        />
      )}

      {/* 6: Perna direita */}
      {mistakes >= 6 && (
        <line
          x1="118"
          y1="105"
          x2="135"
          y2="132"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="text-rose-500 dark:text-rose-400"
        />
      )}
    </svg>
  );
}

export function HangmanGame({ difficulty, onBack }: HangmanGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = readSafeLevel(progress, 'hangman', difficulty);
  const sessionKey = useMemo(() => buildSessionKey('hangman' as never, difficulty), [difficulty]);

  const [state, setState] = useState<HangmanState>(() => {
    const saved = loadGameSession<HangmanState>(sessionKey);
    if (saved && saved.matchStatus === 'playing' && Array.isArray(saved.words) && saved.words.length > 0) {
      return saved;
    }
    return createHangmanMatch(difficulty, initialLevel);
  });

  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(null);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const concludedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  // Persistência automática de sessão em andamento
  useEffect(() => {
    if (state.matchStatus === 'playing') {
      saveGameSession(sessionKey, state);
    } else {
      clearGameSession(sessionKey);
    }
  }, [sessionKey, state]);

  // Conclusão da partida fora do updater
  useEffect(() => {
    if (concludedRef.current) return;
    if (state.matchStatus === 'won') {
      concludedRef.current = true;
      const stars = computeHangmanStars(state);
      completeLevel('hangman' as never, difficulty, stars, state.score);
      playFeel('victory');
      scheduleTimer(() => {
        setResult({
          won: true,
          stars,
          title: 'Série Completa!',
          subtitle: `Você descobriu todas as ${state.words.length} palavras!`,
        });
      }, 450);
    } else if (state.matchStatus === 'lost') {
      concludedRef.current = true;
      recordDefeat(1);
      audioEngine.playDefeat();
      const word = getCurrentHangmanWord(state);
      scheduleTimer(() => {
        setResult({
          won: false,
          stars: 0,
          title: 'Fim da Série',
          subtitle: `A palavra era "${word.display}".`,
        });
      }, 550);
    }
  }, [completeLevel, difficulty, recordDefeat, scheduleTimer, state]);

  const showToast = useCallback(
    (text: string, tone: 'good' | 'bad' | 'info') => {
      setFeedback({ text, tone });
      scheduleTimer(() => {
        setFeedback((curr) => (curr?.text === text ? null : curr));
      }, 1500);
    },
    [scheduleTimer],
  );

  const handleGuess = useCallback(
    (letter: string) => {
      if (pauseOverlay !== 'none' || result || state.matchStatus !== 'playing' || state.roundStatus !== 'playing') {
        return;
      }
      const outcome = guessHangmanLetter(state, letter);
      if (outcome.ignored) return;
      setState(outcome.state);
      if (outcome.hit) {
        if (outcome.state.roundStatus === 'won') {
          playFeel('combo');
          showToast('Palavra descoberta!', 'good');
        } else {
          playFeel('tap');
        }
      } else {
        playFeel('error');
        showToast(`Sem a letra ${outcome.letter}`, 'bad');
      }
    },
    [pauseOverlay, result, showToast, state],
  );

  const handleHint = useCallback(() => {
    if (pauseOverlay !== 'none' || result || state.matchStatus !== 'playing' || state.roundStatus !== 'playing') {
      return;
    }
    const { state: next, revealedLetter } = useHangmanHint(state);
    if (!revealedLetter) {
      showToast('Sem dicas restantes', 'info');
      return;
    }
    setState(next);
    audioEngine.playHint();
    showToast(`Dica: letra ${revealedLetter} revelada`, 'info');
  }, [pauseOverlay, result, showToast, state]);

  const handleNextWord = useCallback(() => {
    if (state.roundStatus !== 'won' || state.matchStatus !== 'playing') return;
    playFeel('select');
    setState((curr) => advanceHangmanRound(curr));
  }, [state.matchStatus, state.roundStatus]);

  const resetGame = useCallback(
    (nextLevel: number) => {
      clearTimers();
      concludedRef.current = false;
      clearGameSession(sessionKey);
      setResult(null);
      setFeedback(null);
      setPauseOverlay('none');
      setState(createHangmanMatch(difficulty, nextLevel, Date.now() % 997));
    },
    [clearTimers, difficulty, sessionKey],
  );

  // Teclado físico
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pauseOverlay !== 'none' || result) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter' && state.roundStatus === 'won' && state.matchStatus === 'playing') {
        e.preventDefault();
        handleNextWord();
        return;
      }
      if (/^[a-zA-ZÀ-ÿ]$/.test(e.key)) {
        e.preventDefault();
        handleGuess(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleGuess, handleNextWord, pauseOverlay, result, state.matchStatus, state.roundStatus]);

  const currentWord = getCurrentHangmanWord(state);
  const displayChars = getHangmanDisplayChars(
    currentWord,
    state.guessedLetters,
    state.hintedLetters,
    state.roundStatus === 'lost',
  );
  const livesLeft = Math.max(0, state.maxMistakes - state.mistakes);
  const guessedSet = useMemo(() => new Set(state.guessedLetters), [state.guessedLetters]);
  const wordLettersSet = useMemo(() => new Set(currentWord.normalized.split('')), [currentWord.normalized]);

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/sudoku-bg.webp"
      overlayClassName="bg-slate-950/30 dark:bg-slate-950/65"
    >
      <div className="flex h-full w-full flex-col overflow-x-hidden">
        <GameHud
          title="Forca PT-BR"
          levelLabel={`Nível ${state.level} • Palavra ${state.roundIndex + 1}/${state.words.length}`}
          difficulty={difficulty}
          difficultyLabelOverride={getDifficultyLabelForGame('hangman' as never, difficulty)}
          paused={pauseOverlay !== 'none'}
          onBack={onBack}
          onPause={() => setPauseOverlay((c) => (c === 'paused' ? 'none' : 'paused'))}
          onSurrender={() => setPauseOverlay('confirm_surrender')}
          onRestart={() => resetGame(state.level)}
        />

        {/* Área principal responsiva */}
        <main className="mx-auto flex min-h-0 w-full max-w-lg min-w-0 flex-1 flex-col justify-between gap-2.5 overflow-x-hidden overflow-y-auto px-3 py-2">
          {/* Status compacto e legível */}
          <div className="milkfed-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 shadow-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex min-w-0 shrink items-center gap-1 truncate rounded-full bg-indigo-600 px-3 py-1 text-[13px] font-black text-white shadow-xs">
                {currentWord.category}
              </span>
              <span className="milkfed-text-secondary shrink-0 text-sm font-extrabold">
                Pts: <strong className="milkfed-text-primary font-mono">{state.score}</strong>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1" aria-label={`${livesLeft} chances restantes`}>
              {Array.from({ length: state.maxMistakes }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`h-4.5 w-4.5 transition-all ${
                    idx < livesLeft
                      ? 'fill-rose-500 text-rose-500'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Ilustração minimalista + card editorial da pista + slots */}
          <div className="milkfed-card flex min-w-0 flex-col items-center gap-3 rounded-3xl border px-3 py-3 shadow-sm">
            <div className="flex w-full min-w-0 items-center gap-2.5 sm:gap-3">
              <HangmanMinimalFigure mistakes={state.mistakes} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="milkfed-elevated min-w-0 rounded-2xl border border-l-4 border-l-[#FF6B00] px-3 py-2.5 shadow-sm">
                  <div className="text-xs font-black tracking-wider text-[var(--accent-strong)] uppercase">
                    Pista
                  </div>
                  <p className="milkfed-text-primary mt-1 text-[15px] leading-snug font-extrabold break-words sm:text-base">
                    {currentWord.clue}
                  </p>
                </div>

                {feedback && (
                  <div
                    className={`rounded-xl px-3 py-1.5 text-center text-sm font-black shadow-xs ${
                      feedback.tone === 'good'
                        ? 'bg-emerald-500 text-white'
                        : feedback.tone === 'bad'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>
            </div>

            {/* Letras da palavra (exibe sempre grafia acentuada oficial) */}
            <div
              className="flex w-full flex-wrap items-center justify-center gap-1 pt-1 sm:gap-1.5"
              aria-label="Palavra secreta"
            >
              {displayChars.map((ch, idx) => {
                const slotSizeClass =
                  displayChars.length <= 7
                    ? 'h-12 w-10 text-2xl'
                    : displayChars.length <= 10
                      ? 'h-11 w-8 text-xl'
                      : 'h-10 w-7 text-lg';

                return (
                  <div
                    key={`${state.roundIndex}-${idx}`}
                    className={`flex items-center justify-center rounded-xl border-b-4 font-mono font-black transition-all ${slotSizeClass} ${
                      ch.revealed
                        ? ch.hinted
                          ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-400 dark:bg-amber-950/70 dark:text-amber-200'
                          : state.roundStatus === 'lost' && !guessedSet.has(ch.normalized)
                            ? 'border-rose-500 bg-rose-100 text-rose-900 dark:border-rose-500 dark:bg-rose-950/70 dark:text-rose-200'
                            : 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/70 dark:text-emerald-100'
                        : 'milkfed-elevated milkfed-text-primary border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {ch.revealed ? ch.display : ''}
                  </div>
                );
              })}
            </div>

            {/* Barra de ação da rodada */}
            <div className="flex w-full items-center justify-between gap-2 pt-1">
              {state.roundStatus === 'won' && state.matchStatus === 'playing' ? (
                <button
                  type="button"
                  onClick={handleNextWord}
                  className="arcade-btn-3d flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border-b-emerald-800 bg-emerald-600 px-4 text-sm font-black text-white shadow-md"
                >
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span>Próxima Palavra</span>
                  <ArrowRight className="h-4.5 w-4.5" />
                </button>
              ) : (
                <>
                  <div className="milkfed-text-secondary flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 px-1 text-[13px] leading-tight font-bold">
                    <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
                    <span>Acentos são revelados automaticamente</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={state.hintsLeft <= 0 || state.roundStatus !== 'playing'}
                    className="milkfed-elevated milkfed-text-primary flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-b-2 px-3.5 text-sm font-black shadow-xs transition-transform active:scale-95 disabled:opacity-45"
                  >
                    <Lightbulb className="h-4.5 w-4.5 text-amber-500" />
                    <span>Dica ({state.hintsLeft})</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Teclado QWERTY tátil PT-BR (sem overflow em 390px) */}
          <div className="pb-safe flex w-full flex-col gap-1.5 pt-1" aria-label="Teclado de letras">
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div
                key={rIdx}
                className={`flex w-full justify-center gap-1 ${rIdx === 1 ? 'px-3' : rIdx === 2 ? 'px-7' : ''}`}
              >
                {row.map((letter) => {
                  const used = guessedSet.has(letter);
                  const isHit = used && wordLettersSet.has(letter);
                  const isMiss = used && !wordLettersSet.has(letter);

                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => handleGuess(letter)}
                      disabled={used || state.roundStatus !== 'playing' || pauseOverlay !== 'none'}
                      aria-label={`Letra ${letter}`}
                      className={`flex min-h-[46px] min-w-0 flex-1 items-center justify-center rounded-xl border-b-2 font-mono text-[15px] font-black shadow-xs transition-transform active:scale-95 disabled:cursor-default sm:text-base ${
                        isHit
                          ? 'border-emerald-700 bg-emerald-500 text-white'
                          : isMiss
                            ? 'border-slate-500 bg-slate-400/65 text-white opacity-55 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400'
                            : 'milkfed-elevated milkfed-text-primary border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </main>
      </div>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Forca PT-BR"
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
            subtitle: `A palavra era "${currentWord.display}".`,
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
          { label: 'Descobertas', value: `${state.wordsSolved}/${state.words.length}` },
          { label: 'Pontuação', value: state.score },
        ]}
        onNextLevel={result?.won ? () => resetGame(state.level + 1) : undefined}
        onRetry={() => resetGame(state.level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
