import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Difficulty } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { GameBackdrop } from '../../components/GameBackdrop';
import { GameHud } from '../../components/GameHud';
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
  applyButtonShot,
  BALL_RADIUS,
  BUTTON_RADIUS,
  createInitialSoccerWorld,
  FIELD_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  FIXED_DT,
  GOAL_DEPTH,
  GOAL_LEFT,
  GOAL_RIGHT,
  GOAL_W,
  isWorldAtRest,
  MAX_SHOT_SPEED,
  POST_RADIUS,
  stepSoccerPhysics,
  WORLD_H,
  WORLD_W,
  type SoccerWorldState,
  type TeamSide,
} from './physics';
import { computeAiShot } from './ai';
import { getOpponentForLevel, PLAYER_2_TEAM, PLAYER_TEAM } from './teams';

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
  scores: { bottom: number; top: number };
  turn: TeamSide;
  world: SoccerWorldState;
}

export function SoccerGame({ difficulty, mode, onBack }: SoccerGameProps) {
  const { progress, completeLevel, soccerExtraTurnOnHit, toggleSoccerExtraTurn } = useGameStore();
  const initialLevel = progress.soccer[difficulty].level;
  const sessionKey = buildSessionKey('soccer', mode === '2p' ? '2p' : difficulty);
  const goalsToWin = mode === '2p' ? 3 : difficulty === 'easy' ? 2 : 3;

  const [initialBoot] = useState<SoccerSavedSession>(() => {
    const saved = loadGameSession<SoccerSavedSession>(sessionKey);
    if (
      saved &&
      saved.world &&
      saved.scores.bottom < goalsToWin &&
      saved.scores.top < goalsToWin
    ) {
      return {
        ...saved,
        world: {
          ...saved.world,
          buttons: saved.world.buttons.map((b) => ({ ...b, vx: 0, vy: 0 })),
          ball: { ...saved.world.ball, vx: 0, vy: 0 },
        },
      };
    }
    const initOpp = mode === '2p' ? PLAYER_2_TEAM : getOpponentForLevel(initialLevel);
    return {
      activeLevel: initialLevel,
      scores: { bottom: 0, top: 0 },
      turn: 'bottom',
      world: createInitialSoccerWorld(initOpp.formation, 'bottom'),
    };
  });

  const [activeLevel, setActiveLevel] = useState(initialBoot.activeLevel);
  const [scores, setScores] = useState<{ bottom: number; top: number }>(initialBoot.scores);
  const [turn, setTurn] = useState<TeamSide>(initialBoot.turn);
  const [phase, setPhase] = useState<'aim' | 'moving' | 'goal_pause' | 'finished'>('aim');
  const [bannerText, setBannerText] = useState<string>(
    initialBoot.turn === 'bottom'
      ? 'Sua vez! Puxe um botão para trás e solte'
      : mode === '2p'
        ? 'Vez do Jogador 2 (Topo)!'
        : 'Vez do adversário...',
  );
  const [result, setResult] = useState<{ won: boolean; stars: number; winnerLabel: string } | null>(null);

  const topTeam = useMemo(
    () => (mode === '2p' ? PLAYER_2_TEAM : getOpponentForLevel(activeLevel)),
    [activeLevel, mode],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<SoccerWorldState>(initialBoot.world);
  const dragRef = useRef<DragAim | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ballTrailRef = useRef<{ x: number; y: number }[]>([]);
  const netShakeRef = useRef<{ top: number; bottom: number }>({ top: 0, bottom: 0 });
  const phaseRef = useRef(phase);
  const turnRef = useRef(turn);
  const scoresRef = useRef(scores);
  const activeLevelRef = useRef(activeLevel);
  const extraTurnRef = useRef(soccerExtraTurnOnHit);
  const pendingResetStarterRef = useRef<TeamSide | null>(null);

  phaseRef.current = phase;
  turnRef.current = turn;
  scoresRef.current = scores;
  activeLevelRef.current = activeLevel;
  extraTurnRef.current = soccerExtraTurnOnHit;

  const persistCurrentSoccer = useCallback(
    (overrideTurn?: TeamSide) => {
      if (
        phaseRef.current === 'finished' ||
        scoresRef.current.bottom >= goalsToWin ||
        scoresRef.current.top >= goalsToWin
      ) {
        clearGameSession(sessionKey);
        return;
      }
      const nextTurn = pendingResetStarterRef.current ?? overrideTurn ?? turnRef.current;
      const worldToSave = pendingResetStarterRef.current
        ? createInitialSoccerWorld(topTeam.formation, pendingResetStarterRef.current)
        : {
            ...worldRef.current,
            buttons: worldRef.current.buttons.map((b) => ({ ...b, vx: 0, vy: 0 })),
            ball: { ...worldRef.current.ball, vx: 0, vy: 0 },
          };

      saveGameSession<SoccerSavedSession>(sessionKey, {
        activeLevel: activeLevelRef.current,
        scores: scoresRef.current,
        turn: nextTurn,
        world: worldToSave,
      });
    },
    [goalsToWin, sessionKey, topTeam.formation],
  );

  useEffect(() => {
    if (phase === 'finished' || result) {
      clearGameSession(sessionKey);
    } else if (phase === 'aim') {
      persistCurrentSoccer();
    }
  }, [phase, result, scores, turn, persistCurrentSoccer, sessionKey]);

  useEffect(() => {
    return () => {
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

  const resetMatch = useCallback(
    (targetLevel: number) => {
      clearGameSession(sessionKey);
      const opp = mode === '2p' ? PLAYER_2_TEAM : getOpponentForLevel(targetLevel);
      setActiveLevel(targetLevel);
      scoresRef.current = { bottom: 0, top: 0 };
      setScores({ bottom: 0, top: 0 });
      worldRef.current = createInitialSoccerWorld(opp.formation, 'bottom');
      dragRef.current = null;
      ballTrailRef.current = [];
      particlesRef.current = [];
      netShakeRef.current = { top: 0, bottom: 0 };
      setTurn('bottom');
      setPhase('aim');
      setBannerText('Sua vez! Puxe um botão para trás e solte');
      setResult(null);
    },
    [mode, sessionKey],
  );

  // Disparo automático da IA quando for a vez do time superior no modo 1P
  useEffect(() => {
    if (mode !== '1p' || turn !== 'top' || phase !== 'aim' || result) return;
    const timer = window.setTimeout(() => {
      const shot = computeAiShot(worldRef.current, difficulty, activeLevel);
      applyButtonShot(worldRef.current, shot.buttonId, shot.vx, shot.vy);
      audioEngine.playKick(0.85);
      triggerHaptic(14);
      setPhase('moving');
      setBannerText(`${topTeam.name} chutou!`);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [activeLevel, difficulty, mode, phase, result, topTeam.name, turn]);

  // Loop principal a 60fps com sub-stepping determinístico
  useEffect(() => {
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

      const matchEnded = nextScores.bottom >= goalsToWin || nextScores.top >= goalsToWin;
      if (matchEnded) {
        setPhase('finished');
        const bottomWon = nextScores.bottom >= goalsToWin;
        if (mode === '1p') {
          if (bottomWon) {
            const diff = nextScores.bottom - nextScores.top;
            const stars = diff >= 2 ? 3 : 2;
            completeLevel('soccer', difficulty, stars, nextScores.bottom * 300);
            audioEngine.playVictory();
            setResult({
              won: true,
              stars,
              winnerLabel: `${PLAYER_TEAM.name} venceu!`,
            });
          } else {
            audioEngine.playDefeat();
            setResult({
              won: false,
              stars: 0,
              winnerLabel: `${topTeam.name} venceu a partida`,
            });
          }
        } else {
          audioEngine.playVictory();
          setResult({
            won: true,
            stars: 3,
            winnerLabel: bottomWon ? 'Jogador 1 (Base) Venceu!' : 'Jogador 2 (Topo) Venceu!',
          });
        }
        return;
      }

      setPhase('goal_pause');
      const nextStarter: TeamSide = scorer === 'bottom' ? 'top' : 'bottom';
      pendingResetStarterRef.current = nextStarter;
      setBannerText(scorer === 'bottom' ? 'GOOOL! Seu time marcou!' : `GOOOL de ${topTeam.code}!`);
      window.setTimeout(() => {
        pendingResetStarterRef.current = null;
        worldRef.current = createInitialSoccerWorld(topTeam.formation, nextStarter);
        ballTrailRef.current = [];
        cleanBallTouchThisShot = false;
        fouledThisShot = false;
        setTurn(nextStarter);
        setPhase('aim');
        setBannerText(
          nextStarter === 'bottom'
            ? 'Saída de bola: Sua vez!'
            : mode === '2p'
              ? 'Saída de bola: Vez do Jogador 2!'
              : `${topTeam.name} sai jogando...`,
        );
      }, 1150);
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

      // Linha de meio-campo e círculo central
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

      // Redes dos gols com efeito de balanço
      netShakeRef.current.top = Math.max(0, netShakeRef.current.top - dtSec * 1.4);
      netShakeRef.current.bottom = Math.max(0, netShakeRef.current.bottom - dtSec * 1.4);

      const drawGoalNet = (isTop: boolean, shake: number) => {
        const y0 = isTop ? FIELD_TOP - GOAL_DEPTH : FIELD_BOTTOM;
        const wobble = shake > 0 ? Math.sin(performance.now() * 0.04) * shake * 4 : 0;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(GOAL_LEFT, y0 + (isTop ? wobble : 0), GOAL_W, GOAL_DEPTH);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1;
        for (let x = GOAL_LEFT + 12; x < GOAL_RIGHT; x += 14) {
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.lineTo(x + wobble, y0 + GOAL_DEPTH);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(GOAL_LEFT, y0, GOAL_W, GOAL_DEPTH);
        ctx.restore();
      };

      drawGoalNet(true, netShakeRef.current.top);
      drawGoalNet(false, netShakeRef.current.bottom);

      // Postes das traves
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

      // Rastro de velocidade da bola
      const trail = ballTrailRef.current;
      for (let i = 0; i < trail.length; i += 1) {
        const pt = trail[i];
        const alpha = ((i + 1) / trail.length) * 0.25;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_RADIUS * ((i + 1) / trail.length) * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mira vetorial Slingshot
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
            const arrowLen = 28 + ratio * 92;
            const endX = btn.x + nx * arrowLen;
            const endY = btn.y + ny * arrowLen;

            const aimColor = ratio > 0.78 ? '#EF4444' : ratio > 0.45 ? '#FACC15' : '#4ADE80';

            ctx.save();
            ctx.strokeStyle = aimColor;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(btn.x, btn.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            // Anel de potência ao redor do botão
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(btn.x, btn.y, BUTTON_RADIUS + 6 + ratio * 6, 0, Math.PI * 2);
            ctx.stroke();

            // Ponta da seta de mira
            const ang = Math.atan2(ny, nx);
            ctx.fillStyle = aimColor;
            ctx.beginPath();
            ctx.moveTo(endX + Math.cos(ang) * 8, endY + Math.sin(ang) * 8);
            ctx.lineTo(endX + Math.cos(ang + 2.4) * 10, endY + Math.sin(ang + 2.4) * 10);
            ctx.lineTo(endX + Math.cos(ang - 2.4) * 10, endY + Math.sin(ang - 2.4) * 10);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Desenho dos botões com sombra, escudo e brilho acrílico
      for (const btn of worldRef.current.buttons) {
        const team = btn.side === 'bottom' ? PLAYER_TEAM : topTeam;
        const isTurnOwner = btn.side === turnRef.current && phaseRef.current === 'aim';

        // Sombra projetada
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(btn.x + 2, btn.y + 4, BUTTON_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        // Anel pulsante sutil se for do turno atual
        if (isTurnOwner) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(btn.x, btn.y, BUTTON_RADIUS + 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Corpo do botão
        ctx.fillStyle = team.primary;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, BUTTON_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        // Borda interna secundária
        ctx.strokeStyle = team.secondary;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, BUTTON_RADIUS - 3.5, 0, Math.PI * 2);
        ctx.stroke();

        // Brilho acrílico superior
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(btn.x - 4, btn.y - 7, BUTTON_RADIUS * 0.55, BUTTON_RADIUS * 0.28, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Sigla do time / função
        ctx.fillStyle = team.text;
        ctx.font = '800 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(btn.role === 'gk' ? 'GOL' : team.code, btn.x, btn.y + 0.5);
      }

      // Bola de futebol
      const ball = worldRef.current.ball;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.arc(ball.x + 1.5, ball.y + 3, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 4, 0, Math.PI * 2);
      ctx.fill();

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
      const frameDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (phaseRef.current === 'moving') {
        accumulator += frameDt;
        while (accumulator >= FIXED_DT) {
          const ev = stepSoccerPhysics(worldRef.current, FIXED_DT);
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
            setBannerText('Vez do Jogador 2 (Topo)!');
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
  }, [completeLevel, difficulty, goalsToWin, mode, spawnParticles, topTeam]);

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
    if (phase !== 'aim' || result) return;
    if (mode === '1p' && turn !== 'bottom') return;

    const pt = toWorldPoint(e.clientX, e.clientY);
    const activeButtons = worldRef.current.buttons.filter((b) => b.side === turn);

    let closest: { id: string; dist: number } | null = null;
    for (const btn of activeButtons) {
      const dist = Math.hypot(pt.x - btn.x, pt.y - btn.y);
      if (dist <= BUTTON_RADIUS + 14 && (!closest || dist < closest.dist)) {
        closest = { id: btn.id, dist };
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
    if (!drag || phase !== 'aim') return;

    const btn = worldRef.current.buttons.find((b) => b.id === drag.buttonId);
    if (!btn) return;

    const pullX = btn.x - drag.currX;
    const pullY = btn.y - drag.currY;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < 10) return; // Cancela toque acidental

    const maxPull = 110;
    const powerRatio = Math.min(1, pullDist / maxPull);
    const speed = powerRatio * MAX_SHOT_SPEED;
    const vx = (pullX / pullDist) * speed;
    const vy = (pullY / pullDist) * speed;

    applyButtonShot(worldRef.current, btn.id, vx, vy);
    audioEngine.playKick(powerRatio);
    triggerHaptic(Math.round(12 + powerRatio * 20));
    setPhase('moving');
    setBannerText('Bola rolando...');
  };

  return (
    <GameBackdrop
      backgroundUrl="/backgrounds/soccer-bg.webp"
      overlayClassName="bg-slate-950/20 dark:bg-slate-950/50"
    >
      <GameHud
        title="Futebol de Botão"
        levelLabel={
          mode === '2p'
            ? `2P Local • Até ${goalsToWin} gols`
            : `Nível ${activeLevel} vs ${topTeam.name} • Até ${goalsToWin} gols`
        }
        difficulty={mode === '2p' ? undefined : difficulty}
        onBack={onBack}
        onRestart={() => resetMatch(activeLevel)}
      />

      {/* Placar & Regra de Tacada Extra */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pt-2">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span
            className="rounded-md px-1.5 py-0.5 text-[10px] font-black text-white"
            style={{ backgroundColor: PLAYER_TEAM.primary }}
          >
            {PLAYER_TEAM.code}
          </span>
          <span className="text-base font-black text-slate-900 dark:text-white">
            {scores.bottom} <span className="text-slate-400">×</span> {scores.top}
          </span>
          <span
            className="rounded-md px-1.5 py-0.5 text-[10px] font-black"
            style={{ backgroundColor: topTeam.primary, color: topTeam.text }}
          >
            {topTeam.code}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            audioEngine.playTap();
            toggleSoccerExtraTurn();
          }}
          className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition-colors ${
            soccerExtraTurnOnHit
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
          }`}
        >
          Tacada Extra: {soccerExtraTurnOnHit ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="mx-auto flex h-6 w-full max-w-md items-center justify-center px-3">
        <span className="rounded-full bg-white/85 px-3 py-0.5 text-[11px] font-bold text-slate-800 shadow-xs backdrop-blur-xs dark:bg-slate-900/85 dark:text-slate-100">
          {bannerText}
        </span>
      </div>

      {/* Arena Canvas proporcional dentro de 100dvh */}
      <main className="mx-auto flex min-h-0 w-full max-w-md flex-1 items-center justify-center px-3 pb-3">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          className="arcade-card-shadow aspect-[360/560] h-full max-h-full w-auto max-w-full touch-none rounded-3xl border-4 border-white dark:border-slate-800"
          aria-label="Campo de Futebol de Botão 3x3"
        />
      </main>

      <GameResultModal
        open={Boolean(result)}
        won={Boolean(result?.won)}
        title={result?.won ? 'Fim de Jogo!' : 'Derrota!'}
        subtitle={result?.winnerLabel ?? ''}
        stars={result?.stars ?? 0}
        stats={[
          { label: 'Placar Final', value: `${scores.bottom} × ${scores.top}` },
          { label: 'Adversário', value: topTeam.name },
        ]}
        onNextLevel={mode === '1p' && result?.won ? () => resetMatch(activeLevel + 1) : undefined}
        onRetry={() => resetMatch(activeLevel)}
        onBackToMenu={onBack}
      />
    </GameBackdrop>
  );
}
