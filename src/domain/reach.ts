// Reachability validator of ADR 0013: a grid search over the places the player can stand,
// with jump limits kept below the real jump of `physics.ts`. A level whose flag is not
// reachable from the start fails the build.
import { isSolid, isSpike } from "./enemies.ts";
import { cellOf } from "./geometry.ts";
import { waitingPassageCells } from "./passage.ts";
import { ceilingJumpGap, jumpReach, PLAYER_BODY, springLaunch } from "./physics.ts";
import { gidOf, SPIKE_TILES } from "./tiles.ts";
import { MAP_HEIGHT, platformCells, type Spawn, TILE_SIZE } from "./tmj.ts";

export interface ValidatorReach {
  /** Rows a jump may climb. */
  rise: number;
  /** Empty columns a jump may cross. */
  gap: number;
  /** Free rows a jump needs above the feet row. */
  headroomRows: number;
  /**
   * Columns a jump under a ceiling may move along its row, by the free rows above the feet
   * (index 2 to 4; ADR 0013, pulo sob teto). Below 2, the move does not exist.
   */
  underCeiling?: readonly number[];
  /**
   * The spring's launch (ADR 0013, revision 1h4b2): rows it may climb, free rows it needs
   * over the feet, and by rows climbed `k` the most columns to the landing.
   */
  spring?: { rise: number; headroomRows: number; cols: readonly number[] };
}

/** Fewest and most free rows above the feet that make a jump under a ceiling (ADR 0013). */
export const CEILING_CLEARANCE = { min: 2, max: 4 } as const;

/**
 * Limits of ADR 0013, one below the real jump: 3, 3 and 5 with the physics of today; under a
 * ceiling 1, 1 and 2 columns with 2, 3 and 4 free rows.
 */
export function validatorReach(): ValidatorReach {
  const { heightTiles, gapTiles } = jumpReach();
  const underCeiling: number[] = [];
  for (let f = CEILING_CLEARANCE.min; f <= CEILING_CLEARANCE.max; f += 1) {
    underCeiling[f] = Math.floor(ceilingJumpGap(f)) - 1;
  }
  const launch = springLaunch();
  const springRiseRows = Math.floor(launch.heightTiles) - 1;
  return {
    rise: Math.floor(heightTiles) - 1,
    gap: Math.floor(gapTiles) - 1,
    headroomRows: Math.ceil(heightTiles + PLAYER_BODY.height / TILE_SIZE) - 1,
    underCeiling,
    spring: {
      rise: springRiseRows,
      headroomRows: Math.ceil(launch.heightTiles + PLAYER_BODY.height / TILE_SIZE) - 1,
      cols: launch.reachTiles
        .slice(0, springRiseRows + 1)
        .map((tiles) => (tiles === null ? 0 : Math.floor(tiles))),
    },
  };
}

export interface ReachInput {
  width: number;
  terrain: readonly number[];
  start: { x: number; y: number };
  flag: { x: number; y: number };
  /** Spawns of the map: its platforms enter the validator's terrain (ADR 0017). */
  spawns?: readonly Spawn[];
  /** Zone of the routes (`zoneMask`): a tunnel's waiting passages are free (ADR 0017). */
  zone?: Uint8Array;
}

/** What a cell of the validator's terrain holds besides the map's terrain (ADR 0017). */
export const PLATFORM_CELL = { none: 0, mover: 1, faller: 2 } as const;
/** A solid tile of the base palette, standing in for a platform's cell. */
const PLATFORM_GID = 2;

export interface ValidatorTerrain {
  /** The terrain with the track of every `mover` and the cells of every `faller` solid. */
  terrain: number[];
  /** `PLATFORM_CELL` of every cell. */
  platforms: Uint8Array;
  /** The same terrain with no `faller`: where falling through one leads (ADR 0017). */
  withoutFallers: number[];
  /** Feet cells (`row × width + col`) with a spring: where a launch starts (revision 1h4b2). */
  springs: Set<number>;
}

/**
 * The terrain the validator searches (ADR 0017): the track of a moving platform and the
 * cells of a falling one count as solid, a `spike-timed` or a `spike-drop` as a spike; the
 * build already checked they are free cells. Given the zone, a `spike-timed` of a waiting
 * passage in a tunnel stays free (ADR 0017, revision 1h4).
 */
export function validatorTerrain(
  width: number,
  terrain: readonly number[],
  spawns: readonly Spawn[] = [],
  zone?: Uint8Array,
): ValidatorTerrain {
  const waiting =
    zone === undefined ? new Set<number>() : waitingPassageCells({ width, terrain, spawns, zone });
  const solid = [...terrain];
  const withoutFallers = [...terrain];
  const platforms = new Uint8Array(terrain.length);
  for (const spawn of spawns) {
    const cells = platformCells(spawn);
    if (cells === null) continue;
    const mover = spawn.type === "mover";
    for (let col = cells.first; col <= cells.last; col += 1) {
      const at = cells.row * width + col;
      solid[at] = PLATFORM_GID;
      if (mover) withoutFallers[at] = PLATFORM_GID;
      platforms[at] = mover ? PLATFORM_CELL.mover : PLATFORM_CELL.faller;
    }
  }
  for (const spawn of spawns) {
    if (!isTimedOrDropSpike(spawn)) continue;
    const at = spawn.row * width + spawn.col;
    if (waiting.has(at)) continue;
    solid[at] = SPIKE_GID;
    withoutFallers[at] = SPIKE_GID;
  }
  const springs = new Set(
    spawns.filter((s) => s.type === "spring").map((s) => s.row * width + s.col),
  );
  return { terrain: solid, platforms, withoutFallers, springs };
}

/** The spike tile, standing in for a `spike-timed` or a `spike-drop` (ADR 0017). */
const SPIKE_GID = gidOf(SPIKE_TILES[0]);

/** The spikes of ADR 0017 that the validator treats as a fixed spike, always up. */
export function isTimedOrDropSpike(spawn: Spawn): boolean {
  return spawn.type === "spike-timed" || spawn.type === "spike-drop";
}

export type ReachResult = { ok: true } | { ok: false; farthestCol: number };

/**
 * The moves of ADR 0013 over the places the player can stand. A place is the key
 * `row × width + col` of the cell of the feet.
 */
export interface StandingMoves {
  /** Straight fall from (c, r) to the first standing place; null on a spike or the bottom. */
  fall(c: number, r: number): number | null;
  /** Whether the player can stand at (c, r). */
  standing(c: number, r: number): boolean;
  /** Calls `visit` with every place one walk, fall off an edge or jump away from `key`. */
  forEachMove(key: number, visit: (c: number, r: number) => void): void;
}

/** The move graph of the validator (ADR 0013), shared by `checkReachable` and the routes. */
export function standingMoves(
  width: number,
  terrain: readonly number[],
  reach = validatorReach(),
  platforms?: Uint8Array,
  springs?: ReadonlySet<number>,
): StandingMoves {
  const gid = (c: number, r: number): number => terrain[r * width + c] ?? 0;
  // Left, right and top of the map are walls; below the map is a fall.
  const solid = (c: number, r: number): boolean => {
    if (c < 0 || c >= width || r < 0) return true;
    if (r >= MAP_HEIGHT) return false;
    return isSolid(gid(c, r));
  };
  const spike = (c: number, r: number): boolean =>
    c >= 0 && c < width && r >= 0 && r < MAP_HEIGHT && isSpike(gid(c, r));
  const free = (c: number, r: number): boolean => !solid(c, r) && !spike(c, r);
  const standing = (c: number, r: number): boolean =>
    r < MAP_HEIGHT && free(c, r) && free(c, r - 1) && solid(c, r + 1);

  const fall = (c: number, r: number): number | null => {
    for (let row = r; row < MAP_HEIGHT; row += 1) {
      if (!free(c, row)) return null;
      if (solid(c, row + 1)) return row;
    }
    return null;
  };

  /**
   * Cells a jump from (c, r) to (target, landing) passes through are all free: the arc from
   * the headroom down to the take-off row in every column, and the landing column down to
   * the landing (ADR 0013). A ceiling between the two rows blocks the jump.
   */
  const clearJump = (
    c: number,
    r: number,
    target: number,
    landing: number,
    headroom = reach.headroomRows,
  ): boolean => {
    const step = target >= c ? 1 : -1;
    const top = r - headroom;
    const arcBottom = r - 1;
    for (let col = c; col !== target + step; col += step) {
      const bottom = col === target ? landing : arcBottom;
      for (let row = top; row <= bottom; row += 1) if (!free(col, row)) return false;
    }
    return true;
  };

  /** What the feet stand on at (c, r): a platform of ADR 0017 or the terrain. */
  const under = (c: number, r: number): number =>
    platforms === undefined || r + 1 >= MAP_HEIGHT ? 0 : (platforms[(r + 1) * width + c] ?? 0);

  const forEachMove = (key: number, see: (c: number, r: number) => void): void => {
    const c = key % width;
    const r = (key - c) / width;
    // A falling platform is no place to wait: from it, no boarding a mover (ADR 0017).
    const fromFaller = under(c, r) === PLATFORM_CELL.faller;
    const visit = fromFaller
      ? (tc: number, tr: number): void => {
          if (under(tc, tr) !== PLATFORM_CELL.mover) see(tc, tr);
        }
      : see;
    for (const dir of [-1, 1]) {
      const next = c + dir;
      if (standing(next, r)) visit(next, r);
      else if (free(next, r) && free(next, r - 1) && !solid(next, r + 1)) {
        const landing = fall(next, r);
        if (landing !== null) visit(next, landing);
      }
    }
    for (let target = c - reach.gap - 1; target <= c + reach.gap + 1; target += 1) {
      if (target === c || target < 0 || target >= width) continue;
      for (let landing = r - reach.rise; landing < MAP_HEIGHT; landing += 1) {
        if (landing < 0 || !standing(target, landing)) continue;
        if (clearJump(c, r, target, landing)) visit(target, landing);
      }
    }
    for (const dir of [-1, 1]) ceilingJumps(c, r, dir, visit);
    if (springs?.has(key)) springLaunches(c, r, visit);
  };

  /**
   * Spring launch (ADR 0013, revision 1h4b2): from the spring's cell to a standing place up
   * to `spring.rise` rows higher (or any lower), `cols[k]` columns away at most for `k` rows
   * climbed, with the arc free up to the spring's headroom.
   */
  const springLaunches = (c: number, r: number, visit: (c: number, r: number) => void): void => {
    const spring = reach.spring;
    if (spring === undefined) return;
    for (let landing = Math.max(0, r - spring.rise); landing < MAP_HEIGHT; landing += 1) {
      const most = spring.cols[Math.max(0, r - landing)] ?? 0;
      for (let dist = 1; dist <= most; dist += 1) {
        for (const target of [c - dist, c + dist]) {
          if (target < 0 || target >= width || !standing(target, landing)) continue;
          if (clearJump(c, r, target, landing, spring.headroomRows)) visit(target, landing);
        }
      }
    }
  };

  /** Free rows above the feet row at (c, r), counted up to the most a ceiling jump uses. */
  const clearance = (c: number, r: number): number => {
    let rows = 0;
    while (rows <= CEILING_CLEARANCE.max && free(c, r - 1 - rows)) rows += 1;
    return rows;
  };

  /**
   * Jump under a ceiling (ADR 0013): along the row, over at most one spike tile with standing
   * ground on both sides, when the free rows above the feet are 2 to 4 in every column passed.
   */
  const ceilingJumps = (
    c: number,
    r: number,
    dir: number,
    visit: (c: number, r: number) => void,
  ): void => {
    const limits = reach.underCeiling;
    if (limits === undefined) return;
    const most = Math.max(0, ...limits.filter((n) => n !== undefined));
    let rows = clearance(c, r);
    let spikes = 0;
    for (let dist = 1; dist <= most; dist += 1) {
      const col = c + dir * dist;
      if (col < 0 || col >= width) return;
      rows = Math.min(rows, clearance(col, r));
      if (rows < CEILING_CLEARANCE.min) return;
      if (spike(col, r)) {
        spikes += 1;
        if (spikes > 1) return;
        continue;
      }
      if (!standing(col, r)) return;
      if (spikes === 0) continue;
      if (rows <= CEILING_CLEARANCE.max && dist <= (limits[rows] ?? 0)) visit(col, r);
    }
  };
  return { fall, standing, forEachMove };
}

/** Whether the flag can be reached from the start, walking, falling and jumping. */
export function checkReachable(input: ReachInput, reach = validatorReach()): ReachResult {
  const { width } = input;
  const ground = validatorTerrain(width, input.terrain, input.spawns, input.zone);
  const moves = standingMoves(width, ground.terrain, reach, ground.platforms, ground.springs);
  const startCell = cellOf(input.start);
  const flagCell = cellOf(input.flag);
  const startRow = moves.fall(startCell.col, startCell.row);
  if (startRow === null) return { ok: false, farthestCol: startCell.col };

  const seen = new Uint8Array(width * MAP_HEIGHT);
  const queue: number[] = [];
  let farthestCol = startCell.col;
  const visit = (c: number, r: number): void => {
    const key = r * width + c;
    if (seen[key] === 1) return;
    seen[key] = 1;
    queue.push(key);
    if (c > farthestCol) farthestCol = c;
  };
  visit(startCell.col, startRow);

  for (let head = 0; head < queue.length; head += 1) {
    const key = queue[head] as number; // head < queue.length
    const c = key % width;
    const r = (key - c) / width;
    if (c === flagCell.col && (r === flagCell.row || r === flagCell.row - 1)) return { ok: true };
    moves.forEachMove(key, visit);
  }
  return { ok: false, farthestCol };
}
