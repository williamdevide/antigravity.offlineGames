import { describe, expect, it } from 'vitest';
import {
  AIR_SHADOW_Y,
  CORNER_ZONE,
  HOUSE_BOUNDS,
  HOUSE_PROPS,
  SOFA_SEAT_ZONE,
  clampAirDragPos,
  clampFloorPos,
  computeDepthZIndex,
  computePerspectiveScale,
  findPropRecipient,
  getPropInteraction,
  resolveDropTarget,
  resolveWalkTarget,
  separateActors,
} from '../../utils/housePhysics';

describe('housePhysics — piso 2.5D', () => {
  it('clampFloorPos mantém os pés dentro do piso real', () => {
    expect(clampFloorPos({ x: 0, y: 10 })).toEqual({ x: 10, y: 71 });
    expect(clampFloorPos({ x: 150, y: 120 })).toEqual({ x: 90, y: 95 });
    expect(clampFloorPos({ x: 40, y: 80 })).toEqual({ x: 40, y: 80 });
    expect(clampFloorPos({ x: Number.NaN, y: Number.NaN })).toEqual({ x: 50, y: 95 });
  });

  it('clampAirDragPos permite levantar e calcula altura para a sombra', () => {
    expect(clampAirDragPos(50, 40)).toEqual({ x: 50, y: 40, airHeight: 31 });
    expect(clampAirDragPos(50, 0).y).toBe(HOUSE_BOUNDS.airMinY);
    expect(clampAirDragPos(50, 80).airHeight).toBe(0);
    expect(clampAirDragPos(200, 200)).toMatchObject({ x: 90, y: 95, airHeight: 0 });
  });

  it('computePerspectiveScale interpola de 0.88 a 1.06', () => {
    expect(computePerspectiveScale(71)).toBeCloseTo(0.88, 5);
    expect(computePerspectiveScale(95)).toBeCloseTo(1.06, 5);
    expect(computePerspectiveScale(83)).toBeCloseTo(0.97, 5);
    expect(computePerspectiveScale(10)).toBeCloseTo(0.88, 5);
  });

  it('computeDepthZIndex ordena em profundidade em relação ao sofá (z=735)', () => {
    const sofaZ = 735;
    expect(computeDepthZIndex(77)).toBeGreaterThan(sofaZ);
    expect(computeDepthZIndex(73)).toBeLessThan(sofaZ);
    expect(computeDepthZIndex(80, 5)).toBe(805);
  });
});

describe('housePhysics — queda, sofá e colisão', () => {
  it('solta dentro da zona do sofá e senta quando equipado', () => {
    const t = resolveDropTarget({ dropX: 20, dropY: 40, hasSofa: false });
    expect(t.pose).toBe('standing');
    const s = resolveDropTarget({ dropX: 20, dropY: 60, hasSofa: true });
    expect(s).toEqual({
      x: SOFA_SEAT_ZONE.seatX,
      y: SOFA_SEAT_ZONE.seatY,
      pose: 'sitting',
      fellFromHeight: 14,
      interacted: 'sofa',
    });
  });

  it('projeta no piso e calcula altura da queda', () => {
    const t = resolveDropTarget({ dropX: 60, dropY: 30, hasSofa: true });
    expect(t).toMatchObject({ x: 60, y: 71, pose: 'standing', fellFromHeight: 41, interacted: null });
    const ground = resolveDropTarget({ dropX: 60, dropY: 88, hasSofa: false });
    expect(ground).toMatchObject({ y: 88, fellFromHeight: 0 });
  });

  it('detecta o cantinho', () => {
    const t = resolveDropTarget({ dropX: 84, dropY: 80, hasSofa: false });
    expect(t.interacted).toBe('corner');
    expect(CORNER_ZONE.minX).toBeLessThan(t.x);
  });

  it('separa atores sobrepostos sem sair do piso', () => {
    const other = { x: 50, y: 85 };
    const near = resolveDropTarget({ dropX: 52, dropY: 85, hasSofa: false, otherActorPos: other });
    expect(Math.hypot(near.x - other.x, near.y - other.y)).toBeGreaterThanOrEqual(10.9);
    expect(near.x).toBeGreaterThanOrEqual(10);
    expect(near.y).toBeGreaterThanOrEqual(71);
    expect(near.y).toBeLessThanOrEqual(95);

    const edge = separateActors({ x: 89, y: 94 }, { x: 90, y: 95 });
    expect(Math.hypot(edge.x - 90, edge.y - 95)).toBeGreaterThanOrEqual(10.9);
    expect(edge.x).toBeLessThanOrEqual(90);

    const exact = separateActors({ x: 30, y: 80 }, { x: 30, y: 80 });
    expect(Math.hypot(exact.x - 30, exact.y - 80)).toBeGreaterThanOrEqual(10.9);

    expect(separateActors({ x: 20, y: 80 }, { x: 70, y: 80 })).toEqual({ x: 20, y: 80 });
  });

  it('toque na parede projeta na linha do rodapé (y=71)', () => {
    expect(resolveWalkTarget({ x: 45, y: 20 })).toEqual({ x: 45, y: 71 });
    expect(resolveWalkTarget({ x: 99, y: 99 })).toEqual({ x: 90, y: 95 });
  });

  it('AIR_SHADOW_Y fica no piso', () => {
    expect(AIR_SHADOW_Y).toBeGreaterThanOrEqual(HOUSE_BOUNDS.floorMinY);
  });
});

describe('housePhysics — objetos interativos', () => {
  it('define 3 objetos com posição inicial dentro do piso', () => {
    expect(HOUSE_PROPS.map((p) => p.id)).toEqual(['gamepad', 'ball', 'treat']);
    for (const p of HOUSE_PROPS) {
      expect(clampFloorPos(p.initial)).toEqual(p.initial);
      expect(p.emoji.length).toBeGreaterThan(0);
    }
  });

  it('findPropRecipient entrega ao ator mais próximo dentro de 13%', () => {
    const avatar = { x: 30, y: 85 };
    const pet = { x: 60, y: 85 };
    expect(findPropRecipient({ x: 35, y: 85 }, avatar, pet)).toBe('avatar');
    expect(findPropRecipient({ x: 55, y: 85 }, avatar, pet)).toBe('pet');
    expect(findPropRecipient({ x: 45, y: 72 }, avatar, pet)).toBeNull();
    expect(findPropRecipient({ x: 45, y: 85 }, avatar, null)).toBeNull();
    expect(findPropRecipient({ x: 43, y: 85 }, avatar, null)).toBe('avatar');
  });

  it('petisco no Pet vira coração e é consumido', () => {
    const i = getPropInteraction('treat', 'pet');
    expect(i.reactionEmoji).toBe('❤️');
    expect(i.consume).toBe(true);
    expect(getPropInteraction('gamepad', 'avatar').consume).toBe(false);
  });
});
