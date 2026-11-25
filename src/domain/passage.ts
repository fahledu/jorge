// Waiting passage of ADR 0017 (revision 1h4, plan B of plan 1h4): a `spike-timed` on the
// floor of the tunnel is crossed by waiting for it to go down. The validator has no time: the
// window is a sum over constants (`waitingWindowHolds`) and the place is checked in the build
// (`waitingPassageErrors`); a spike that passes both is a free cell for the validator.
import { isSolid, isSpike } from "./enemies.ts";
import { TIMED_SPIKE_STEPS } from "./moving.ts";
import { PHYSICS_FPS, RUN_SPEED } from "./physics.ts";
import { MAP_HEIGHT, type Spawn, TILE_SIZE } from "./tmj.ts";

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
