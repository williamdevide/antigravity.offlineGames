/**
 * Motor puro de física 2.5D da "Minha Casa" (estilo Toca Boca World).
 * Sem dependências de React/DOM: todas as coordenadas são porcentagens do palco (0-100).
 * O piso real ocupa y ∈ [71, 95]; a parede termina antes disso — os pés nunca flutuam nela.
 */

export interface Point {
  x: number;
  y: number;
}

export const HOUSE_BOUNDS = {
  minX: 10,
  maxX: 90,
  floorMinY: 71,
  floorMaxY: 95,
  airMinY: 18,
} as const;

/** Zona do assento do sofá (ativa somente quando o sofá está equipado). */
export const SOFA_SEAT_ZONE = {
  minX: 8,
  maxX: 34,
  minY: 56,
  maxY: 82,
  seatX: 21,
  seatY: 74,
} as const;

/** Cantinho arcade/planta junto à parede direita. */
export const CORNER_ZONE = { minX: 74, maxX: 94, minY: 56, maxY: 86 } as const;

/** Linha Y (em %) onde a sombra projetada aparece enquanto o ator está no ar. */
export const AIR_SHADOW_Y = 74;

/** Distância mínima (em %) entre dois atores no piso. */
export const ACTOR_MIN_DISTANCE = 11;

/** Distância máxima (em %) para entregar um objeto a um ator. */
export const PROP_HANDOFF_DISTANCE = 13;

export type HousePose = 'standing' | 'sitting' | 'pickedUp';
export type HouseActorId = 'avatar' | 'pet';
export type HousePropId = 'gamepad' | 'ball' | 'treat';
export type DropInteraction = 'sofa' | 'corner' | null;

export interface DropTarget extends Point {
  pose: HousePose;
  fellFromHeight: number;
  interacted: DropInteraction;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const round1 = (value: number): number => Math.round(value * 10) / 10;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** Restringe ao piso: x ∈ [10, 90], y ∈ [71, 95]. */
export function clampFloorPos(pos: Point): Point {
  return {
    x: clamp(finiteOr(pos.x, 50), HOUSE_BOUNDS.minX, HOUSE_BOUNDS.maxX),
    y: clamp(finiteOr(pos.y, HOUSE_BOUNDS.floorMaxY), HOUSE_BOUNDS.floorMinY, HOUSE_BOUNDS.floorMaxY),
  };
}

/** Posição durante o arrasto no ar (y ∈ [18, 95]) e altura acima do piso (para a sombra). */
export function clampAirDragPos(x: number, y: number): Point & { airHeight: number } {
  const cx = clamp(finiteOr(x, 50), HOUSE_BOUNDS.minX, HOUSE_BOUNDS.maxX);
  const cy = clamp(finiteOr(y, HOUSE_BOUNDS.floorMaxY), HOUSE_BOUNDS.airMinY, HOUSE_BOUNDS.floorMaxY);
  return { x: cx, y: cy, airHeight: Math.max(0, HOUSE_BOUNDS.floorMinY - cy) };
}

/** Escala de perspectiva: 0.88 no fundo do piso (y=71) → 1.06 na frente (y=95). */
export function computePerspectiveScale(y: number): number {
  const t =
    (clamp(finiteOr(y, HOUSE_BOUNDS.floorMaxY), HOUSE_BOUNDS.floorMinY, HOUSE_BOUNDS.floorMaxY) -
      HOUSE_BOUNDS.floorMinY) /
    (HOUSE_BOUNDS.floorMaxY - HOUSE_BOUNDS.floorMinY);
  return 0.88 + t * (1.06 - 0.88);
}

/** Y-sorting real: quanto maior o y dos pés, mais à frente. */
export function computeDepthZIndex(y: number, layerBoost = 0): number {
  return Math.round(finiteOr(y, 0) * 10) + layerBoost;
}

/** Afasta suavemente `moving` de `stationary` se estiverem a menos de `minDist` (sem sair do piso). */
export function separateActors(moving: Point, stationary: Point, minDist = ACTOR_MIN_DISTANCE): Point {
  const start = clampFloorPos(moving);
  const dx = start.x - stationary.x;
  const dy = start.y - stationary.y;
  if (Math.hypot(dx, dy) >= minDist) return start;

  const len = Math.hypot(dx, dy);
  const ux = len > 0.001 ? dx / len : stationary.x > 50 ? -1 : 1;
  const uy = len > 0.001 ? dy / len : 0;

  const candidates: Point[] = [
    { x: stationary.x + ux * minDist, y: stationary.y + uy * minDist },
    { x: stationary.x + minDist, y: start.y },
    { x: stationary.x - minDist, y: start.y },
    { x: start.x, y: stationary.y + minDist },
    { x: start.x, y: stationary.y - minDist },
  ];

  let best = start;
  let bestDist = Math.hypot(dx, dy);
  for (const candidate of candidates) {
    const clamped = clampFloorPos(candidate);
    const d = Math.hypot(clamped.x - stationary.x, clamped.y - stationary.y);
    if (d >= minDist - 0.01) return { x: round1(clamped.x), y: round1(clamped.y) };
    if (d > bestDist) {
      best = clamped;
      bestDist = d;
    }
  }
  return { x: round1(best.x), y: round1(best.y) };
}

function insideZone(
  x: number,
  y: number,
  zone: { minX: number; maxX: number; minY: number; maxY: number },
): boolean {
  return x >= zone.minX && x <= zone.maxX && y >= zone.minY && y <= zone.maxY;
}

export interface ResolveDropInput {
  dropX: number;
  dropY: number;
  hasSofa: boolean;
  otherActorPos?: Point | null;
}

/** Decide onde o ator cai ao ser solto: assento do sofá ou piso (com colisão suave). */
export function resolveDropTarget({
  dropX,
  dropY,
  hasSofa,
  otherActorPos,
}: ResolveDropInput): DropTarget {
  if (hasSofa && insideZone(dropX, dropY, SOFA_SEAT_ZONE)) {
    return {
      x: SOFA_SEAT_ZONE.seatX,
      y: SOFA_SEAT_ZONE.seatY,
      pose: 'sitting',
      fellFromHeight: Math.max(0, SOFA_SEAT_ZONE.seatY - dropY),
      interacted: 'sofa',
    };
  }

  const dropInsideCorner = insideZone(dropX, dropY, CORNER_ZONE);
  const floorPoint = clampFloorPos({ x: dropX, y: Math.max(HOUSE_BOUNDS.floorMinY, dropY) });
  const resolved = otherActorPos ? separateActors(floorPoint, otherActorPos) : floorPoint;
  return {
    x: round1(resolved.x),
    y: round1(resolved.y),
    pose: 'standing',
    fellFromHeight: Math.max(0, HOUSE_BOUNDS.floorMinY - dropY),
    interacted: dropInsideCorner ? 'corner' : null,
  };
}

/** Destino de caminhada por toque: parede projeta na linha do rodapé; respeita colisão suave. */
export function resolveWalkTarget(tap: Point, otherActorPos?: Point | null): Point {
  const floorPoint = clampFloorPos({ x: tap.x, y: Math.max(HOUSE_BOUNDS.floorMinY, tap.y) });
  const resolved = otherActorPos ? separateActors(floorPoint, otherActorPos) : floorPoint;
  return { x: round1(resolved.x), y: round1(resolved.y) };
}

/* ------------------------------ Objetos interativos ------------------------------ */

export interface HousePropDef {
  id: HousePropId;
  label: string;
  emoji: string;
  initial: Point;
}

export const HOUSE_PROPS: readonly HousePropDef[] = [
  { id: 'gamepad', label: 'Controle Arcade', emoji: '🎮', initial: { x: 50, y: 78 } },
  { id: 'ball', label: 'Bola de Futebol', emoji: '⚽', initial: { x: 80, y: 92 } },
  { id: 'treat', label: 'Petisco', emoji: '🦴', initial: { x: 22, y: 91 } },
];

export function getHousePropDef(id: HousePropId): HousePropDef {
  return HOUSE_PROPS.find((p) => p.id === id) ?? HOUSE_PROPS[0];
}

/** Retorna quem recebe o objeto (o mais próximo dentro de 13%) ou null. */
export function findPropRecipient(
  propPos: Point,
  avatarPos: Point,
  petPos?: Point | null,
): HouseActorId | null {
  const dAvatar = Math.hypot(propPos.x - avatarPos.x, propPos.y - avatarPos.y);
  const dPet = petPos ? Math.hypot(propPos.x - petPos.x, propPos.y - petPos.y) : Infinity;
  const avatarNear = dAvatar <= PROP_HANDOFF_DISTANCE;
  const petNear = dPet <= PROP_HANDOFF_DISTANCE;
  if (avatarNear && petNear) return dPet < dAvatar ? 'pet' : 'avatar';
  if (avatarNear) return 'avatar';
  if (petNear) return 'pet';
  return null;
}

export interface PropInteraction {
  reactionEmoji: string;
  /** Emoji exibido na mão/boca do receptor. */
  heldEmoji: string;
  /** Petisco no Pet é comido (consumido) após a comemoração. */
  consume: boolean;
  message: string;
}

export function getPropInteraction(propId: HousePropId, recipient: HouseActorId): PropInteraction {
  const def = getHousePropDef(propId);
  if (propId === 'treat') {
    return recipient === 'pet'
      ? { reactionEmoji: '❤️', heldEmoji: def.emoji, consume: true, message: 'Nhac! O Pet adorou o petisco!' }
      : { reactionEmoji: '😋', heldEmoji: def.emoji, consume: false, message: 'O Avatar pegou o petisco!' };
  }
  if (propId === 'gamepad') {
    return {
      reactionEmoji: recipient === 'avatar' ? '🎵' : '⭐',
      heldEmoji: def.emoji,
      consume: false,
      message: recipient === 'avatar' ? 'Hora do arcade! Toque no personagem para soltar.' : 'O Pet curtiu o controle!',
    };
  }
  return {
    reactionEmoji: recipient === 'avatar' ? '⭐' : '💛',
    heldEmoji: def.emoji,
    consume: false,
    message: recipient === 'avatar' ? 'Bola na mão! Toque no personagem para soltar.' : 'O Pet quer brincar de bola!',
  };
}
