import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { getDifficultyLabelForGame, type Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
import { GamePauseModal, type PauseOverlayMode } from '../../components/GamePauseModal';
import { GameResultModal } from '../../components/GameResultModal';
import { audioEngine } from '../../utils/audio';
import { triggerHaptic } from '../../utils/haptics';
import {
  buildSessionKey,
  clearGameSession,
  loadGameSession,
  saveGameSession,
} from '../../utils/sessionStorage';
import {
  applyPourState,
  canPourInState,
  findNextColorSortMoveState,
  generateColorSortLevel,
  getTubeRowsForLayout,
  isColorSortStateSolved,
  isTubeBlocked,
  isTubeComplete,
  type ColorSortState,
} from './engine';
import {
  LiquidTubeView,
  PourAnimationOverlay,
  type PourAnimationInfo,
} from './ColorSortVisuals';

interface ColorSortGameProps {
  difficulty: Difficulty;
  onBack: () => void;
}

interface ColorSortSavedSession {
  level: number;
  state: ColorSortState;
  moves: number;
}

const POUR_DURATION_MS = 660;

export function ColorSortGame({ difficulty, onBack }: ColorSortGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.colorsort[difficulty].level;
  const sessionKey = buildSessionKey('colorsort', difficulty);

  const [initialBoot] = useState<ColorSortSavedSession>(() => {
    const saved = loadGameSession<ColorSortSavedSession>(sessionKey);
    if (
      saved &&
      saved.state &&
      Array.isArray(saved.state.tubes) &&
      Array.isArray(saved.state.specials) &&
      !isColorSortStateSolved(saved.state)
    ) {
      return saved;
    }
    return {
      level: initialLevel,
      state: generateColorSortLevel(difficulty, initialLevel),
      moves: 0,
    };
  });

  const [level, setLevel] = useState(initialBoot.level);
  const [colorState, setColorState] = useState<ColorSortState>(initialBoot.state);
  const [undoStack, setUndoStack] = useState<{ state: ColorSortState; moves: number }[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [moves, setMoves] = useState(initialBoot.moves);
  const [pouringAnim, setPouringAnim] = useState<PourAnimationInfo | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    subtitle: string;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tubeRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const pourTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const animSeqRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (pourTimerRef.current !== null) {
      window.clearTimeout(pourTimerRef.current);
      pourTimerRef.current = null;
    }
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (result || isColorSortStateSolved(colorState)) {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<ColorSortSavedSession>(sessionKey, {
        level,
        state: colorState,
        moves,
      });
    }
  }, [colorState, level, moves, result, sessionKey]);

  const showToast = useCallback((msg: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setUnlockNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setUnlockNotice(null);
    }, 2200);
  }, []);

  const startLevel = useCallback(
    (nextLevel: number) => {
      clearTimers();
      clearGameSession(sessionKey);
      const gen = generateColorSortLevel(difficulty, nextLevel);
      setLevel(nextLevel);
      setColorState(gen);
      setUndoStack([]);
      setSelectedIdx(null);
      setHintMove(null);
      setPouringAnim(null);
      setUnlockNotice(null);
      setMoves(0);
      setPauseOverlay('none');
      setResult(null);
    },
    [clearTimers, difficulty, sessionKey],
  );

  const completedCount = useMemo(
    () =>
      colorState.tubes.reduce(
        (acc, t, idx) => (!isTubeBlocked(colorState, idx) && isTubeComplete(t) ? acc + 1 : acc),
        0,
      ),
    [colorState],
  );

  const tubeLayoutRows = useMemo(
    () => getTubeRowsForLayout(colorState.tubes.length, colorState.layout),
    [colorState.layout, colorState.tubes.length],
  );

  const sizePreset: 'lg' | 'md' | 'sm' =
    colorState.tubes.length >= 11 ? 'sm' : colorState.tubes.length >= 8 ? 'md' : 'lg';

  const commitPourOutcome = useCallback(
    (nextState: ColorSortState, prevSnapshot: ColorSortState, events: {
      unlockedCloth: number[];
      meltedIce: number[];
      unlockedLock: number[];
      revealedMystery: number[];
    }) => {
      const nextMoves = moves + 1;
      setUndoStack((prev) => [...prev.slice(-39), { state: prevSnapshot, moves }]);
      setColorState(nextState);
      setMoves(nextMoves);
      setPouringAnim(null);

      if (events.unlockedCloth.length || events.meltedIce.length || events.unlockedLock.length) {
        audioEngine.playUnlockSpecial();
        if (events.unlockedCloth.length) showToast('Pano removido! Novo tubo liberado!');
        else if (events.meltedIce.length) showToast('Gelo derretido! Tubo descongelado!');
        else showToast('Cadeado aberto! Tubo desbloqueado!');
      } else if (events.revealedMystery.length) {
        showToast('Cor secreta (?) revelada!');
      }

      if (isColorSortStateSolved(nextState)) {
        const stars = nextState.extraTubeUsed ? 2 : 3;
        completeLevel('colorsort', difficulty, stars, Math.max(100, 900 - moves * 10));
        audioEngine.playVictory();
        triggerHaptic([20, 40, 25]);
        setResult({
          won: true,
          stars,
          subtitle: `Todos os tubos foram separados em ${nextMoves} jogadas!`,
        });
      }
    },
    [completeLevel, difficulty, moves, showToast],
  );

  const handleTubeClick = (idx: number) => {
    if (result || pauseOverlay !== 'none' || pouringAnim) return;

    // Tubos cobertos/congelados/trancados não podem ser manipulados ainda
    if (isTubeBlocked(colorState, idx)) {
      audioEngine.playError();
      triggerHaptic(16);
      const sp = colorState.specials[idx];
      if (sp.clothUnlockAt !== undefined) {
        showToast(`Complete ${sp.clothUnlockAt} tubo(s) para remover este pano!`);
      } else if ((sp.frozenMovesLeft ?? 0) > 0) {
        showToast(`Tubo congelado — faltam ${sp.frozenMovesLeft} despejos!`);
      } else if (sp.lockedKeyColor !== undefined) {
        showToast('Complete um tubo da cor da chave para abrir!');
      }
      return;
    }

    if (selectedIdx === null) {
      if (colorState.tubes[idx].length === 0) return;
      audioEngine.playTap();
      setSelectedIdx(idx);
      setHintMove(null);
      return;
    }

    if (selectedIdx === idx) {
      audioEngine.playTap();
      setSelectedIdx(null);
      return;
    }

    const fromIdx = selectedIdx;
    const outcome = applyPourState(colorState, fromIdx, idx);
    if (!outcome) {
      if (colorState.tubes[idx].length > 0) {
        audioEngine.playTap();
        setSelectedIdx(idx);
      } else {
        audioEngine.playError();
        setSelectedIdx(null);
      }
      return;
    }

    const stageEl = stageRef.current;
    const fromEl = tubeRefs.current[fromIdx];
    const toEl = tubeRefs.current[idx];

    audioEngine.playPour(outcome.movedCount);
    triggerHaptic(14);
    setSelectedIdx(null);
    setHintMove(null);

    if (!stageEl || !fromEl || !toEl) {
      commitPourOutcome(outcome.state, colorState, outcome);
      return;
    }

    const sr = stageEl.getBoundingClientRect();
    const fr = fromEl.getBoundingClientRect();
    const tr = toEl.getBoundingClientRect();

    const fromLeft = fr.left - sr.left;
    const fromTop = fr.top - sr.top;
    const fromCenterX = fromLeft + fr.width / 2;
    const targetTopX = tr.left - sr.left + tr.width / 2;
    const targetTopY = tr.top - sr.top + 6;
    const targetBottomY = tr.bottom - sr.top - 12;

    // Posiciona a boca inclinada exatamente acima da entrada do tubo destino
    const pourOnRight = targetTopX > sr.width * 0.55 ? false : fromCenterX >= targetTopX;
    const tiltDeg = pourOnRight ? -54 : 54;
    const pourLeft = targetTopX + (pourOnRight ? 15 : -15) - fr.width / 2;
    const pourTop = Math.max(4, targetTopY - 24);

    animSeqRef.current += 1;
    const animInfo: PourAnimationInfo = {
      key: animSeqRef.current,
      fromIdx,
      toIdx: idx,
      fromLeft,
      fromTop,
      pourLeft,
      pourTop,
      tubeWidth: fr.width,
      tubeHeight: fr.height,
      targetTopX,
      targetTopY,
      targetBottomY,
      tiltDeg,
      colorId: outcome.colorId,
      movedCount: outcome.movedCount,
      afterFromTube: outcome.state.tubes[fromIdx],
      afterFromSpecial: outcome.state.specials[fromIdx],
    };

    const snapshotBefore = colorState;
    setPouringAnim(animInfo);
    if (pourTimerRef.current !== null) window.clearTimeout(pourTimerRef.current);
    pourTimerRef.current = window.setTimeout(() => {
      pourTimerRef.current = null;
      commitPourOutcome(outcome.state, snapshotBefore, outcome);
    }, POUR_DURATION_MS);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || result || pouringAnim) return;
    audioEngine.playTap();
    const last = undoStack[undoStack.length - 1];
    setColorState(last.state);
    setMoves(last.moves);
    setUndoStack((prev) => prev.slice(0, -1));
    setSelectedIdx(null);
    setHintMove(null);
  };

  const handleAddTube = () => {
    if (colorState.extraTubeUsed || result || pouringAnim) return;
    audioEngine.playHint();
    setUndoStack((prev) => [...prev.slice(-39), { state: colorState, moves }]);
    setColorState((prev) => ({
      ...prev,
      tubes: [...prev.tubes, []],
      specials: [...prev.specials, {}],
      extraTubeUsed: true,
    }));
    setSelectedIdx(null);
    showToast('Tubo extra adicionado!');
  };

  const handleHint = () => {
    if (result || pouringAnim) return;
    const suggestion = findNextColorSortMoveState(colorState);
    if (!suggestion) {
      audioEngine.playError();
      return;
    }
    audioEngine.playHint();
    setHintMove(suggestion);
    setSelectedIdx(suggestion.from);
  };

  const handleConfirmSurrender = () => {
    clearTimers();
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      subtitle: 'Você abandonou o laboratório — contou como derrota.',
    });
  };

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/colorsort-bg.webp"
      overlayClassName="bg-[#F5EFEB]/55 dark:bg-slate-950/70"
    >
      <GameHud
        title="Ordene as Cores"
        levelLabel={`Nível ${level} • ${moves} ${moves === 1 ? 'jogada' : 'jogadas'}`}
        difficulty={difficulty}
        difficultyLabelOverride={getDifficultyLabelForGame('colorsort', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => startLevel(level)}
      />

      {/* Selos discretos de mecânicas ativas & aviso de desbloqueio */}
      <div className="mx-auto flex w-full max-w-md shrink-0 flex-wrap items-center justify-center gap-1.5 px-3 pt-1.5">
        {colorState.activeMechanics.map((label) => (
          <span
            key={label}
            data-colorsort-mechanic-chip="true"
            className="rounded-full bg-slate-900/85 px-3 py-1 text-[13px] font-black text-amber-200 shadow-xs backdrop-blur-xs"
          >
            {label}
          </span>
        ))}
        {unlockNotice && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1 text-[13px] font-black text-slate-950 shadow-md">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{unlockNotice}</span>
          </span>
        )}
      </div>

      {/* Área dos vidrinhos com disposições variadas e animação de despejo */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-2.5 py-2">
        <div
          ref={stageRef}
          data-colorsort-tubes="true"
          data-colorsort-layout={colorState.layout}
          className="relative flex w-full flex-col items-center justify-center gap-4 overflow-visible py-4"
        >
          {tubeLayoutRows.rowIndices.map((row, rIdx) => (
            <div
              key={rIdx}
              className="flex items-end justify-center gap-2.5 sm:gap-3.5"
            >
              {row.map((tubeIdx) => (
                <LiquidTubeView
                  key={tubeIdx}
                  tubeIdx={tubeIdx}
                  tube={colorState.tubes[tubeIdx]}
                  special={colorState.specials[tubeIdx] ?? {}}
                  colorState={colorState}
                  completedCount={completedCount}
                  selected={selectedIdx === tubeIdx}
                  isValidDest={
                    selectedIdx !== null &&
                    selectedIdx !== tubeIdx &&
                    canPourInState(colorState, selectedIdx, tubeIdx)
                  }
                  isHintTarget={hintMove?.from === tubeIdx || hintMove?.to === tubeIdx}
                  isPouringSource={pouringAnim?.fromIdx === tubeIdx}
                  isReceiving={pouringAnim?.toIdx === tubeIdx}
                  sizePreset={sizePreset}
                  arcOffsetPx={tubeLayoutRows.arcOffsets[tubeIdx] ?? 0}
                  onClick={() => handleTubeClick(tubeIdx)}
                  buttonRef={(el) => {
                    tubeRefs.current[tubeIdx] = el;
                  }}
                />
              ))}
            </div>
          ))}

          {pouringAnim && (
            <PourAnimationOverlay anim={pouringAnim} colorState={colorState} />
          )}
        </div>
      </main>

      {/* Controles inferiores */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 gap-2 px-3">
        <button
          type="button"
          data-colorsort-undo-btn="true"
          onClick={handleUndo}
          disabled={undoStack.length === 0 || Boolean(pouringAnim)}
          className="milkfed-elevated flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          data-colorsort-add-tube-btn="true"
          onClick={handleAddTube}
          disabled={colorState.extraTubeUsed || Boolean(pouringAnim)}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-2 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-40"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>+1 Tubo</span>
        </button>

        <button
          type="button"
          data-colorsort-hint-btn="true"
          disabled={Boolean(pouringAnim)}
          onClick={handleHint}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-violet-600 px-3 py-2 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-40"
        >
          <Lightbulb className="h-4.5 w-4.5" />
          <span>Dica</span>
        </button>
      </footer>

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Ordene as Cores"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startLevel(level)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Tubo Completo!' : 'Derrota!'}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[{ label: 'Jogadas', value: moves }]}
        onNextLevel={result?.won ? () => startLevel(level + 1) : undefined}
        onRetry={() => startLevel(level)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
