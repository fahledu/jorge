// Physics constants (ADR 0004) and the jump model the level validator uses (ADR 0013).
//
// What the simulation reproduces, checked in Phaser 3.90 (`physics/arcade/World.js` and
// `Body.js`), fixed step of 1/PHYSICS_FPS s:
//   1. Body.update: `vy += gravity × dt` (World.computeVelocity), then `y += vy × dt`
//      (semi-implicit Euler). The body's own velocity cap is left at Phaser's default,
//      because it clamps both directions and would cut the jump: the fall cap is applied
//      by `stepMovement` instead.
//   2. Colliders separate the body from the tiles (sets `blocked.down`).
//   3. WORLD_STEP is emitted: the scene runs `stepMovement`, whose `vx`/`vy` are used by
//      the next step's Body.update.

import { initialMovement, stepMovement } from "./movement.ts";
import { MAP_HEIGHT, TILE_SIZE } from "./tmj.ts";

/** Physics steps per second, whatever the monitor's refresh rate. */
export const PHYSICS_FPS = 60;
/** Duration of one physics step, in ms. */
export const STEP_MS = 1000 / PHYSICS_FPS;
/** Tolerance for times summed or counted down in steps of 1000/60 ms. */
export const EPSILON_MS = 1e-6;
/** Px/s². */
export const GRAVITY = 1000;
/** Horizontal speed, px/s, the same on the ground and in the air. */
export const RUN_SPEED = 110;
/** Upward speed at take-off, px/s. */
export const JUMP_SPEED = 410;
/** Releasing the jump while rising faster than this cuts the speed to it (variable jump). */
export const JUMP_CUT_SPEED = 200;
/** Fall speed cap, px/s: 6 px per step, under half a tile, so the body never tunnels. */
export const MAX_FALL_SPEED = 360;
/** A jump still works this long after walking off a ledge. */
export const COYOTE_MS = 100;
/** A jump pressed this long before landing happens on landing. */
export const JUMP_BUFFER_MS = 100;
/** Push away from a spike, px/s: sideways and upwards (plan 1d). */
export const KNOCKBACK_SPEED_X = 160;
export const KNOCKBACK_SPEED_Y = 250;
/** Control is locked this long after a push, so the push is not undone at once. */
export const KNOCKBACK_MS = 250;
/** Upward speed a spring gives, px/s (about 7 tiles high). */
export const SPRING_SPEED = 520;
/** Upward speed after stomping an enemy, px/s (about 2.5 tiles; plan 1e). */
export const STOMP_BOUNCE_SPEED = 300;
/** Player's collision box inside its 24×24 frame, flush with the bottom of the frame. */
export const PLAYER_BODY = { width: 14, height: 20, frameSize: 24 } as const;

export interface JumpOptions {
  /** Running right during the jump. */
  run: boolean;
  /** Steps the jump stays held, counting the take-off step; held to the end if omitted. */
  holdSteps?: number;
  /** Filled with the feet position after every step (x right, y down from the ground), px. */
  trace?: { x: number; y: number }[];
  /**
   * Highest the feet may go above the ground, px: a ceiling there stops the rise as the
   * engine does (vertical speed to 0, no bounce). No ceiling if omitted.
   */
  ceilingPx?: number;
}

export interface JumpResult {
  /** Highest point of the feet above the take-off ground, px. */
  maxRisePx: number;
  /** Horizontal distance covered while in the air, px. */
  airDistancePx: number;
  /** Steps in the air, from take-off until the feet are back at take-off height. */
  airSteps: number;
}

/** A jump from flat ground with no ceiling, stepped like the engine does. */
export function simulateJump(options: JumpOptions): JumpResult {
  const dt = STEP_MS / 1000;
  const held = (step: number): boolean =>
    options.holdSteps === undefined || step < options.holdSteps;
  const run = { left: false, right: options.run };

  // Step 0: standing still on the ground, the jump is pressed.
  let control = stepMovement(
    initialMovement(),
    { ...run, jump: true, jumpPressed: true, onGround: true, vy: 0 },
    STEP_MS,
  );
  let vy = control.vy;
  let vx = control.vx;
  let y = 0; // feet height relative to the ground, positive downwards
  let x = 0;
  let maxRise = 0;
  let steps = 0;
  // A safety cap: a valid jump lands in well under 10 s.
  while (steps < PHYSICS_FPS * 10) {
    steps += 1;
    vy += GRAVITY * dt;
    y += vy * dt;
    x += vx * dt;
    if (options.ceilingPx !== undefined && -y > options.ceilingPx) {
      y = -options.ceilingPx;
      vy = 0;
    }
    maxRise = Math.max(maxRise, -y);
    options.trace?.push({ x, y });
    if (y >= 0 && vy > 0) break;
    control = stepMovement(
      control.state,
      { ...run, jump: held(steps), jumpPressed: false, onGround: false, vy },
      STEP_MS,
    );
    vy = control.vy;
    vx = control.vx;
  }
  return { maxRisePx: maxRise, airDistancePx: x, airSteps: steps };
}

export interface JumpReach {
  heightTiles: number;
  gapTiles: number;
}

/**
 * Held, running jump in tiles, without adding the body's width (conservative): the basis
 * of the reach limits of the level validator (ADR 0013), which ignores coyote and buffer.
 */
export function jumpReach(): JumpReach {
  const jump = simulateJump({ run: true });
  return { heightTiles: jump.maxRisePx / TILE_SIZE, gapTiles: jump.airDistancePx / TILE_SIZE };
}

/**
 * Held, running jump under a ceiling with `clearanceRows` free rows above the feet row
 * (ADR 0013, pulo sob teto): the head stops `(clearanceRows + 1)` tiles above the ground.
 * Air distance in tiles, the basis of the validator's limit under that ceiling.
 */
export function ceilingJumpGap(clearanceRows: number): number {
  const ceilingPx = (clearanceRows + 1) * TILE_SIZE - PLAYER_BODY.height;
  return simulateJump({ run: true, ceilingPx }).airDistancePx / TILE_SIZE;
}

/**
 * Height a spring launch reaches, in tiles: from `vy = −SPRING_SPEED`, with no control and
 * no cut, stepped like `simulateJump`.
 */
export function springRise(): { heightTiles: number } {
  const dt = STEP_MS / 1000;
  let vy = -SPRING_SPEED;
  let y = 0;
  let maxRise = 0;
  while (vy < 0) {
    vy += GRAVITY * dt;
    y += vy * dt;
    maxRise = Math.max(maxRise, -y);
  }
  return { heightTiles: maxRise / TILE_SIZE };
}

/** The body has left the map through the bottom (death by falling, ADR 0006). */
export function isBelowMap(bodyTop: number): boolean {
  return bodyTop >= MAP_HEIGHT * TILE_SIZE;
}

export interface SpringLaunch {
  heightTiles: number;
  /**
   * Index `k`: how far right of the spring's cell the body's right edge is, in tiles, when
   * the feet come back down to `k` tiles over the spring's ground (null if they never reach
   * that height). The basis of the validator's spring limits (ADR 0013, revision 1h4b2).
   */
  reachTiles: (number | null)[];
}

/**
 * A spring launch running right (plan 1h4b2), stepped like `simulateJump`: the body touches
 * the spring's box 1 px into its cell, leaves the ground at `SPRING_SPEED` and keeps running.
 */
export function springLaunch(): SpringLaunch {
  const dt = STEP_MS / 1000;
  const run = { left: false, right: true };
  // The step it lands on the spring: running, on the ground, not rising.
  let control = stepMovement(
    initialMovement(),
    { ...run, jump: false, jumpPressed: false, onGround: true, vy: 0 },
    STEP_MS,
  );
  let vx = control.vx;
  let vy = -SPRING_SPEED;
  let y = 0; // feet over the spring's ground, negative upwards
  let right = 1; // body's right edge, px from the left of the spring's cell
  let top = 0;
  const trace: { right: number; y: number }[] = [];
  for (let steps = 0; steps < PHYSICS_FPS * 10 && !(y >= 0 && vy > 0); steps += 1) {
    vy = Math.min(vy + GRAVITY * dt, MAX_FALL_SPEED);
    y += vy * dt;
    right += vx * dt;
    top = Math.max(top, -y);
    trace.push({ right, y });
    control = stepMovement(
      control.state,
      { ...run, jump: false, jumpPressed: false, onGround: false, vy },
      STEP_MS,
    );
    vx = control.vx;
  }
  const heightTiles = top / TILE_SIZE;
  const reachTiles: (number | null)[] = [];
  for (let k = 0; k <= Math.floor(heightTiles); k += 1) {
    // The last step the feet are still at or above `k` tiles, on the way down.
    const peak = trace.findIndex((p) => -p.y === top);
    const down = trace.slice(peak).filter((p) => -p.y >= k * TILE_SIZE);
    const last = down[down.length - 1];
    reachTiles.push(last === undefined ? null : (last.right - TILE_SIZE) / TILE_SIZE);
  }
  return { heightTiles, reachTiles };
}
