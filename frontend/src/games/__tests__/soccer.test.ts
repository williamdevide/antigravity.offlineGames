import { describe, expect, it } from 'vitest';
import {
  applyButtonShot,
  createInitialSoccerWorld,
  FIELD_LEFT,
  FIELD_TOP,
  FIXED_DT,
  getFormationsForPlayerCount,
  getPlayersPerTeam,
  MAX_SHOT_SPEED,
  simulateAimPreview,
  stepSoccerPhysics,
  WORLD_W,
} from '../soccer/physics';
import { computeAiShot } from '../soccer/ai';
import { getNextChampionshipOpponent, getTeamById, NATIONAL_TEAMS } from '../soccer/teams';
import { SOCCER_CHAMPIONSHIP_BONUS, useGameStore } from '../../store/useGameStore';

describe('Futebol de Botão v2 — Seleções, Atributos, Gol Completo & Assistente', () => {
  it('escala jogadores em campo por dificuldade (3 / 3 / 4 / 5) e valida 10 seleções com 5 lendas', () => {
    expect(NATIONAL_TEAMS.length).toBe(10);
    for (const t of NATIONAL_TEAMS) {
      expect(t.players.length).toBe(5);
    }

    const bra = getTeamById('bra');
    const ger = getTeamById('ger');

    const expectedCounts = { easy: 3, normal: 3, hard: 4, extraHard: 5 } as const;
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const count = getPlayersPerTeam(diff);
      expect(count).toBe(expectedCounts[diff]);
      const world = createInitialSoccerWorld(bra, ger, diff, 'bottom');
      expect(world.buttons.filter((b) => b.side === 'bottom').length).toBe(count);
      expect(world.buttons.filter((b) => b.side === 'top').length).toBe(count);
    }
  });

  it('gol só conta quando toda a bola ultrapassa a linha do gol (ball.y + radius <= FIELD_TOP)', () => {
    const world = createInitialSoccerWorld(getTeamById('bra'), getTeamById('arg'), 'easy', 'bottom');
    const topGk = world.buttons.find((b) => b.id === 't-gk')!;
    topGk.x = 60;

    // Bola parcialmente sobre a linha: ainda NÃO é gol
    world.ball.x = WORLD_W / 2;
    world.ball.y = FIELD_TOP - 2;
    world.ball.vx = 0;
    world.ball.vy = 0;
    const midEv = stepSoccerPhysics(world, FIXED_DT);
    expect(midEv.scoredBy).toBeNull();

    // Chute direto faz a bola cruzar 100% da linha e caber dentro da rede
    const striker = world.buttons[2];
    world.ball.y = FIELD_TOP + 60;
    striker.x = WORLD_W / 2;
    striker.y = FIELD_TOP + 100;
    applyButtonShot(world, striker.id, 0, -MAX_SHOT_SPEED);

    let scored: string | null = null;
    for (let step = 0; step < 360; step += 1) {
      const ev = stepSoccerPhysics(world, FIXED_DT);
      if (ev.scoredBy) {
        scored = ev.scoredBy;
        break;
      }
    }
    expect(scored).toBe('bottom');
    expect(world.ball.y + world.ball.radius).toBeLessThanOrEqual(FIELD_TOP);
  });

  it('aplica Energia (cansaço e recuperação descansando) e Destreza (spin automático em raspão)', () => {
    const world = createInitialSoccerWorld(getTeamById('bra'), getTeamById('jpn'), 'normal', 'bottom');
    const star = world.buttons[2];
    const playmaker = world.buttons[1];
    const startStam = star.stamina!;

    applyButtonShot(world, star.id, 0, -300, true);
    expect(star.stamina).toBe(startStam - 1);

    // Quando o armador atua, o craque descansa e recupera +1
    applyButtonShot(world, playmaker.id, 0, -250, true);
    expect(star.stamina).toBe(startStam);

    // Chute de raspão lateral gera spin na bola proporcional à Destreza
    const kickWorld = createInitialSoccerWorld(getTeamById('bra'), getTeamById('ger'), 'normal', 'bottom');
    const striker = kickWorld.buttons[2];
    kickWorld.ball.x = WORLD_W / 2;
    kickWorld.ball.y = 280;
    striker.x = WORLD_W / 2 + 12; // deslocado lateralmente para raspão
    striker.y = 325;
    applyButtonShot(kickWorld, striker.id, 0, -680, false);

    let maxAbsSpin = 0;
    for (let s = 0; s < 120; s += 1) {
      stepSoccerPhysics(kickWorld, FIXED_DT, true);
      maxAbsSpin = Math.max(maxAbsSpin, Math.abs(kickWorld.ball.spin ?? 0));
    }
    expect(maxAbsSpin).toBeGreaterThan(0.2);

    // Com Bola Curva desativada, raspão não aplica spin/efeito Magnus
    const flatWorld = createInitialSoccerWorld(getTeamById('bra'), getTeamById('ger'), 'normal', 'bottom');
    const flatStriker = flatWorld.buttons[2];
    flatWorld.ball.x = WORLD_W / 2;
    flatWorld.ball.y = 280;
    flatStriker.x = WORLD_W / 2 + 12;
    flatStriker.y = 325;
    applyButtonShot(flatWorld, flatStriker.id, 0, -680, false);

    let maxFlatSpin = 0;
    for (let s = 0; s < 120; s += 1) {
      stepSoccerPhysics(flatWorld, FIXED_DT, false);
      maxFlatSpin = Math.max(maxFlatSpin, Math.abs(flatWorld.ball.spin ?? 0));
    }
    expect(maxFlatSpin).toBe(0);
  });

  it('Modo Assistente simula ricochete na parede e trajetória da bola após contato', () => {
    const world = createInitialSoccerWorld(getTeamById('fra'), getTeamById('ita'), 'easy', 'bottom');
    const btn = world.buttons[1];
    btn.x = FIELD_LEFT + 32;
    btn.y = 320;
    // Chute na diagonal esquerda para ricochetear na parede lateral
    const previewWall = simulateAimPreview(world, btn.id, -520, -240);
    expect(previewWall.buttonPath.length).toBeGreaterThan(2);
    const hitLeftWall = previewWall.buttonPath.some((p) => p.x <= FIELD_LEFT + btn.radius + 1.5);
    expect(hitLeftWall).toBe(true);

    // Chute mirando na bola gera trajetória da bola
    world.ball.x = 180;
    world.ball.y = 280;
    btn.x = 180;
    btn.y = 330;
    const previewBall = simulateAimPreview(world, btn.id, 0, -620);
    expect(previewBall.hitBallPoint).not.toBeNull();
    expect(previewBall.ballPath.length).toBeGreaterThan(1);
  });

  it('fornece 4 formações táticas para 3, 4 e 5 jogadores e posiciona conforme escolha', () => {
    for (const count of [3, 4, 5]) {
      const options = getFormationsForPlayerCount(count);
      expect(options.length).toBe(4);
      for (const opt of options) {
        expect(opt.coords.length).toBe(count);
      }
    }

    const chosen5 = getFormationsForPlayerCount(5)[2]; // f5-wall
    const world5 = createInitialSoccerWorld(
      getTeamById('bra'),
      getTeamById('ger'),
      'extraHard',
      'bottom',
      chosen5.id,
    );
    const bottomBtns = world5.buttons.filter((b) => b.side === 'bottom');
    expect(bottomBtns.map((b) => ({ x: b.x, y: b.y }))).toEqual(chosen5.coords);
  });

  it('IA calcula vetor finito dentro do limite nas 4 dificuldades (3 a 5 jogadores)', () => {
    for (const diff of ['easy', 'normal', 'hard', 'extraHard'] as const) {
      const world = createInitialSoccerWorld(getTeamById('bra'), getTeamById('esp'), diff, 'top');
      const shot = computeAiShot(world, diff, 8);
      expect(shot.buttonId.startsWith('t-')).toBe(true);
      expect(Number.isFinite(shot.vx)).toBe(true);
      expect(Number.isFinite(shot.vy)).toBe(true);
      expect(Math.hypot(shot.vx, shot.vy)).toBeLessThanOrEqual(MAX_SHOT_SPEED + 1e-6);
    }
  });

  it('Campeonato contabiliza os 9 rivais vencidos, concede bônus escalonado e inicia nova temporada', () => {
    useGameStore.getState().resetProgress();
    const rivals = NATIONAL_TEAMS.filter((t) => t.id !== 'bra');
    expect(rivals.length).toBe(9);

    for (let i = 0; i < 8; i += 1) {
      const nextOpp = getNextChampionshipOpponent('bra', rivals.slice(0, i).map((r) => r.id));
      expect(nextOpp.id).toBe(rivals[i].id);
      const res = useGameStore.getState().recordSoccerChampionshipWin('bra', 'hard', rivals[i].id);
      expect(res.completedSeason).toBe(false);
      expect(res.defeatedCount).toBe(i + 1);
    }

    const finalRes = useGameStore
      .getState()
      .recordSoccerChampionshipWin('bra', 'hard', rivals[8].id);
    expect(finalRes.completedSeason).toBe(true);
    expect(finalRes.bonusStars).toBe(SOCCER_CHAMPIONSHIP_BONUS.hard);
    expect(finalRes.newSeason).toBe(2);
    expect(finalRes.titlesWon).toBe(1);
    expect(useGameStore.getState().bonusStars).toBe(SOCCER_CHAMPIONSHIP_BONUS.hard);
  });

  it('usa 50 nomes fictícios únicos e nenhum nome real protegido de atletas', () => {
    const normalize = (v: string) =>
      v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    const protectedNames = [
      'Pelé', 'Ronaldo', 'Maradona', 'Zidane', 'Neuer', 'Beckenbauer', 'Rooney', 'Gerrard', 'Buffon',
      'Iniesta', 'Xavi', 'Maldini', "Eto'o", 'Donovan', 'Nakata', 'Zico', 'Cafu', 'Taffarel',
      'Batistuta', 'Riquelme', 'Zanetti', 'Fillol', 'Matthäus', 'Klose', 'Müller', 'Banks', 'Moore',
      'Charlton', 'Henry', 'Platini', 'Barthez', 'Thuram', 'Howard', 'Dempsey', 'Lalas', 'Reyna',
      'Milla', "N'Kono", 'Song', 'Mboma', 'Nakamura', 'Honda', 'Kawaguchi', 'Nagatomo', 'Casillas',
      'Puyol', 'Villa', 'Pirlo', 'Baggio', 'Del Piero', 'Totti', 'Mbappé', 'Pulisic',
    ].map(normalize);

    const names = NATIONAL_TEAMS.flatMap((t) => t.players.map((p) => p.name));
    expect(names.length).toBe(50);
    for (const name of names) {
      expect(name.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(names.map(normalize)).size).toBe(50);
    for (const name of names) {
      const flat = normalize(name);
      for (const banned of protectedNames) {
        expect(flat.includes(banned), `"${name}" contém nome protegido "${banned}"`).toBe(false);
      }
    }
  });
});
