// Waiting passage of ADR 0017 (revision 1h4, plan B of plan 1h4): a `spike-timed` on the
// floor of the tunnel is crossed by waiting for it to go down. The validator has no time: the
// window is a sum over constants (`waitingWindowHolds`) and the place is checked in the build
// (`waitingPassageErrors`); a spike that passes both is a free cell for the validator.
import { isLava, isSolid, isSpike } from "./enemies.ts";
import { FIREBALL_STEPS, TIMED_SPIKE_STEPS } from "./moving.ts";
import { PHYSICS_FPS, RUN_SPEED, simulateJump } from "./physics.ts";
import { MAP_HEIGHT, platformCells, type Spawn, TILE_SIZE } from "./tmj.ts";

/** Free rows above the floor of a tunnel, from the feet row up (ADR 0016). */
const TUNNEL_CLEARANCE = 2;
/** Standing columns each side of the spike (ADR 0017, condition 2). */
const WAIT_COLUMNS = 2;
/** Tiles walked to cross the spike, and how many crossings the window holds (condition 1). */
const CROSSING_TILES = 2;
const WINDOW_CROSSINGS = 3;

/** Steps to walk across the spike: 2 tiles at running speed, rounded up. */
export function crossingSteps(runSpeed = RUN_SPEED): number {
  return Math.ceil((CROSSING_TILES * TILE_SIZE * PHYSICS_FPS) / runSpeed);
}

/** Condition 1: the lowered part of the cycle lasts 3 crossings or more (72 ≥ 60 today). */
export function waitingWindowHolds(
  loweredSteps: number = TIMED_SPIKE_STEPS.lowered,
  runSpeed = RUN_SPEED,
): boolean {
  return loweredSteps >= WINDOW_CROSSINGS * crossingSteps(runSpeed);
}

interface PassageMap {
  width: number;
  terrain: readonly number[];
  spawns: readonly Spawn[];
  /** Zone of the routes (`zoneMask`), 1 on the cells of a route. */
  zone: Uint8Array;
}

/**
 * The `spike-timed` on the floor of a tunnel: in the zone, solid below, the 2 rows above free
 * and the next one solid (the ceiling of the tunnel).
 */
function tunnelFloorSpikes(map: PassageMap): Spawn[] {
  const { width, terrain, zone } = map;
  const gid = (c: number, r: number): number => terrain[r * width + c] ?? 0;
  return map.spawns.filter((s) => {
    if (s.type !== "spike-timed" || zone[s.row * width + s.col] !== 1) return false;
    if (s.row + 1 >= MAP_HEIGHT || !isSolid(gid(s.col, s.row + 1))) return false;
    for (let k = 1; k <= TUNNEL_CLEARANCE; k += 1) if (gid(s.col, s.row - k) !== 0) return false;
    return isSolid(gid(s.col, s.row - TUNNEL_CLEARANCE - 1));
  });
}

/**
 * Conditions 2 and 3 for each `spike-timed` on the floor of a tunnel: the 2 columns each side
 * are standing places on its row, with no spike of any kind on the floor nor a `spike-drop`
 * on the ceiling. The ones that fail, with their column.
 */
export function waitingPassageErrors(map: PassageMap): { id: number; col: number }[] {
  const { width, terrain } = map;
  const gid = (c: number, r: number): number => terrain[r * width + c] ?? 0;
  const spikeSpawnAt = (c: number, r: number): boolean =>
    map.spawns.some((s) => s.type === "spike-timed" && s.col === c && s.row === r);
  const dropOver = (c: number, r: number): boolean =>
    map.spawns.some((s) => s.type === "spike-drop" && s.col === c && s.row < r);
  const waits = (c: number, r: number): boolean => {
    if (c < 0 || c >= width) return false;
    if (gid(c, r) !== 0 || isSpike(gid(c, r)) || spikeSpawnAt(c, r) || dropOver(c, r)) {
      return false;
    }
    return gid(c, r - 1) === 0 && !spikeSpawnAt(c, r - 1) && isSolid(gid(c, r + 1));
  };
  const errors: { id: number; col: number }[] = [];
  for (const spike of tunnelFloorSpikes(map)) {
    const ok = [-WAIT_COLUMNS, -1, 1, WAIT_COLUMNS].every((d) => waits(spike.col + d, spike.row));
    if (!ok) errors.push({ id: spike.id, col: spike.col });
  }
  return errors;
}

/**
 * The cells (`row × width + col`) of the `spike-timed` the validator crosses by waiting: on
 * the floor of a tunnel, with the 3 conditions held. The other moving spikes stay spikes.
 */
export function waitingPassageCells(map: PassageMap): Set<number> {
  if (!waitingWindowHolds()) return new Set();
  const failed = new Set(waitingPassageErrors(map).map((e) => e.id));
  return new Set(
    tunnelFloorSpikes(map)
      .filter((s) => !failed.has(s.id))
      .map((s) => s.row * map.width + s.col),
  );
}

// The waiting passage of the fireball (plan 1h4b, ADR 0017): the pit is jumped while the
// ball is hidden in the lava, so the hidden part of the cycle holds 3 whole jumps.

/** Columns of a pit with a fireball; the ball is in the middle one (plan 1h4b, decision 3). */
const FIRE_PIT_COLUMNS = 3;

/** Condition 1 for the fireball: the hidden part lasts 3 whole jumps or more (168 ≥ 147). */
export function fireballWindowHolds(
  hiddenSteps: number = FIREBALL_STEPS.hidden,
  jumpSteps: number = simulateJump({ run: true }).airSteps,
): boolean {
  return hiddenSteps >= WINDOW_CROSSINGS * jumpSteps;
}

/**
 * Every `fireball` that breaks the shape or the conditions 2 and 3: a lava pit of exactly 3
 * columns with the ball in the middle; 2 standing columns each side of the pit, each pair on
 * one row, with no spike, lava, spike-timed or fireball and no spike-drop above; one ball per
 * pit; no platform over it.
 */
export function fireballPassageErrors(map: {
  width: number;
  terrain: readonly number[];
  spawns: readonly Spawn[];
}): { id: number; col: number }[] {
  const { width, terrain, spawns } = map;
  const gid = (c: number, r: number): number =>
    c < 0 || c >= width || r < 0 || r >= MAP_HEIGHT ? 0 : (terrain[r * width + c] ?? 0);
  const hasSolid = (c: number): boolean => {
    for (let r = 0; r < MAP_HEIGHT; r += 1) if (isSolid(gid(c, r))) return true;
    return false;
  };
  const pitColumn = (c: number): boolean =>
    c >= 0 && c < width && isLava(gid(c, MAP_HEIGHT - 1)) && !hasSolid(c);
  const feetRow = (c: number): number | null => {
    for (let r = 0; r < MAP_HEIGHT; r += 1) if (isSolid(gid(c, r))) return r - 1;
    return null;
  };
  const busy = (c: number, r: number): boolean =>
    spawns.some(
      (s) =>
        s.col === c &&
        ((s.row === r && (s.type === "spike-timed" || s.type === "fireball")) ||
          (s.type === "spike-drop" && s.row < r)),
    );
  const standing = (c: number, r: number | null): boolean =>
    r !== null &&
    r >= 1 &&
    gid(c, r) === 0 &&
    gid(c, r - 1) === 0 &&
    isSolid(gid(c, r + 1)) &&
    !isSpike(gid(c, r)) &&
    !busy(c, r);
  const platformOver = (first: number, last: number): boolean =>
    spawns.some((s) => {
      const cells = platformCells(s);
      return cells !== null && cells.first <= last && cells.last >= first;
    });

  const errors: { id: number; col: number }[] = [];
  for (const ball of spawns.filter((s) => s.type === "fireball")) {
    let first = ball.col;
    while (pitColumn(first - 1)) first -= 1;
    let last = ball.col;
    while (pitColumn(last + 1)) last += 1;
    const others = spawns.filter(
      (s) => s.type === "fireball" && s.id !== ball.id && s.col >= first && s.col <= last,
    );
    const left = feetRow(first - 1);
    const right = feetRow(last + 1);
    const ok =
      pitColumn(ball.col) &&
      last - first + 1 === FIRE_PIT_COLUMNS &&
      ball.col === first + 1 &&
      others.length === 0 &&
      !platformOver(first, last) &&
      feetRow(first - 2) === left &&
      feetRow(last + 2) === right &&
      [first - 2, first - 1].every((c) => standing(c, left)) &&
      [last + 1, last + 2].every((c) => standing(c, right));
    if (!ok) errors.push({ id: ball.id, col: ball.col });
  }
  return errors;
}
