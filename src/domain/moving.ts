// Platforms that move (ADR 0017): the moving platform (`mover`) and the platform that falls
// (`faller`), stepped at the fixed physics step with no Arcade body. Landing and riding are
// decided here, like the stomp; the scene only applies the result to the player's body.
import { PHYSICS_FPS } from "./physics.ts";
import { TILE_SIZE } from "./tmj.ts";

/** Speed of the moving platform, px/s (ADR 0017: the walker's). */
export const MOVER_SPEED = 40;
/** Steps the moving platform waits at each end. */
export const MOVER_PAUSE_STEPS = 30;
/** Steps a stepped-on falling platform waits before it falls. */
export const FALLER_WAIT_STEPS = 30;
/** Steps from the start of the fall until the falling platform is back in place. */
export const FALLER_RETURN_STEPS = 180;
/** Speed of the fall, only drawn, px/s. */
export const FALLER_FALL_SPEED = 300;

export interface MoverSpec {
  /** Left of the platform at the left end of its track (the spawn's cell), px. */
  left: number;
  /** Cells it travels to the right. */
  travel: number;
}

/** Steps to cross the track once, at `MOVER_SPEED`. */
function crossingSteps(travel: number): number {
  return (travel * TILE_SIZE * PHYSICS_FPS) / MOVER_SPEED;
}

/** Steps of a full cycle: wait, go right, wait, come back. */
export function moverPeriod(travel: number): number {
  return 2 * (MOVER_PAUSE_STEPS + crossingSteps(travel));
}

/**
 * Left of the moving platform `steps` steps after the start of the attempt, px: still at the
 * left end, going right, still at the right end, coming back (ADR 0017).
 */
export function moverX(spec: MoverSpec, steps: number): number {
  const crossing = crossingSteps(spec.travel);
  const span = spec.travel * TILE_SIZE;
  const t = steps % moverPeriod(spec.travel);
  const perStep = MOVER_SPEED / PHYSICS_FPS;
  if (t <= MOVER_PAUSE_STEPS) return spec.left;
  if (t <= MOVER_PAUSE_STEPS + crossing) return spec.left + (t - MOVER_PAUSE_STEPS) * perStep;
  if (t <= 2 * MOVER_PAUSE_STEPS + crossing) return spec.left + span;
  return spec.left + span - (t - 2 * MOVER_PAUSE_STEPS - crossing) * perStep;
}

/**
 * The falling platform: in place, shaking (still solid) for `FALLER_WAIT_STEPS`, then
 * falling (not solid) until `FALLER_RETURN_STEPS` after the start of the fall.
 */
export type FallerState =
  | { kind: "idle" }
  | { kind: "shaking"; steps: number }
  | { kind: "falling"; steps: number };

export const FALLER_IDLE: FallerState = { kind: "idle" };

/**
 * The player landed on the falling platform in this step: in place, it starts to shake. Landing
 * again while it shakes changes nothing (standing on it lands every step).
 */
export function fallerLanded(state: FallerState): FallerState {
  return state.kind === "idle" ? { kind: "shaking", steps: 0 } : state;
}

/** One step of a falling platform, at the start of the step (ADR 0017, order of the step). */
export function fallerStep(state: FallerState): FallerState {
  switch (state.kind) {
    case "idle":
      return state;
    case "shaking":
      return state.steps + 1 >= FALLER_WAIT_STEPS
        ? { kind: "falling", steps: 0 }
        : { kind: "shaking", steps: state.steps + 1 };
    case "falling":
      return state.steps + 1 >= FALLER_RETURN_STEPS
        ? FALLER_IDLE
        : { kind: "falling", steps: state.steps + 1 };
  }
}

/** A falling platform is ground in place and while it shakes, never while it falls. */
export function fallerSolid(state: FallerState): boolean {
  return state.kind !== "falling";
}

/** How far below its place the falling platform is drawn, px. */
export function fallerDrop(state: FallerState): number {
  return state.kind === "falling" ? (state.steps * FALLER_FALL_SPEED) / PHYSICS_FPS : 0;
}

/** Sideways shake while waiting, px: 1 px one way and the other, every 2 steps. */
export function fallerShake(state: FallerState, reduceEffects: boolean): number {
  if (state.kind !== "shaking" || reduceEffects) return 0;
  return Math.floor(state.steps / 2) % 2 === 0 ? 1 : -1;
}

/** A platform the player may land on this step, in world px. */
export interface PlatformBox {
  left: number;
  right: number;
  top: number;
  /** How far it moved sideways in this step, px (0 for a falling platform). */
  dx: number;
  /** False while a falling platform falls. */
  solid: boolean;
}

export interface RideInput {
  /** Bottom of the player's body at the end of the step before, px. */
  prevBottom: number;
  left: number;
  right: number;
  /** Bottom of the body after this step's motion, px. */
  bottom: number;
  /** Vertical speed of the body, px/s, positive downwards. */
  vy: number;
  /** Standing on the terrain after this step's collisions. */
  onTerrain: boolean;
}

/** Where the player stands after landing; filled by `ride`. */
export interface Ride {
  /** Index of the platform landed on. */
  landedOn: number;
  /** Bottom the body must have: the platform's top, or unchanged on the terrain. */
  feetY: number;
  /** Sideways move to add to the body: the platform's, 0 on the terrain. */
  carryDx: number;
}

/** Overlap in px that counts as landing across (ADR 0017). */
const MIN_OVERLAP = 1;

/**
 * Landing and riding of ADR 0017: lands whoever goes down or stands (`vy ≥ 0`), had the feet
 * on the top or above it in the step before, has them on it or below now and crosses the
 * platform by 1 px or more. Of several, the highest top wins. On the terrain, the terrain
 * wins: no ride, but the landing still counts (a falling platform starts to wait). Writes into
 * `out` (no allocation per step) and returns whether there was a landing.
 */
export function ride(input: RideInput, platforms: readonly PlatformBox[], out: Ride): boolean {
  if (input.vy < 0) return false;
  let found = -1;
  for (let i = 0; i < platforms.length; i += 1) {
    const p = platforms[i] as PlatformBox; // i < length
    if (!p.solid || input.prevBottom > p.top || input.bottom < p.top) continue;
    const overlap = Math.min(input.right, p.right) - Math.max(input.left, p.left);
    if (overlap < MIN_OVERLAP) continue;
    if (found < 0 || p.top < (platforms[found] as PlatformBox).top) found = i;
  }
  if (found < 0) return false;
  const platform = platforms[found] as PlatformBox; // found ≥ 0
  out.landedOn = found;
  out.feetY = input.onTerrain ? input.bottom : platform.top;
  out.carryDx = input.onTerrain ? 0 : platform.dx;
  return true;
}
