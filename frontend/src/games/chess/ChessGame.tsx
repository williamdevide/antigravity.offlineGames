import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, ShieldAlert } from 'lucide-react';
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
  applyChessMove,
  createInitialChessState,
  findKingSquare,
  getChessStatus,
  getLegalMovesForSquare,
  getMaterialScore,
  type ChessMove,
  type ChessPiece,
  type ChessPromotionType,
  type ChessState,
} from './engine';
import { chooseChessAiMove } from './ai';

interface ChessGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface ChessSavedSession {
  state: ChessState;
  history: ChessState[];
}

function ChessPieceSvg({ piece }: { piece: ChessPiece }) {
  const isWhite = piece.color === 'w';
  const fill = isWhite ? '#FFFFFF' : '#1E293B';
  const stroke = isWhite ? '#1E293B' : '#F8FAFC';
  const accent = isWhite ? '#E2E8F0' : '#475569';

  return (
    <svg viewBox="0 0 44 44" className="h-[82%] w-[82%] drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]">
      {piece.type === 'p' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <circle cx="22" cy="14" r="6" />
          <path d="M 16 21 Q 22 19 28 21 L 26 30 L 18 30 Z" fill={accent} />
          <rect x="12" y="31" width="20" height="5" rx="2.5" />
        </g>
      )}
      {piece.type === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <path d="M 13 10 H 17 V 13 H 20 V 10 H 24 V 13 H 27 V 10 H 31 V 17 L 28 20 V 31 H 16 V 20 L 13 17 Z" />
          <rect x="11" y="31" width="22" height="5" rx="2" fill={accent} />
        </g>
      )}
      {piece.type === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <path d="M 14 31 L 16 20 L 12 18 L 16 11 L 23 9 L 27 12 L 32 16 L 28 21 L 24 20 L 28 31 Z" />
          <circle cx="19" cy="14" r="1.4" fill={stroke} stroke="none" />
          <rect x="11" y="31" width="22" height="5" rx="2" fill={accent} />
        </g>
      )}
      {piece.type === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <circle cx="22" cy="8.5" r="2.5" />
          <path d="M 22 11 C 28 15 29 24 26 31 H 18 C 15 24 16 15 22 11 Z" />
          <line x1="19" y1="18" x2="25" y2="24" stroke={stroke} strokeWidth="2" />
          <rect x="11" y="31" width="22" height="5" rx="2" fill={accent} />
        </g>
      )}
      {piece.type === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
          <circle cx="10" cy="13" r="2.2" />
          <circle cx="16" cy="10" r="2.2" />
          <circle cx="22" cy="8.5" r="2.4" />
          <circle cx="28" cy="10" r="2.2" />
          <circle cx="34" cy="13" r="2.2" />
          <path d="M 11 15 L 15 31 H 29 L 33 15 L 27 22 L 22 12 L 17 22 Z" />
          <rect x="11" y="31" width="22" height="5" rx="2" fill={accent} />
        </g>
      )}
      {piece.type === 'k' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <line x1="22" y1="6" x2="22" y2="14" strokeWidth="2.6" />
          <line x1="18" y1="9.5" x2="26" y2="9.5" strokeWidth="2.6" />
          <path d="M 13 17 Q 22 13 31 17 L 28 31 H 16 Z" />
          <rect x="11" y="31" width="22" height="5" rx="2" fill={accent} />
        </g>
      )}
    </svg>
  );
}

export function ChessGame({ difficulty, mode, onBack }: ChessGameProps) {
  const { progress, completeLevel, recordDefeat } = useGameStore();
  const initialLevel = progress.chess[difficulty].level;
  const sessionKey = buildSessionKey('chess', mode === '2p' ? '2p' : difficulty);

  const [initialBoot] = useState<ChessSavedSession>(() => {
    const saved = loadGameSession<ChessSavedSession>(sessionKey);
    if (saved && saved.state && Array.isArray(saved.state.board) && saved.state.board.length === 64) {
      const status = getChessStatus(saved.state);
      if (status.state === 'playing') return saved;
    }
    return { state: createInitialChessState(), history: [] };
  });

  const [gameState, setGameState] = useState<ChessState>(initialBoot.state);
  const [history, setHistory] = useState<ChessState[]>(initialBoot.history);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null);
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const status = useMemo(() => getChessStatus(gameState), [gameState]);
  const selectedLegalMoves = useMemo(
    () => (selectedSq !== null ? getLegalMovesForSquare(gameState, selectedSq) : []),
    [gameState, selectedSq],
  );
  const checkKingSq = useMemo(
    () => (status.state === 'playing' && status.inCheck ? findKingSquare(gameState.board, gameState.turn) : -1),
    [gameState.board, gameState.turn, status],
  );

  // Salva sessão em andamento
  useEffect(() => {
    if (result || status.state !== 'playing') {
      clearGameSession(sessionKey);
    } else {
      saveGameSession<ChessSavedSession>(sessionKey, {
        state: gameState,
        history: history.slice(-30),
      });
    }
  }, [gameState, history, result, sessionKey, status.state]);

  // Verifica término de partida
  useEffect(() => {
    if (result || status.state === 'playing') return;
    if (status.state === 'checkmate') {
      const winner = status.winner;
      if (mode === '1p') {
        if (winner === 'w') {
          const stars = difficulty === 'extraHard' || difficulty === 'hard' ? 3 : 2;
          completeLevel('chess', difficulty, stars, Math.max(100, 1200 - gameState.fullMoveNumber * 12));
          audioEngine.playVictory();
          triggerHaptic([20, 40, 25]);
          setResult({
            won: true,
            stars,
            title: 'Xeque-Mate!',
            subtitle: `Você venceu a IA em ${gameState.fullMoveNumber} lances!`,
          });
        } else {
          const lost = recordDefeat(1);
          audioEngine.playDefeat();
          triggerHaptic([45, 30, 60]);
          setResult({
            won: false,
            stars: 0,
            lostStars: lost,
            title: 'Xeque-Mate!',
            subtitle: 'O Rei branco foi cercado pela IA.',
          });
        }
      } else {
        audioEngine.playVictory();
        setResult({
          won: true,
          stars: 3,
          title: 'Xeque-Mate!',
          subtitle: winner === 'w' ? 'Brancas (J1) venceram!' : 'Pretas (J2) venceram!',
        });
      }
    } else {
      audioEngine.playHint();
      setResult({
        won: true,
        stars: 1,
        title: 'Empate!',
        subtitle:
          status.state === 'stalemate'
            ? 'Rei afogado sem lances legais.'
            : 'Empate técnico pelas regras FIDE.',
      });
    }
  }, [completeLevel, difficulty, gameState.fullMoveNumber, mode, recordDefeat, result, status]);

  // Jogada automática da IA (Pretas no 1P)
  useEffect(() => {
    if (mode !== '1p' || gameState.turn !== 'b' || status.state !== 'playing' || pauseOverlay !== 'none' || result) {
      return;
    }
    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const move = chooseChessAiMove(gameState, difficulty);
      setAiThinking(false);
      if (!move) return;
      if (move.captured) audioEngine.playCapture();
      else audioEngine.playCardPlace();
      triggerHaptic(12);
      setHistory((prev) => [...prev, gameState]);
      setGameState((prev) => applyChessMove(prev, move));
      setSelectedSq(null);
      setHintMove(null);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [difficulty, gameState, mode, pauseOverlay, result, status.state]);

  const executePlayerMove = useCallback(
    (move: ChessMove) => {
      if (move.captured) audioEngine.playCapture();
      else audioEngine.playCardPlace();
      triggerHaptic(14);
      setHistory((prev) => [...prev, gameState]);
      setGameState((prev) => applyChessMove(prev, move));
      setSelectedSq(null);
      setHintMove(null);
      setPendingPromo(null);
    },
    [gameState],
  );

  const handleSquareClick = (sq: number) => {
    if (result || pauseOverlay !== 'none' || aiThinking) return;
    if (mode === '1p' && gameState.turn === 'b') return;

    const matchingMoves = selectedLegalMoves.filter((m) => m.to === sq);
    if (matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.promotion)) {
        setPendingPromo({ from: matchingMoves[0].from, to: sq });
        return;
      }
      executePlayerMove(matchingMoves[0]);
      return;
    }

    const clickedPiece = gameState.board[sq];
    if (clickedPiece && clickedPiece.color === gameState.turn) {
      audioEngine.playTap();
      setSelectedSq(sq === selectedSq ? null : sq);
      return;
    }
    setSelectedSq(null);
  };

  const handleUndo = () => {
    if (history.length === 0 || aiThinking || result) return;
    audioEngine.playTap();
    const stepsBack = mode === '1p' && gameState.turn === 'w' && history.length >= 2 ? 2 : 1;
    const idx = Math.max(0, history.length - stepsBack);
    setGameState(history[idx]);
    setHistory(history.slice(0, idx));
    setSelectedSq(null);
    setHintMove(null);
  };

  const handleHint = () => {
    if (aiThinking || result || status.state !== 'playing') return;
    const suggested = chooseChessAiMove(gameState, 'hard');
    if (!suggested) return;
    audioEngine.playHint();
    setSelectedSq(suggested.from);
    setHintMove({ from: suggested.from, to: suggested.to });
  };

  const restartMatch = useCallback(() => {
    clearGameSession(sessionKey);
    setGameState(createInitialChessState());
    setHistory([]);
    setSelectedSq(null);
    setHintMove(null);
    setPendingPromo(null);
    setPauseOverlay('none');
    setResult(null);
  }, [sessionKey]);

  const handleConfirmSurrender = () => {
    setPauseOverlay('none');
    clearGameSession(sessionKey);
    const lost = mode === '1p' ? recordDefeat(1) : 0;
    audioEngine.playDefeat();
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      title: 'Partida Encerrada',
      subtitle: 'Você abandonou o tabuleiro.',
    });
  };

  const whiteScore = getMaterialScore(gameState.capturedByWhite);
  const blackScore = getMaterialScore(gameState.capturedByBlack);
  const advantage = whiteScore - blackScore;

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/chess-bg.webp"
      overlayClassName="bg-[#F5EFEB]/45 dark:bg-slate-950/65"
    >
      <GameHud
        title="Xadrez"
        levelLabel={
          mode === '2p'
            ? `2P Local • Lance ${gameState.fullMoveNumber}`
            : `Nível ${initialLevel} • Lance ${gameState.fullMoveNumber}`
        }
        difficulty={mode === '2p' ? undefined : difficulty}
        difficultyLabelOverride={mode === '2p' ? undefined : getDifficultyLabelForGame('chess', difficulty)}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={!result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={!result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={restartMatch}
      />

      {/* Placar / Turno */}
      <div className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between gap-2 px-3 pt-2">
        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-sm font-black shadow-xs ${
            gameState.turn === 'w'
              ? 'border-[#FF6B00] bg-white text-[#2C2420] dark:bg-slate-900 dark:text-white'
              : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60'
          }`}
        >
          <span className="h-3.5 w-3.5 rounded-full border border-slate-400 bg-white" />
          <span>Brancas</span>
          {advantage > 0 && <span className="font-mono text-[13px] font-black text-emerald-600 tabular-nums dark:text-emerald-400">+{advantage}</span>}
        </div>

        {status.state === 'playing' && status.inCheck && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[13px] font-black text-white shadow-sm">
            <ShieldAlert className="h-3.5 w-3.5" />
            XEQUE!
          </span>
        )}

        <div
          className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-sm font-black shadow-xs ${
            gameState.turn === 'b'
              ? 'border-[#FF6B00] bg-slate-900 text-white'
              : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60'
          }`}
        >
          <span className="h-3.5 w-3.5 rounded-full border border-slate-500 bg-slate-900" />
          <span>{mode === '1p' ? (aiThinking ? 'IA pensando…' : 'IA Pretas') : 'Pretas'}</span>
          {advantage < 0 && <span className="font-mono text-[13px] font-black text-amber-400 tabular-nums">+{Math.abs(advantage)}</span>}
        </div>
      </div>

      {/* Tabuleiro 8×8 */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 py-2">
        <div
          data-chess-board="true"
          className="arcade-card-shadow grid aspect-square w-full max-w-[390px] grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl border-4 border-[#5C3A21] bg-[#5C3A21]"
        >
          {gameState.board.map((piece, sq) => {
            const row = Math.floor(sq / 8);
            const col = sq % 8;
            const isLight = (row + col) % 2 === 0;
            const isSelected = selectedSq === sq;
            const isLegalTarget = selectedLegalMoves.some((m) => m.to === sq);
            const isLastMove =
              gameState.lastMove?.from === sq || gameState.lastMove?.to === sq;
            const isHint = hintMove?.from === sq || hintMove?.to === sq;
            const isCheckSq = checkKingSq === sq;

            let bg = isLight ? 'bg-[#F3E6D3]' : 'bg-[#9C6B43]';
            if (isLastMove) bg = isLight ? 'bg-[#FDE68A]' : 'bg-[#CA8A04]';
            if (isSelected) bg = 'bg-sky-400';
            if (isHint) bg = 'bg-emerald-400';
            if (isCheckSq) bg = 'bg-rose-500';

            return (
              <button
                key={sq}
                type="button"
                data-chess-sq={sq}
                onClick={() => handleSquareClick(sq)}
                className={`relative flex items-center justify-center ${bg} transition-colors`}
              >
                {piece && <ChessPieceSvg piece={piece} />}
                {isLegalTarget && !piece && (
                  <span className="h-3.5 w-3.5 rounded-full bg-slate-900/35" />
                )}
                {isLegalTarget && piece && (
                  <span className="pointer-events-none absolute inset-1 rounded-full border-4 border-emerald-500/80" />
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* Rodapé ações */}
      <footer className="pb-safe mx-auto flex w-full max-w-md shrink-0 gap-2.5 px-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || aiThinking}
          className="milkfed-elevated flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold shadow-xs active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          <span>Desfazer</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={aiThinking || Boolean(result)}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-3 py-2 text-sm font-extrabold text-white shadow-md active:scale-95 disabled:opacity-40"
        >
          <Lightbulb className="h-4.5 w-4.5" />
          <span>Dica</span>
        </button>
      </footer>

      {/* Modal de Promoção de Peão */}
      {pendingPromo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="milkfed-card w-full max-w-xs rounded-3xl border p-5 text-center shadow-2xl">
            <h3 className="text-lg font-black uppercase">Promover Peão</h3>
            <p className="mt-1 text-sm font-semibold text-[#5F524C] dark:text-slate-300">
              Escolha a nova peça:
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as ChessPromotionType[]).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    const move = selectedLegalMoves.find(
                      (m) => m.to === pendingPromo.to && m.promotion === promo,
                    );
                    if (move) executePlayerMove(move);
                  }}
                  className="milkfed-elevated flex aspect-square items-center justify-center rounded-2xl border p-1 shadow-sm active:scale-95"
                >
                  <ChessPieceSvg piece={{ color: gameState.turn, type: promo }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Xadrez"
        onResume={() => setPauseOverlay('none')}
        onRestart={restartMatch}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.title ?? ''}
        subtitle={result?.subtitle ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[{ label: 'Lances', value: gameState.fullMoveNumber }]}
        onNextLevel={mode === '1p' && result?.won ? restartMatch : undefined}
        onRetry={restartMatch}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
