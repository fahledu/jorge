// What moves in a level (ADR 0017): the moving platform (`mover`), the platform that falls
// (`faller`) and the two moving spikes further below, stepped at the fixed physics step with
// no Arcade body. Landing, riding and the hurting boxes are decided here; the scene only
// applies the result to the player's body.
import type { Cell, Rect } from "./geometry.ts";
import { GRAVITY, MAX_FALL_SPEED, PHYSICS_FPS } from "./physics.ts";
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

// Spikes that move (ADR 0017): the spike that goes up and down (`spike-timed`) and the spike
// that falls from the ceiling of a passage (`spike-drop`). Both hurt like the fixed spike; the
// scene puts their boxes with the fixed spikes in the hazard contact of the step.

/** Steps of each part of the `spike-timed` cycle: up, going down, down, going up. */
export const TIMED_SPIKE_STEPS = { raised: 90, lowering: 12, lowered: 72, rising: 6 } as const;
/** Steps of a full cycle (3 s). */
export const TIMED_SPIKE_PERIOD =
  TIMED_SPIKE_STEPS.raised +
  TIMED_SPIKE_STEPS.lowering +
  TIMED_SPIKE_STEPS.lowered +
  TIMED_SPIKE_STEPS.rising;
/** Steps a `phase` shifts the cycle by: a quarter of the period. */
export const TIMED_SPIKE_PHASE_STEPS = TIMED_SPIKE_PERIOD / 4;
/** Last steps of the lowered part that show the tip, as a warning. */
export const TIMED_SPIKE_WARNING_STEPS = 24;
/** Height of a spike when up, px (the hurting part of the fixed spike). */
export const SPIKE_HEIGHT = 9;
/** Height of the tip of the warning, px; a spike this high or lower does not hurt. */
export const SPIKE_TIP = 2;

export type TimedSpikeState = "raised" | "lowering" | "lowered" | "rising";

export interface TimedSpike {
  state: TimedSpikeState;
  /** Height shown above the bottom of the cell, whole px. */
  visiblePx: number;
  /** Only above the tip (ADR 0017): the warning alone does not hurt. */
  hurts: boolean;
}

/**
 * The `spike-timed` with `phase` at step `steps` of the attempt: the cycle counts from the
 * start of the attempt, shifted by `phase` quarters (ADR 0017). Writes into `out`.
 */
export function spikeAt(phase: number, steps: number, out: TimedSpike): TimedSpike {
  const { raised, lowering, lowered, rising } = TIMED_SPIKE_STEPS;
  const t = (steps + TIMED_SPIKE_PHASE_STEPS * phase) % TIMED_SPIKE_PERIOD;
  const down = raised + lowering;
  if (t < raised) {
    out.state = "raised";
    out.visiblePx = SPIKE_HEIGHT;
  } else if (t < down) {
    out.state = "lowering";
    out.visiblePx = Math.round((SPIKE_HEIGHT * (down - 1 - t)) / lowering);
  } else if (t < down + lowered) {
    out.state = "lowered";
    out.visiblePx = t >= down + lowered - TIMED_SPIKE_WARNING_STEPS ? SPIKE_TIP : 0;
  } else {
    const i = t - down - lowered;
    out.state = "rising";
    out.visiblePx = SPIKE_TIP + Math.round(((SPIKE_HEIGHT - SPIKE_TIP) * (i + 1)) / rising);
  }
  out.hurts = out.visiblePx > SPIKE_TIP;
  return out;
}

/**
 * Hurting part of a `spike-timed` with `visiblePx` shown: the box of the fixed spike cut to
 * that height from the bottom of the cell. Writes into `out`.
 */
export function timedSpikeBox(cell: Cell, visiblePx: number, out: Rect): Rect {
  const left = cell.col * TILE_SIZE;
  const bottom = (cell.row + 1) * TILE_SIZE;
  out.left = left + 2;
  out.right = left + TILE_SIZE - 2;
  out.bottom = bottom;
  out.top = bottom - visiblePx;
  return out;
}

/** Steps a triggered `spike-drop` shakes before it falls. */
export const DROP_WAIT_STEPS = 30;
/** Steps from when it hits the floor until it is back on the ceiling. */
export const DROP_RETURN_STEPS = 180;
/** How far a shaking `spike-drop` comes down with reduced effects, px (ADR 0009). */
export const DROP_REDUCED_SHIFT = 2;

/** A `spike-drop` of a level: its cell and the row of the floor below it. */
export interface DropSpec {
  col: number;
  row: number;
  floorRow: number;
}

/**
 * On the ceiling, shaking, falling or gone; one object per spike, changed in place by
 * `dropStep` (no allocation per step). `steps` counts the steps in `shaking` and `gone`;
 * `y` (px below its place) and `vy` (px/s) are the fall.
 */
export interface DropState {
  kind: "armed" | "shaking" | "falling" | "gone";
  steps: number;
  y: number;
  vy: number;
}

/** A new `spike-drop` state, on the ceiling. */
export function dropArmed(): DropState {
  return { kind: "armed", steps: 0, y: 0, vy: 0 };
}

function enter(state: DropState, kind: DropState["kind"]): DropState {
  state.kind = kind;
  state.steps = 0;
  state.y = 0;
  state.vy = 0;
  return state;
}

/** Px from the bottom of the box of a `spike-drop` on the ceiling to the top of its floor. */
export function dropDistance(spec: DropSpec): number {
  return spec.floorRow * TILE_SIZE - (spec.row * TILE_SIZE + SPIKE_HEIGHT);
}

/**
 * One step of a `spike-drop`, at the start of the step: armed and triggered, it starts to
 * shake; then it falls with the player's gravity, vanishes when it hits the floor and is back
 * on the ceiling `DROP_RETURN_STEPS` later. The trigger changes nothing out of `armed`.
 * Changes `state` in place and returns it.
 */
export function dropStep(spec: DropSpec, state: DropState, triggered: boolean): DropState {
  switch (state.kind) {
    case "armed":
      return triggered ? enter(state, "shaking") : state;
    case "shaking":
      state.steps += 1;
      return state.steps >= DROP_WAIT_STEPS ? enter(state, "falling") : state;
    case "falling":
      state.vy = Math.min(state.vy + GRAVITY / PHYSICS_FPS, MAX_FALL_SPEED);
      state.y += state.vy / PHYSICS_FPS;
      return state.y >= dropDistance(spec) ? enter(state, "gone") : state;
    case "gone":
      state.steps += 1;
      return state.steps >= DROP_RETURN_STEPS ? enter(state, "armed") : state;
  }
}

/**
 * Whether the player's body sets off a `spike-drop` (ADR 0017): it crosses the columns `c − 1`
 * to `c + 1` and is in the passage, below the cell of the spike and above the floor. Whoever
 * walks on the block above does not.
 */
export function dropTriggered(spec: DropSpec, body: Rect): boolean {
  return (
    body.left < (spec.col + 2) * TILE_SIZE &&
    body.right > (spec.col - 1) * TILE_SIZE &&
    body.bottom > (spec.row + 1) * TILE_SIZE &&
    body.top < spec.floorRow * TILE_SIZE
  );
}

/**
 * Hurting part of a `spike-drop`: the box of the fixed spike upside down (9 px at the top of
 * the cell, 2 px in from each side), following the fall; false when gone. Writes into `out`.
 */
export function dropBox(spec: DropSpec, state: DropState, out: Rect): boolean {
  if (state.kind === "gone") return false;
  const left = spec.col * TILE_SIZE;
  const top = spec.row * TILE_SIZE + (state.kind === "falling" ? state.y : 0);
  out.left = left + 2;
  out.right = left + TILE_SIZE - 2;
  out.top = top;
  out.bottom = top + SPIKE_HEIGHT;
  return true;
}

/**
 * Where a `spike-drop` is drawn, from its cell: shaking 1 px each way every 2 steps, or with
 * reduced effects 2 px down and still (ADR 0009); falling, `y` down. Writes into `out`.
 */
export function dropOffset(
  state: DropState,
  reduceEffects: boolean,
  out: { x: number; y: number },
): { x: number; y: number } {
  out.x = 0;
  out.y = 0;
  if (state.kind === "shaking") {
    if (reduceEffects) out.y = DROP_REDUCED_SHIFT;
    else out.x = Math.floor(state.steps / 2) % 2 === 0 ? 1 : -1;
  } else if (state.kind === "falling") out.y = state.y;
  return out;
}

// Fireball of plan 1h4b (ADR 0017): it jumps up out of a lava pit and back, on a fixed cycle
// counted from the start of the attempt, and hurts like a spike. A closed formula per step.

/** Steps of each part of the fireball's cycle: hidden in the lava, rising, falling. */
export const FIREBALL_STEPS = { hidden: 168, rising: 36, falling: 36 } as const;
/** Steps of a full cycle (4 s). */
export const FIREBALL_PERIOD =
  FIREBALL_STEPS.hidden + FIREBALL_STEPS.rising + FIREBALL_STEPS.falling;
/** Steps a `phase` shifts the cycle by: a quarter of the period. */
export const FIREBALL_PHASE_STEPS = FIREBALL_PERIOD / 4;
/** Highest the fireball goes above the lava surface, px (7 tiles). */
export const FIREBALL_RISE_PX = 126;
/**
 * Hurting box of the fireball, px: the opaque part of its sprite less 1 px each side (the
 * flame is 10×11, centred in its 18×18 frame from row 3). `top` is below the top of the flame.
 */
export const FIREBALL_BOX = { inset: 5, width: 8, top: 1, height: 9 } as const;
/** Rows of the frame above the top of the flame. */
export const FIREBALL_FRAME_TOP = 3;

export type FireballState = "hidden" | "rising" | "falling";

export interface Fireball {
  state: FireballState;
  /** Px the top of the flame is above the lava surface; 0 when hidden. */
  risePx: number;
  hurts: boolean;
}

/** The fireball with `phase` at step `steps` of the attempt (ADR 0017). Writes into `out`. */
export function fireballAt(phase: number, steps: number, out: Fireball): Fireball {
  const { hidden, rising, falling } = FIREBALL_STEPS;
  const t = (steps + FIREBALL_PHASE_STEPS * phase) % FIREBALL_PERIOD;
  if (t < hidden) {
    out.state = "hidden";
    out.risePx = 0;
  } else if (t < hidden + rising) {
    const i = t - hidden + 1;
    out.state = "rising";
    out.risePx = Math.round(FIREBALL_RISE_PX * (1 - (1 - i / rising) ** 2));
  } else {
    const j = t - hidden - rising;
    out.state = "falling";
    out.risePx = Math.round(FIREBALL_RISE_PX * (1 - (j / falling) ** 2));
  }
  out.hurts = out.state !== "hidden";
  return out;
}

/**
 * Hurting box of a fireball spawned in `cell` (over the lava surface on the row below) with
 * the top of its flame `risePx` above that surface. Writes into `out`.
 */
export function fireballBox(cell: Cell, risePx: number, out: Rect): Rect {
  const surface = (cell.row + 1) * TILE_SIZE;
  out.left = cell.col * TILE_SIZE + FIREBALL_BOX.inset;
  out.right = out.left + FIREBALL_BOX.width;
  out.top = surface - risePx + FIREBALL_BOX.top;
  out.bottom = out.top + FIREBALL_BOX.height;
  return out;
}
