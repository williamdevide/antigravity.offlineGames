import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Compass, Flame, Play, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import type { Difficulty } from '../../types/game';
import {
  getSoccerChampionshipKey,
  SOCCER_CHAMPIONSHIP_BONUS,
  useGameStore,
  type SoccerMatchFormat,
} from '../../store/useGameStore';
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
import { drawTeamFlagOnCanvas, FlagBadge } from './flags';
import {
  applyButtonShot,
  BALL_RADIUS,
  createInitialSoccerWorld,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  FIXED_DT,
  getEffectiveStats,
  getFormationsForPlayerCount,
  getPlayersPerTeam,
  GOAL_DEPTH,
  GOAL_LEFT,
  GOAL_RIGHT,
  GOAL_W,
  isWorldAtRest,
  MAX_SHOT_SPEED,
  POST_RADIUS,
  restoreFullTeamStamina,
  selectRosterForCount,
  simulateAimPreview,
  stepSoccerPhysics,
  WORLD_H,
  WORLD_W,
  type AimPreviewResult,
  type SoccerWorldState,
  type TeamSide,
} from './physics';
import { computeAiShot } from './ai';
import {
  getNextChampionshipOpponent,
  getOpponentTeamForLevel,
  getTeamById,
  NATIONAL_TEAMS,
} from './teams';

interface SoccerGameProps {
  difficulty: Difficulty;
  mode: '1p' | '2p';
  onBack: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface DragAim {
  buttonId: string;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

interface SoccerSavedSession {
  activeLevel: number;
  playerTeamId: string;
  playerFormationId?: string;
  opponentTeamId: string | 'campaign';
  matchFormat: SoccerMatchFormat;
  timeLeftSec: number;
  goldenGoal: boolean;
  scores: { bottom: number; top: number };
  turn: TeamSide;
  world: SoccerWorldState;
}

const MATCH_DURATION_SEC = 180; // 3 minutos

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const min = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(min).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function SoccerGame({ difficulty, mode, onBack }: SoccerGameProps) {
  const {
    progress,
    completeLevel,
    recordDefeat,
    soccerExtraTurnOnHit,
    toggleSoccerExtraTurn,
    soccerMatchFormat,
    setSoccerMatchFormat,
    soccerAssistantMode,
    setSoccerAssistantMode,
    soccerCurveEnabled,
    setSoccerCurveEnabled,
    soccerPlayerTeamId,
    setSoccerPlayerTeamId,
    soccerChampionship,
    recordSoccerChampionshipWin,
  } = useGameStore();

  const initialLevel = progress.soccer[difficulty].level;
  const sessionKey = buildSessionKey('soccer', mode === '2p' ? '2p' : difficulty);
  const playersPerTeam = getPlayersPerTeam(difficulty);
  const formationOptions = useMemo(
    () => getFormationsForPlayerCount(playersPerTeam),
    [playersPerTeam],
  );

  const [initialBoot] = useState<{
    resumed: boolean;
    session: SoccerSavedSession;
  }>(() => {
    const saved = loadGameSession<SoccerSavedSession>(sessionKey);
    const expectedDiscCount = playersPerTeam * 2;
    const validSaved =
      saved &&
      saved.world &&
      saved.world.buttons?.length === expectedDiscCount &&
      (saved.matchFormat === '3goals' ||
        saved.matchFormat === '5goals' ||
        saved.matchFormat === '3min');

    if (validSaved) {
      const targetGoals = saved.matchFormat === '5goals' ? 5 : 3;
      const ongoingByGoals =
        saved.matchFormat !== '3min' &&
        saved.scores.bottom < targetGoals &&
        saved.scores.top < targetGoals;
      const ongoingByTime =
        saved.matchFormat === '3min' && (saved.timeLeftSec > 0 || saved.goldenGoal);

      if (ongoingByGoals || ongoingByTime) {
        return {
          resumed: true,
          session: {
            ...saved,
            world: {
              ...saved.world,
              buttons: saved.world.buttons.map((b) => ({ ...b, vx: 0, vy: 0 })),
              ball: { ...saved.world.ball, vx: 0, vy: 0, spin: 0 },
            },
          },
        };
      }
    }

    const pTeam = getTeamById(soccerPlayerTeamId);
    const oTeam =
      mode === '2p'
        ? getTeamById(pTeam.id === 'arg' ? 'bra' : 'arg')
        : getOpponentTeamForLevel(initialLevel, pTeam.id);

    return {
      resumed: false,
      session: {
        activeLevel: initialLevel,
        playerTeamId: pTeam.id,
        playerFormationId: formationOptions[0]?.id,
        opponentTeamId: mode === '2p' ? oTeam.id : 'campaign',
        matchFormat: soccerMatchFormat,
        timeLeftSec: MATCH_DURATION_SEC,
        goldenGoal: false,
        scores: { bottom: 0, top: 0 },
        turn: 'bottom',
        world: createInitialSoccerWorld(
          pTeam,
          oTeam,
          difficulty,
          'bottom',
          formationOptions[0]?.id,
        ),
      },
    };
  });

  const [screen, setScreen] = useState<'lobby' | 'match'>(
    initialBoot.resumed ? 'match' : 'lobby',
  );
  const [activeLevel, setActiveLevel] = useState(initialBoot.session.activeLevel);
  const [selectedTeamId, setSelectedTeamId] = useState(initialBoot.session.playerTeamId);
  const [selectedFormationId, setSelectedFormationId] = useState<string>(
    initialBoot.session.playerFormationId ?? formationOptions[0]?.id ?? 'classic',
  );
  const [selectedOppChoice, setSelectedOppChoice] = useState<string | 'campaign'>(
    initialBoot.session.opponentTeamId,
  );
  const [matchFormat, setMatchFormat] = useState<SoccerMatchFormat>(
    initialBoot.session.matchFormat,
  );
  const [scores, setScores] = useState<{ bottom: number; top: number }>(
    initialBoot.session.scores,
  );
  const [timeLeftSec, setTimeLeftSec] = useState<number>(initialBoot.session.timeLeftSec);
  const [goldenGoal, setGoldenGoal] = useState<boolean>(initialBoot.session.goldenGoal);
  const [turn, setTurn] = useState<TeamSide>(initialBoot.session.turn);
  const [phase, setPhase] = useState<'aim' | 'moving' | 'goal_pause' | 'finished'>('aim');
  const [bannerText, setBannerText] = useState<string>('Sua vez! Puxe um botão para trás e solte');
  const [pauseOverlay, setPauseOverlay] = useState<PauseOverlayMode>('none');
  const [result, setResult] = useState<{
    won: boolean;
    stars: number;
    lostStars?: number;
    winnerLabel: string;
  } | null>(null);

  const playerTeam = useMemo(() => getTeamById(selectedTeamId), [selectedTeamId]);
  const championshipKey = getSoccerChampionshipKey(playerTeam.id, difficulty);
  const championshipEntry = soccerChampionship[championshipKey] ?? {
    season: 1,
    defeatedTeamIds: [],
    titlesWon: 0,
  };
  const championshipRivals = useMemo(
    () => NATIONAL_TEAMS.filter((t) => t.id !== playerTeam.id),
    [playerTeam.id],
  );
  const nextChampionshipTeam = useMemo(
    () => getNextChampionshipOpponent(playerTeam.id, championshipEntry.defeatedTeamIds),
    [playerTeam.id, championshipEntry.defeatedTeamIds],
  );
  const topTeam = useMemo(() => {
    if (selectedOppChoice !== 'campaign') {
      return getTeamById(selectedOppChoice);
    }
    return mode === '1p'
      ? nextChampionshipTeam
      : getOpponentTeamForLevel(activeLevel, playerTeam.id);
  }, [activeLevel, mode, nextChampionshipTeam, playerTeam.id, selectedOppChoice]);

  const goalsTarget = matchFormat === '5goals' ? 5 : 3;

  const arenaRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasCssSize, setCanvasCssSize] = useState<{ width: number; height: number }>({
    width: 320,
    height: Math.round((320 * WORLD_H) / WORLD_W),
  });

  const worldRef = useRef<SoccerWorldState>(initialBoot.session.world);
  const dragRef = useRef<DragAim | null>(null);
  const aimPreviewRef = useRef<{ key: string; preview: AimPreviewResult } | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ballTrailRef = useRef<{ x: number; y: number }[]>([]);
  const netShakeRef = useRef<{ top: number; bottom: number }>({ top: 0, bottom: 0 });

  const phaseRef = useRef(phase);
  const turnRef = useRef(turn);
  const scoresRef = useRef(scores);
  const activeLevelRef = useRef(activeLevel);
  const extraTurnRef = useRef(soccerExtraTurnOnHit);
  const assistantRef = useRef(soccerAssistantMode);
  const curveEnabledRef = useRef(soccerCurveEnabled);
  const pausedRef = useRef(false);
  const matchFormatRef = useRef(matchFormat);
  const timeLeftFloatRef = useRef(timeLeftSec);
  const goldenGoalRef = useRef(goldenGoal);
  const pendingResetStarterRef = useRef<TeamSide | null>(null);
  const goalTimeoutRef = useRef<number | null>(null);

  phaseRef.current = phase;
  turnRef.current = turn;
  scoresRef.current = scores;
  activeLevelRef.current = activeLevel;
  extraTurnRef.current = soccerExtraTurnOnHit;
  assistantRef.current = soccerAssistantMode;
  curveEnabledRef.current = soccerCurveEnabled;
  pausedRef.current = pauseOverlay !== 'none';
  matchFormatRef.current = matchFormat;
  goldenGoalRef.current = goldenGoal;

  useEffect(() => {
    audioEngine.setPaused(pauseOverlay !== 'none');
    return () => audioEngine.setPaused(false);
  }, [pauseOverlay]);

  // Mede o espaço disponível da arena para manter proporção exata 1:1 (círculos perfeitos)
  useEffect(() => {
    if (screen !== 'match') return;
    const el = arenaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateDims = () => {
      const w = Math.max(200, el.clientWidth - 8);
      const h = Math.max(280, el.clientHeight - 8);
      const scale = Math.min(w / WORLD_W, h / WORLD_H);
      setCanvasCssSize({
        width: Math.floor(WORLD_W * scale),
        height: Math.floor(WORLD_H * scale),
      });
    };
    updateDims();
    const ro = new ResizeObserver(updateDims);
    ro.observe(el);
    return () => ro.disconnect();
  }, [screen]);

  const persistCurrentSoccer = useCallback(
    (overrideTurn?: TeamSide) => {
      if (screen !== 'match' || phaseRef.current === 'finished') {
        if (phaseRef.current === 'finished') clearGameSession(sessionKey);
        return;
      }
      const nextTurn = pendingResetStarterRef.current ?? overrideTurn ?? turnRef.current;
      const worldToSave = pendingResetStarterRef.current
        ? createInitialSoccerWorld(
            playerTeam,
            topTeam,
            difficulty,
            pendingResetStarterRef.current,
            selectedFormationId,
          )
        : {
            ...worldRef.current,
            buttons: worldRef.current.buttons.map((b) => ({ ...b, vx: 0, vy: 0 })),
            ball: { ...worldRef.current.ball, vx: 0, vy: 0, spin: 0 },
          };

      saveGameSession<SoccerSavedSession>(sessionKey, {
        activeLevel: activeLevelRef.current,
        playerTeamId: playerTeam.id,
        playerFormationId: selectedFormationId,
        opponentTeamId: selectedOppChoice,
        matchFormat: matchFormatRef.current,
        timeLeftSec: Math.ceil(timeLeftFloatRef.current),
        goldenGoal: goldenGoalRef.current,
        scores: scoresRef.current,
        turn: nextTurn,
        world: worldToSave,
      });
    },
    [difficulty, playerTeam, screen, selectedFormationId, selectedOppChoice, sessionKey, topTeam],
  );

  useEffect(() => {
    if (screen !== 'match') return;
    if (phase === 'finished' || result) {
      clearGameSession(sessionKey);
    } else if (phase === 'aim') {
      persistCurrentSoccer();
    }
  }, [phase, result, scores, turn, screen, persistCurrentSoccer, sessionKey]);

  useEffect(() => {
    return () => {
      if (goalTimeoutRef.current !== null) {
        window.clearTimeout(goalTimeoutRef.current);
      }
      persistCurrentSoccer();
    };
  }, [persistCurrentSoccer]);

  const spawnParticles = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 60 + Math.random() * 190;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        color,
        size: 2.5 + Math.random() * 3,
      });
    }
  }, []);

  const finishMatch = useCallback(
    (finalScores: { bottom: number; top: number }) => {
      setPhase('finished');
      phaseRef.current = 'finished';
      clearGameSession(sessionKey);
      const bottomWon = finalScores.bottom > finalScores.top;

      if (mode === '1p') {
        if (bottomWon) {
          const diff = finalScores.bottom - finalScores.top;
          const baseStars = diff >= 2 ? 3 : 2;
          completeLevel('soccer', difficulty, baseStars, finalScores.bottom * 300);
          const champRes = recordSoccerChampionshipWin(playerTeam.id, difficulty, topTeam.id);
          audioEngine.playVictory();
          setResult({
            won: true,
            stars: baseStars + champRes.bonusStars,
            winnerLabel: champRes.completedSeason
              ? `Campeão com ${playerTeam.name}! Temporada #${champRes.newSeason - 1} concluída (+${champRes.bonusStars} ⭐ bônus) — nova temporada iniciada!`
              : `${playerTeam.name} venceu! (${champRes.defeatedCount}/9 rivais do campeonato)`,
          });
        } else {
          const lost = recordDefeat(1);
          audioEngine.playDefeat();
          setResult({
            won: false,
            stars: 0,
            lostStars: lost,
            winnerLabel: `${topTeam.name} venceu a partida`,
          });
        }
      } else {
        audioEngine.playVictory();
        setResult({
          won: true,
          stars: 3,
          winnerLabel: bottomWon
            ? `${playerTeam.name} (J1) Venceu!`
            : `${topTeam.name} (J2) Venceu!`,
        });
      }
    },
    [
      completeLevel,
      difficulty,
      mode,
      playerTeam.id,
      playerTeam.name,
      recordDefeat,
      recordSoccerChampionshipWin,
      sessionKey,
      topTeam.id,
      topTeam.name,
    ],
  );

  const handleConfirmSurrender = useCallback(() => {
    setPauseOverlay('none');
    if (goalTimeoutRef.current !== null) {
      window.clearTimeout(goalTimeoutRef.current);
      goalTimeoutRef.current = null;
    }
    setPhase('finished');
    phaseRef.current = 'finished';
    clearGameSession(sessionKey);
    const lost = recordDefeat(1);
    audioEngine.playDefeat();
    triggerHaptic([45, 30, 60]);
    setResult({
      won: false,
      stars: 0,
      lostStars: lost,
      winnerLabel: 'Partida encerrada por desistência.',
    });
  }, [recordDefeat, sessionKey]);

  const startFreshMatch = useCallback(
    (targetLevel: number) => {
      if (goalTimeoutRef.current !== null) {
        window.clearTimeout(goalTimeoutRef.current);
        goalTimeoutRef.current = null;
      }
      clearGameSession(sessionKey);
      const nextOpp =
        selectedOppChoice === 'campaign'
          ? getOpponentTeamForLevel(targetLevel, playerTeam.id)
          : getTeamById(selectedOppChoice);

      setActiveLevel(targetLevel);
      scoresRef.current = { bottom: 0, top: 0 };
      setScores({ bottom: 0, top: 0 });
      timeLeftFloatRef.current = MATCH_DURATION_SEC;
      setTimeLeftSec(MATCH_DURATION_SEC);
      goldenGoalRef.current = false;
      setGoldenGoal(false);
      worldRef.current = createInitialSoccerWorld(
        playerTeam,
        nextOpp,
        difficulty,
        'bottom',
        selectedFormationId,
      );
      dragRef.current = null;
      aimPreviewRef.current = null;
      ballTrailRef.current = [];
      particlesRef.current = [];
      netShakeRef.current = { top: 0, bottom: 0 };
      pendingResetStarterRef.current = null;
      setPauseOverlay('none');
      setTurn('bottom');
      setPhase('aim');
      setBannerText('Sua vez! Puxe um craque para trás e solte');
      setResult(null);
      setScreen('match');
    },
    [difficulty, playerTeam, selectedFormationId, selectedOppChoice, sessionKey],
  );

  // Disparo automático da IA no modo 1P
  useEffect(() => {
    if (
      screen !== 'match' ||
      mode !== '1p' ||
      turn !== 'top' ||
      phase !== 'aim' ||
      result ||
      pauseOverlay !== 'none'
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      const shot = computeAiShot(worldRef.current, difficulty, activeLevel);
      applyButtonShot(worldRef.current, shot.buttonId, shot.vx, shot.vy);
      audioEngine.playKick(0.85);
      triggerHaptic(14);
      setPhase('moving');
      setBannerText(`${topTeam.name} chutou!`);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [activeLevel, difficulty, mode, pauseOverlay, phase, result, screen, topTeam.name, turn]);

  // Loop principal a 60fps
  useEffect(() => {
    if (screen !== 'match') return;
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let cleanBallTouchThisShot = false;
    let fouledThisShot = false;

    const handleGoalScored = (scorer: TeamSide) => {
      audioEngine.playGoal();
      triggerHaptic([40, 40, 80]);
      netShakeRef.current = {
        top: scorer === 'bottom' ? 1 : 0,
        bottom: scorer === 'top' ? 1 : 0,
      };
      spawnParticles(
        worldRef.current.ball.x,
        worldRef.current.ball.y,
        scorer === 'bottom' ? '#FACC15' : '#FB7185',
        26,
      );

      const nextScores = {
        bottom: scoresRef.current.bottom + (scorer === 'bottom' ? 1 : 0),
        top: scoresRef.current.top + (scorer === 'top' ? 1 : 0),
      };
      scoresRef.current = nextScores;
      setScores(nextScores);

      const matchEnded =
        matchFormatRef.current === '3min'
          ? goldenGoalRef.current
          : nextScores.bottom >= goalsTarget || nextScores.top >= goalsTarget;

      if (matchEnded) {
        finishMatch(nextScores);
        return;
      }

      setPhase('goal_pause');
      const nextStarter: TeamSide = scorer === 'bottom' ? 'top' : 'bottom';
      pendingResetStarterRef.current = nextStarter;
      setBannerText(
        scorer === 'bottom' ? `GOOOL do ${playerTeam.code}!` : `GOOOL de ${topTeam.code}!`,
      );
      goalTimeoutRef.current = window.setTimeout(() => {
        pendingResetStarterRef.current = null;
        worldRef.current = createInitialSoccerWorld(
          playerTeam,
          topTeam,
          difficulty,
          nextStarter,
          selectedFormationId,
        );
        restoreFullTeamStamina(worldRef.current);
        ballTrailRef.current = [];
        cleanBallTouchThisShot = false;
        fouledThisShot = false;
        setTurn(nextStarter);
        setPhase('aim');
        setBannerText(
          nextStarter === 'bottom'
            ? 'Saída de bola: Sua vez!'
            : mode === '2p'
              ? `Saída de bola: Vez de ${topTeam.code}!`
              : `${topTeam.name} sai jogando...`,
        );
      }, 1150);
    };

    const drawRealisticBall = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rollAngle: number) => {
      // Sombra
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.arc(x + 1.5, y + 3.2, r, 0, Math.PI * 2);
      ctx.fill();

      // Esfera com gradiente radial 3D
      const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.35, r * 0.15, x, y, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.68, '#F1F5F9');
      grad.addColorStop(1, '#94A3B8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Gomos clássicos rotacionando com rollAngle
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const ang = rollAngle + (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
        ctx.stroke();

        // Gomos externos nas bordas
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * r * 0.88, y + Math.sin(ang) * r * 0.88, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pentágono central
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const ang = rollAngle + (i * Math.PI * 2) / 5;
        const px = x + Math.cos(ang) * r * 0.37;
        const py = y + Math.sin(ang) * r * 0.37;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Borda externa e brilho especular
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawFrame = (dtSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const expectedW = Math.round(WORLD_W * dpr);
      const expectedH = Math.round(WORLD_H * dpr);
      if (canvas.width !== expectedW || canvas.height !== expectedH) {
        canvas.width = expectedW;
        canvas.height = expectedH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Gramado listrado vibrante
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      const stripeCount = 10;
      const stripeH = (FIELD_BOTTOM - FIELD_TOP) / stripeCount;
      for (let i = 0; i < stripeCount; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#16A34A' : '#15803D';
        ctx.fillRect(FIELD_LEFT, FIELD_TOP + i * stripeH, FIELD_RIGHT - FIELD_LEFT, stripeH);
      }

      // Linhas do campo
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(FIELD_LEFT, FIELD_TOP, FIELD_RIGHT - FIELD_LEFT, FIELD_BOTTOM - FIELD_TOP);

      ctx.beginPath();
      ctx.moveTo(FIELD_LEFT, WORLD_H / 2);
      ctx.lineTo(FIELD_RIGHT, WORLD_H / 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(WORLD_W / 2, WORLD_H / 2, 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, WORLD_H / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Áreas dos goleiros
      const areaW = 166;
      const areaH = 64;
      ctx.strokeRect((WORLD_W - areaW) / 2, FIELD_TOP, areaW, areaH);
      ctx.strokeRect((WORLD_W - areaW) / 2, FIELD_BOTTOM - areaH, areaW, areaH);

      // Redes profundas para comportar a bola inteira dentro do gol
      netShakeRef.current.top = Math.max(0, netShakeRef.current.top - dtSec * 1.4);
      netShakeRef.current.bottom = Math.max(0, netShakeRef.current.bottom - dtSec * 1.4);

      const drawGoalNet = (isTop: boolean, shake: number) => {
        const y0 = isTop ? FIELD_TOP - GOAL_DEPTH : FIELD_BOTTOM;
        const wobble = shake > 0 ? Math.sin(performance.now() * 0.04) * shake * 4 : 0;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(GOAL_LEFT, y0 + (isTop ? wobble : 0), GOAL_W, GOAL_DEPTH);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1;
        for (let x = GOAL_LEFT + 12; x < GOAL_RIGHT; x += 14) {
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.lineTo(x + wobble, y0 + GOAL_DEPTH);
          ctx.stroke();
        }
        for (let y = y0 + 12; y < y0 + GOAL_DEPTH; y += 12) {
          ctx.beginPath();
          ctx.moveTo(GOAL_LEFT, y);
          ctx.lineTo(GOAL_RIGHT, y);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(GOAL_LEFT, y0, GOAL_W, GOAL_DEPTH);
        ctx.restore();
      };

      drawGoalNet(true, netShakeRef.current.top);
      drawGoalNet(false, netShakeRef.current.bottom);

      // Postes
      const posts = [
        [GOAL_LEFT, FIELD_TOP],
        [GOAL_RIGHT, FIELD_TOP],
        [GOAL_LEFT, FIELD_BOTTOM],
        [GOAL_RIGHT, FIELD_BOTTOM],
      ];
      for (const [px, py] of posts) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(px, py, POST_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Rastro da bola
      const trail = ballTrailRef.current;
      for (let i = 0; i < trail.length; i += 1) {
        const pt = trail[i];
        const alpha = ((i + 1) / trail.length) * 0.25;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_RADIUS * ((i + 1) / trail.length) * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mira Slingshot + Modo Assistente (ricochete na parede e rumo da bola)
      if (dragRef.current && phaseRef.current === 'aim') {
        const drag = dragRef.current;
        const btn = worldRef.current.buttons.find((b) => b.id === drag.buttonId);
        if (btn) {
          const pullX = btn.x - drag.currX;
          const pullY = btn.y - drag.currY;
          const pullDist = Math.hypot(pullX, pullY);
          const maxPull = 110;
          const clamped = Math.min(maxPull, pullDist);
          if (clamped > 10) {
            const ratio = clamped / maxPull;
            const nx = pullX / pullDist;
            const ny = pullY / pullDist;
            const aimColor = ratio > 0.78 ? '#EF4444' : ratio > 0.45 ? '#FACC15' : '#4ADE80';

            if (assistantRef.current) {
              const speed = ratio * MAX_SHOT_SPEED;
              const simKey = `${btn.id}:${Math.round(drag.currX)}:${Math.round(drag.currY)}:${curveEnabledRef.current ? 1 : 0}`;
              if (!aimPreviewRef.current || aimPreviewRef.current.key !== simKey) {
                aimPreviewRef.current = {
                  key: simKey,
                  preview: simulateAimPreview(
                    worldRef.current,
                    btn.id,
                    nx * speed,
                    ny * speed,
                    curveEnabledRef.current,
                  ),
                };
              }
              const preview = aimPreviewRef.current.preview;

              // Trajetória prevista do botão (incluindo ricochetes)
              if (preview.buttonPath.length > 1) {
                ctx.save();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
                ctx.lineWidth = 2.6;
                ctx.setLineDash([6, 5]);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(preview.buttonPath[0].x, preview.buttonPath[0].y);
                for (let i = 1; i < preview.buttonPath.length; i += 1) {
                  ctx.lineTo(preview.buttonPath[i].x, preview.buttonPath[i].y);
                }
                ctx.stroke();

                const bLast = preview.buttonPath[preview.buttonPath.length - 1];
                const bPrev = preview.buttonPath[preview.buttonPath.length - 2];
                const bAng = Math.atan2(bLast.y - bPrev.y, bLast.x - bPrev.x);
                ctx.setLineDash([]);
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.moveTo(bLast.x + Math.cos(bAng) * 7, bLast.y + Math.sin(bAng) * 7);
                ctx.lineTo(bLast.x + Math.cos(bAng + 2.4) * 8, bLast.y + Math.sin(bAng + 2.4) * 8);
                ctx.lineTo(bLast.x + Math.cos(bAng - 2.4) * 8, bLast.y + Math.sin(bAng - 2.4) * 8);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }

              // Trajetória prevista da bola após colisão
              if (preview.ballPath.length > 1) {
                ctx.save();
                ctx.strokeStyle = '#FDE047';
                ctx.lineWidth = 3.2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(preview.ballPath[0].x, preview.ballPath[0].y);
                for (let i = 1; i < preview.ballPath.length; i += 1) {
                  ctx.lineTo(preview.ballPath[i].x, preview.ballPath[i].y);
                }
                ctx.stroke();

                const ballLast = preview.ballPath[preview.ballPath.length - 1];
                const ballPrev = preview.ballPath[preview.ballPath.length - 2];
                const ballAng = Math.atan2(ballLast.y - ballPrev.y, ballLast.x - ballPrev.x);
                ctx.fillStyle = '#FDE047';
                ctx.beginPath();
                ctx.moveTo(ballLast.x + Math.cos(ballAng) * 8, ballLast.y + Math.sin(ballAng) * 8);
                ctx.lineTo(ballLast.x + Math.cos(ballAng + 2.4) * 9, ballLast.y + Math.sin(ballAng + 2.4) * 9);
                ctx.lineTo(ballLast.x + Math.cos(ballAng - 2.4) * 9, ballLast.y + Math.sin(ballAng - 2.4) * 9);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
            }

            // Seta principal curta de potência no estilingue
            const arrowLen = 24 + ratio * 58;
            const endX = btn.x + nx * arrowLen;
            const endY = btn.y + ny * arrowLen;
            ctx.save();
            ctx.strokeStyle = aimColor;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(btn.x, btn.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(btn.x, btn.y, btn.radius + 5 + ratio * 5, 0, Math.PI * 2);
            ctx.stroke();

            const ang = Math.atan2(ny, nx);
            ctx.fillStyle = aimColor;
            ctx.beginPath();
            ctx.moveTo(endX + Math.cos(ang) * 7, endY + Math.sin(ang) * 7);
            ctx.lineTo(endX + Math.cos(ang + 2.4) * 9, endY + Math.sin(ang + 2.4) * 9);
            ctx.lineTo(endX + Math.cos(ang - 2.4) * 9, endY + Math.sin(ang - 2.4) * 9);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Desenho dos botões 100% redondos com bandeira do país, barra de energia e nome da lenda
      for (const btn of worldRef.current.buttons) {
        const team = btn.side === 'bottom' ? playerTeam : topTeam;
        const r = btn.radius;
        const isTurnOwner = btn.side === turnRef.current && phaseRef.current === 'aim';
        const isTired = typeof btn.stamina === 'number' && btn.stamina <= 0;

        // Sombra circular projetada
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.beginPath();
        ctx.arc(btn.x + 1.8, btn.y + 3.5, r, 0, Math.PI * 2);
        ctx.fill();

        if (isTurnOwner) {
          ctx.strokeStyle = isTired ? 'rgba(251, 113, 133, 0.88)' : 'rgba(255, 255, 255, 0.82)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(btn.x, btn.y, r + 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Anel externo colorido da seleção
        ctx.fillStyle = team.primary;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = team.secondary;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, r - 1.2, 0, Math.PI * 2);
        ctx.stroke();

        // Bandeira do país no centro do botão
        const flagTeamId = btn.teamId ?? team.id;
        drawTeamFlagOnCanvas(ctx, flagTeamId, btn.x, btn.y, Math.max(8, r - 3.6));

        // Brilho acrílico circular sutil (preservando aparência 100% redonda)
        const gloss = ctx.createRadialGradient(
          btn.x - r * 0.3,
          btn.y - r * 0.35,
          1,
          btn.x,
          btn.y,
          r - 3,
        );
        gloss.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
        gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0.05)');
        gloss.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
        ctx.fillStyle = gloss;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, r - 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Barra de energia acima do botão
        const maxStam = btn.maxStamina ?? 4;
        const currStam = btn.stamina ?? maxStam;
        const stamRatio = Math.max(0, Math.min(1, currStam / maxStam));
        const barW = r * 1.45;
        const barH = 3;
        const barX = btn.x - barW / 2;
        const barY = btn.y - r - 6.5;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = isTired ? '#EF4444' : stamRatio <= 0.35 ? '#FACC15' : '#22C55E';
        ctx.fillRect(barX, barY, Math.max(isTired ? 2 : 0, barW * stamRatio), barH);

        // Nome da Lenda abaixo do botão
        const label = btn.playerName ?? (btn.role === 'gk' ? 'GOL' : team.code);
        ctx.font = '900 13px system-ui, sans-serif';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.beginPath();
        ctx.roundRect(btn.x - tw / 2 - 5, btn.y + r + 1.5, tw + 10, 17, 5);
        ctx.fill();
        ctx.fillStyle = isTired ? '#FCA5A5' : '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, btn.x, btn.y + r + 10.5);
      }

      // Bola realista redonda
      const ball = worldRef.current.ball;
      drawRealisticBall(ctx, ball.x, ball.y, ball.radius, ball.rollAngle ?? 0);

      // Partículas
      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dtSec;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const frameDt = pausedRef.current ? 0 : Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Cronômetro regressivo de 3 minutos + Gol de Ouro
      if (
        !pausedRef.current &&
        matchFormatRef.current === '3min' &&
        !goldenGoalRef.current &&
        (phaseRef.current === 'aim' || phaseRef.current === 'moving')
      ) {
        const prevCeil = Math.ceil(timeLeftFloatRef.current);
        timeLeftFloatRef.current = Math.max(0, timeLeftFloatRef.current - frameDt);
        const nextCeil = Math.ceil(timeLeftFloatRef.current);
        if (nextCeil !== prevCeil) {
          setTimeLeftSec(nextCeil);
        }
        if (timeLeftFloatRef.current <= 0) {
          if (scoresRef.current.bottom !== scoresRef.current.top) {
            finishMatch(scoresRef.current);
          } else {
            goldenGoalRef.current = true;
            setGoldenGoal(true);
            setBannerText('Tempo esgotado em empate! GOL DE OURO: próximo gol vence!');
            audioEngine.playHint();
          }
        }
      }

      if (!pausedRef.current && phaseRef.current === 'moving') {
        accumulator += frameDt;
        while (accumulator >= FIXED_DT) {
          const ev = stepSoccerPhysics(worldRef.current, FIXED_DT, curveEnabledRef.current);
          accumulator -= FIXED_DT;

          if (ev.ballHitIntensity > 0.08) {
            audioEngine.playBallBounce(ev.ballHitIntensity);
            triggerHaptic(10);
          }
          if (ev.wallBounceIntensity > 0.14) {
            audioEngine.playBallBounce(ev.wallBounceIntensity * 0.65);
          }
          if (ev.touchedBallCleanly) cleanBallTouchThisShot = true;
          if (ev.fouledOpponentFirst) fouledThisShot = true;

          if (ev.scoredBy) {
            accumulator = 0;
            handleGoalScored(ev.scoredBy);
            break;
          }
        }

        const b = worldRef.current.ball;
        if (Math.hypot(b.vx, b.vy) > 40) {
          ballTrailRef.current.push({ x: b.x, y: b.y });
          if (ballTrailRef.current.length > 9) ballTrailRef.current.shift();
        } else if (ballTrailRef.current.length > 0) {
          ballTrailRef.current.shift();
        }

        if (phaseRef.current === 'moving' && isWorldAtRest(worldRef.current)) {
          ballTrailRef.current = [];
          const keepTurn = extraTurnRef.current && cleanBallTouchThisShot && !fouledThisShot;
          const nextTurn: TeamSide = keepTurn
            ? turnRef.current
            : turnRef.current === 'bottom'
              ? 'top'
              : 'bottom';

          cleanBallTouchThisShot = false;
          fouledThisShot = false;
          setTurn(nextTurn);
          setPhase('aim');

          if (keepTurn) {
            setBannerText('Toque limpo na bola! Tacada extra!');
          } else if (nextTurn === 'bottom') {
            setBannerText('Sua vez! Puxe e solte para chutar');
          } else if (mode === '2p') {
            setBannerText(`Vez de ${topTeam.name} (Topo)!`);
          } else {
            setBannerText(`${topTeam.name} analisando jogada...`);
          }
        }
      }

      drawFrame(frameDt);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    difficulty,
    finishMatch,
    goalsTarget,
    mode,
    playerTeam,
    screen,
    selectedFormationId,
    spawnParticles,
    topTeam,
  ]);

  const toWorldPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'aim' || result || pauseOverlay !== 'none') return;
    if (mode === '1p' && turn !== 'bottom') return;

    const pt = toWorldPoint(e.clientX, e.clientY);
    const activeButtons = worldRef.current.buttons.filter((b) => b.side === turn);

    let closest: { id: string; name: string; tired: boolean; statsText: string; dist: number } | null =
      null;
    for (const btn of activeButtons) {
      const dist = Math.hypot(pt.x - btn.x, pt.y - btn.y);
      if (dist <= btn.radius + 14 && (!closest || dist < closest.dist)) {
        const eff = getEffectiveStats(btn);
        closest = {
          id: btn.id,
          name: btn.playerName ?? btn.id,
          tired: (btn.stamina ?? 1) <= 0,
          statsText: `V${eff.speed} F${eff.power} D${eff.dexterity}`,
          dist,
        };
      }
    }

    if (!closest) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      buttonId: closest.id,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
    };
    aimPreviewRef.current = null;
    setBannerText(
      closest.tired
        ? `${closest.name} (Cansado -25%: ${closest.statsText})`
        : `${closest.name} • ${closest.statsText}`,
    );
    audioEngine.playTap();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = toWorldPoint(e.clientX, e.clientY);
    dragRef.current.currX = pt.x;
    dragRef.current.currY = pt.y;
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    aimPreviewRef.current = null;
    if (!drag || phase !== 'aim') return;

    const btn = worldRef.current.buttons.find((b) => b.id === drag.buttonId);
    if (!btn) return;

    const pullX = btn.x - drag.currX;
    const pullY = btn.y - drag.currY;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < 10) return;

    const maxPull = 110;
    const powerRatio = Math.min(1, pullDist / maxPull);
    const speed = powerRatio * MAX_SHOT_SPEED;
    const vx = (pullX / pullDist) * speed;
    const vy = (pullY / pullDist) * speed;

    applyButtonShot(worldRef.current, btn.id, vx, vy);
    audioEngine.playKick(powerRatio);
    triggerHaptic(Math.round(12 + powerRatio * 20));
    setPhase('moving');
    setBannerText(`${btn.playerName ?? playerTeam.code} chutou!`);
  };

  const selectedRoster = useMemo(
    () => selectRosterForCount(playerTeam, playersPerTeam),
    [playerTeam, playersPerTeam],
  );

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/soccer-bg.webp"
      overlayClassName="bg-slate-950/20 dark:bg-slate-950/50"
    >
      <GameHud
        title="Futebol de Botão"
        levelLabel={
          screen === 'lobby'
            ? `${playersPerTeam}×${playersPerTeam} em campo • Pré-Jogo`
            : mode === '2p'
              ? `2P Local • ${playersPerTeam}×${playersPerTeam}`
              : `Nível ${activeLevel} vs ${topTeam.name} • ${playersPerTeam}×${playersPerTeam}`
        }
        difficulty={mode === '2p' ? undefined : difficulty}
        paused={pauseOverlay !== 'none'}
        onBack={onBack}
        onPause={screen === 'match' && !result ? () => setPauseOverlay((m) => (m === 'paused' ? 'none' : 'paused')) : undefined}
        onSurrender={screen === 'match' && !result ? () => setPauseOverlay('confirm_surrender') : undefined}
        onRestart={() => {
          startFreshMatch(activeLevel);
        }}
      />

      {screen === 'lobby' ? (
        <main
          data-soccer-lobby="true"
          className="pb-safe mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2 overflow-y-auto px-2 pt-2 sm:px-3 sm:py-2.5"
        >
          {/* Grade das 10 Seleções */}
          <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-3 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black tracking-wide text-slate-800 uppercase dark:text-slate-100">
                Escolha sua Seleção ({playersPerTeam}×{playersPerTeam})
              </h2>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[13px] font-extrabold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                10 Seleções
              </span>
            </div>

            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {NATIONAL_TEAMS.map((team) => {
                const selected = team.id === playerTeam.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    data-soccer-team-btn={team.id}
                    onClick={() => {
                      audioEngine.playTap();
                      setSelectedTeamId(team.id);
                      setSoccerPlayerTeamId(team.id);
                      if (selectedOppChoice === team.id) {
                        setSelectedOppChoice(team.id === 'bra' ? 'arg' : 'bra');
                      }
                    }}
                    className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border p-1.5 transition-all active:scale-95 ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50 dark:bg-emerald-950/80'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                    }`}
                  >
                    <FlagBadge teamId={team.id} size={22} />
                    <span className="text-[13px] font-black leading-none text-slate-800 dark:text-slate-100">
                      {team.code}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Atributos e Lendas escaladas */}
            <div className="mt-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FlagBadge teamId={playerTeam.id} size={26} />
                  <div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {playerTeam.name}
                    </p>
                    <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                      {playerTeam.identitySummary}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-4 gap-1.5 text-[13px] font-bold">
                <div className="rounded-xl bg-white px-1.5 py-1.5 text-center shadow-2xs dark:bg-slate-900">
                  <Zap className="mx-auto h-3.5 w-3.5 text-sky-500" />
                  <span className="block text-slate-500">Vel.</span>
                  <span className="font-mono text-sm font-black tabular-nums text-slate-900 dark:text-white">
                    {playerTeam.baseStats.speed}
                  </span>
                </div>
                <div className="rounded-xl bg-white px-1.5 py-1.5 text-center shadow-2xs dark:bg-slate-900">
                  <Shield className="mx-auto h-3.5 w-3.5 text-rose-500" />
                  <span className="block text-slate-500">Força</span>
                  <span className="font-mono text-sm font-black tabular-nums text-slate-900 dark:text-white">
                    {playerTeam.baseStats.power}
                  </span>
                </div>
                <div className="rounded-xl bg-white px-1.5 py-1.5 text-center shadow-2xs dark:bg-slate-900">
                  <Sparkles className="mx-auto h-3.5 w-3.5 text-amber-500" />
                  <span className="block text-slate-500">Destr.</span>
                  <span className="font-mono text-sm font-black tabular-nums text-slate-900 dark:text-white">
                    {playerTeam.baseStats.dexterity}
                  </span>
                </div>
                <div className="rounded-xl bg-white px-1.5 py-1.5 text-center shadow-2xs dark:bg-slate-900">
                  <Flame className="mx-auto h-3.5 w-3.5 text-emerald-500" />
                  <span className="block text-slate-500">Energ.</span>
                  <span className="font-mono text-sm font-black tabular-nums text-slate-900 dark:text-white">
                    {playerTeam.baseStats.stamina}
                  </span>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedRoster.map((p) => (
                  <span
                    key={p.id}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[13px] font-bold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    #{p.number} {p.name}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Campeonato 1P: progresso de 9 rivais + troféus + bônus */}
          {mode === '1p' && (
            <section
              data-soccer-championship-card="true"
              className="rounded-3xl border border-amber-300/80 bg-amber-50/95 p-3 shadow-sm dark:border-amber-700/60 dark:bg-amber-950/35"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="text-sm font-black uppercase text-amber-950 dark:text-amber-100">
                    Campeonato • Temporada #{championshipEntry.season}
                  </span>
                </div>
                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 font-mono text-[13px] font-black tabular-nums text-amber-900 dark:bg-amber-900/70 dark:text-amber-200">
                  {championshipEntry.defeatedTeamIds.length}/9 • +{SOCCER_CHAMPIONSHIP_BONUS[difficulty]} ⭐
                </span>
              </div>

              <div className="mt-2 grid grid-cols-9 gap-1">
                {championshipRivals.map((rival) => {
                  const beaten = championshipEntry.defeatedTeamIds.includes(rival.id);
                  const isNext = rival.id === nextChampionshipTeam.id;
                  return (
                    <div
                      key={rival.id}
                      title={rival.name}
                      className={`relative flex flex-col items-center rounded-xl border p-1 ${
                        beaten
                          ? 'border-emerald-500 bg-emerald-100/90 dark:bg-emerald-950/70'
                          : isNext
                            ? 'border-amber-500 bg-white ring-2 ring-amber-400/60 dark:bg-slate-900'
                            : 'border-amber-200/80 bg-white/70 opacity-75 dark:border-slate-700 dark:bg-slate-900/70'
                      }`}
                    >
                      <FlagBadge teamId={rival.id} size={18} />
                      {beaten && (
                        <Check className="mt-0.5 h-3 w-3 stroke-[3] text-emerald-700 dark:text-emerald-300" />
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="mt-1.5 text-[13px] font-bold text-amber-900/90 dark:text-amber-200/90">
                Vença todas as 9 seleções para ganhar +{SOCCER_CHAMPIONSHIP_BONUS[difficulty]} ⭐ e iniciar nova sequência.
                {championshipEntry.titlesWon > 0 ? ` (${championshipEntry.titlesWon} título${championshipEntry.titlesWon > 1 ? 's' : ''})` : ''}
              </p>
            </section>
          )}

          {/* Formação Tática por Quantidade de Jogadores */}
          <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-2.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-black tracking-wide text-slate-800 uppercase dark:text-slate-100">
                Formação Tática ({playersPerTeam} jogadores)
              </p>
              <span className="text-[13px] font-bold text-slate-500 dark:text-slate-400">
                {formationOptions.find((f) => f.id === selectedFormationId)?.name ??
                  formationOptions[0]?.name}
              </span>
            </div>
            <div data-soccer-formation-picker="true" className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {formationOptions.map((form) => {
                const active = form.id === selectedFormationId;
                return (
                  <button
                    key={form.id}
                    type="button"
                    data-formation-option={form.id}
                    onClick={() => {
                      audioEngine.playTap();
                      setSelectedFormationId(form.id);
                    }}
                    className={`flex min-h-[76px] flex-col items-center justify-center gap-0.5 rounded-2xl border p-2 transition-all active:scale-95 ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50 dark:bg-emerald-950/80'
                        : 'border-slate-200 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-950/50'
                    }`}
                  >
                    <svg
                      viewBox="0 0 60 44"
                      className="h-8 w-full max-w-[76px] rounded-lg bg-emerald-700"
                      aria-hidden="true"
                    >
                      <rect
                        x="2"
                        y="2"
                        width="56"
                        height="40"
                        rx="3"
                        fill="none"
                        stroke="rgba(255,255,255,0.45)"
                        strokeWidth="1.2"
                      />
                      <line
                        x1="2"
                        y1="3"
                        x2="58"
                        y2="3"
                        stroke="rgba(255,255,255,0.35)"
                        strokeWidth="1"
                      />
                      {form.coords.map((pt, idx) => {
                        const px = (pt.x / WORLD_W) * 60;
                        const py = 4 + ((pt.y - 280) / (506 - 280)) * 36;
                        return (
                          <circle
                            key={idx}
                            cx={px}
                            cy={py}
                            r={idx === 0 ? 3.2 : 3.6}
                            fill={idx === 0 ? '#FDE047' : '#FFFFFF'}
                            stroke="#0F172A"
                            strokeWidth="1"
                          />
                        );
                      })}
                    </svg>
                    <span className="max-w-full truncate text-[13px] font-black text-slate-800 dark:text-slate-100">
                      {form.name}
                    </span>
                    <span className="font-mono text-[13px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {form.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Formato & Opções da Partida */}
          <section className="rounded-3xl border border-slate-200/80 bg-white/95 p-2.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <p className="text-sm font-black tracking-wide text-slate-800 uppercase dark:text-slate-100">
              Duração / Condição de Vitória
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: '3goals', label: '3 Gols', icon: <Trophy className="h-3.5 w-3.5 shrink-0" /> },
                  { id: '5goals', label: '5 Gols', icon: <Trophy className="h-3.5 w-3.5 shrink-0" /> },
                  { id: '3min', label: '3 Min', icon: <Clock className="h-3.5 w-3.5 shrink-0" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-soccer-format={opt.id}
                  onClick={() => {
                    audioEngine.playTap();
                    setMatchFormat(opt.id);
                    setSoccerMatchFormat(opt.id);
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 py-2 text-[13px] font-black transition-all active:scale-95 ${
                    matchFormat === opt.id
                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="shrink-0 text-[13px] font-bold text-slate-600 dark:text-slate-300">
                Adversário ({mode === '2p' ? 'J2' : 'IA'}):
              </span>
              <select
                aria-label="Selecionar adversário"
                value={selectedOppChoice}
                onChange={(e) => setSelectedOppChoice(e.target.value)}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[13px] font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {mode === '1p' && (
                  <option value="campaign">
                    Campeonato (Próx: {nextChampionshipTeam.name})
                  </option>
                )}
                {NATIONAL_TEAMS.filter((t) => t.id !== playerTeam.id).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Toggles Pré-Jogo: Bola Curva e Setas de Mira */}
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-soccer-curve-toggle="true"
                onClick={() => {
                  audioEngine.playTap();
                  setSoccerCurveEnabled(!soccerCurveEnabled);
                }}
                className={`flex min-h-[44px] items-center justify-between rounded-xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                  soccerCurveEnabled
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span>Bola Curva</span>
                <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[13px] font-black dark:bg-slate-900">
                  {soccerCurveEnabled ? 'Sim' : 'Não'}
                </span>
              </button>

              <button
                type="button"
                data-soccer-arrows-toggle="true"
                onClick={() => {
                  audioEngine.playTap();
                  setSoccerAssistantMode(!soccerAssistantMode);
                }}
                className={`flex min-h-[44px] items-center justify-between rounded-xl border px-2.5 py-1.5 text-[13px] font-extrabold transition-all active:scale-95 ${
                  soccerAssistantMode
                    ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-500/60 dark:bg-sky-950/60 dark:text-sky-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span>Setas</span>
                <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[13px] font-black dark:bg-slate-900">
                  {soccerAssistantMode ? 'Sim' : 'Não'}
                </span>
              </button>
            </div>
          </section>

          <button
            type="button"
            data-soccer-start="true"
            onClick={() => {
              audioEngine.playSlide();
              triggerHaptic(18);
              startFreshMatch(activeLevel);
            }}
            className="flex min-h-[50px] w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3.5 text-base font-black text-white shadow-lg active:scale-[0.98]"
          >
            <Play className="h-4.5 w-4.5 fill-white" />
            <span>Entrar em Campo ({playerTeam.code} vs {topTeam.code})</span>
          </button>
        </main>
      ) : (
        <>
          {/* Placar, Relógio & Toggles */}
          <div className="mx-auto flex w-full max-w-md shrink-0 flex-col gap-1.5 px-2 pt-1.5 sm:px-3">
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
                <FlagBadge teamId={playerTeam.id} size={22} />
                <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                  {playerTeam.code}
                </span>
                <span className="whitespace-nowrap font-mono text-base font-black tabular-nums text-slate-900 dark:text-white">
                  {scores.bottom}×{scores.top}
                </span>
                <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                  {topTeam.code}
                </span>
                <FlagBadge teamId={topTeam.id} size={22} />
              </div>

              {matchFormat === '3min' && (
                <span
                  className={`shrink-0 whitespace-nowrap rounded-2xl px-3 py-1.5 font-mono text-sm font-black tabular-nums shadow-xs ${
                    goldenGoal
                      ? 'animate-pulse bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  }`}
                >
                  {goldenGoal ? 'GOL DE OURO' : formatClock(timeLeftSec)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-soccer-match-curve-btn="true"
                aria-label="Alternar Bola Curva"
                onClick={() => {
                  audioEngine.playTap();
                  setSoccerCurveEnabled(!soccerCurveEnabled);
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 py-1 text-[13px] font-black transition-colors active:scale-95 ${
                  soccerCurveEnabled
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Curva {soccerCurveEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                data-soccer-assistant-btn="true"
                aria-label="Modo Assistente"
                onClick={() => {
                  audioEngine.playTap();
                  setSoccerAssistantMode(!soccerAssistantMode);
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 py-1 text-[13px] font-black transition-colors active:scale-95 ${
                  soccerAssistantMode
                    ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>Mira {soccerAssistantMode ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                aria-label="Tacada Extra"
                onClick={() => {
                  audioEngine.playTap();
                  toggleSoccerExtraTurn();
                }}
                className={`flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border px-2 py-1 text-[13px] font-black transition-colors active:scale-95 ${
                  soccerExtraTurnOnHit
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Extra {soccerExtraTurnOnHit ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="mx-auto flex min-h-[30px] w-full max-w-md shrink-0 items-center justify-center px-2 py-0.5 sm:px-3">
            <span className="max-w-full truncate rounded-full bg-white/95 px-3 py-0.5 text-[13px] font-black text-slate-800 shadow-xs backdrop-blur-xs dark:bg-slate-900/95 dark:text-slate-100">
              {bannerText}
            </span>
          </div>

          {/* Arena Canvas 100% proporcional (zero distorção oval) */}
          <main
            ref={arenaRef}
            className="pb-safe mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-2 sm:px-3"
          >
            <canvas
              ref={canvasRef}
              style={{
                width: `${canvasCssSize.width}px`,
                height: `${canvasCssSize.height}px`,
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => {
                dragRef.current = null;
                aimPreviewRef.current = null;
              }}
              className="arcade-card-shadow touch-none rounded-3xl border-4 border-white dark:border-slate-800"
              aria-label={`Campo de Futebol de Botão ${playersPerTeam}x${playersPerTeam}`}
            />
          </main>
        </>
      )}

      <GamePauseModal
        mode={pauseOverlay}
        gameTitle="Futebol de Botão"
        onResume={() => setPauseOverlay('none')}
        onRestart={() => startFreshMatch(activeLevel)}
        onRequestSurrender={() => setPauseOverlay('confirm_surrender')}
        onConfirmSurrender={handleConfirmSurrender}
      />

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Fim de Jogo!' : 'Derrota!'}
        subtitle={result?.winnerLabel ?? ''}
        stars={result?.stars ?? 0}
        lostStars={result?.lostStars ?? 0}
        stats={[
          { label: 'Placar Final', value: `${scores.bottom} × ${scores.top}` },
          { label: 'Confronto', value: `${playerTeam.name} × ${topTeam.name}` },
        ]}
        onNextLevel={mode === '1p' && result?.won ? () => startFreshMatch(activeLevel + 1) : undefined}
        onRetry={() => startFreshMatch(activeLevel)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
