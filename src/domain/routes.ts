// Alternative routes of ADR 0016: the zone of the route, the fixed bands at the edges of a
// route chunk, the five tests of the validator by route and the count of reward and danger.
// One move graph, the one of the reachability validator (ADR 0013), searched forwards and
// backwards and filtered by zone.
import { isLava, isSolid, isSpike } from "./enemies.ts";
import { cellOf } from "./geometry.ts";
import {
  isTimedOrDropSpike,
  PLATFORM_CELL,
  standingMoves,
  validatorReach,
  validatorTerrain,
} from "./reach.ts";
import { MAP_HEIGHT, type RouteKind, type RouteRect, type Spawn, type TmjMap } from "./tmj.ts";

/** Cells of the zone (1) of a map `width` wide, from the rectangles of its `routes` layer. */
export function zoneMask(width: number, routes: readonly RouteRect[]): Uint8Array {
  const zone = new Uint8Array(width * MAP_HEIGHT);
  for (const r of routes) {
    for (let row = r.row; row < r.row + r.height; row += 1) {
      for (let col = r.col; col < r.col + r.width; col += 1) zone[row * width + col] = 1;
    }
  }
  return zone;
}

/** Row profile of an edge column, top to bottom: `.` free, `#` solid (ADR 0016). */
const EDGE_PROFILE: Record<RouteKind, { terrain: string; zone: [number, number] }> = {
  high: { terrain: "......#.....###", zone: [0, 6] },
  tunnel: { terrain: ".........#...##", zone: [10, 14] },
};

export interface RouteChunkError {
  col: number;
  row?: number;
  message: string;
}

/**
 * The rules of ADR 0016 a route chunk keeps on its own: the profile of its edge columns, the
 * zone over the ground of every standing place in it and, in a tunnel, the zone down to row
 * 14 in every column of it. A chunk without `routeKind` has nothing to check.
 */
export function checkRouteChunk(map: TmjMap): RouteChunkError[] {
  const kind = map.chunk?.routeKind ?? null;
  if (kind === null || map.chunk === null) return [];
  const { width, chunk } = map;
  // The validator's terrain: a platform at an edge column breaks the profile (ADR 0017).
  const zone = zoneMask(width, map.routes);
  const ground = validatorTerrain(width, map.terrain, map.spawns, zone);
  const { terrain } = ground;
  const errors: RouteChunkError[] = [];
  const at = (col: number, row: number): number => row * width + col;

  const edges: { col: number; zoned: boolean }[] = [];
  if (chunk.tags.includes("route-entry")) {
    edges.push({ col: 0, zoned: false }, { col: width - 1, zoned: true });
  } else if (chunk.tags.includes("route-exit")) {
    // The route comes back to the main one (revision 1h4c): the right edge has no zone.
    edges.push({ col: 0, zoned: true }, { col: width - 1, zoned: false });
  } else if (chunk.tags.includes("finish")) {
    edges.push({ col: 0, zoned: true });
  } else {
    edges.push({ col: 0, zoned: true }, { col: width - 1, zoned: true });
  }
  const profile = EDGE_PROFILE[kind];
  for (const { col, zoned } of edges) {
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      const inZone = zone[at(col, row)] === 1;
      if (!zoned) {
        if (inZone) {
          const side = col === 0 ? "left edge of a route-entry" : "right edge of a route-exit";
          errors.push({ col, row, message: `the ${side} has no zone` });
        }
        continue;
      }
      const gid = terrain[at(col, row)] ?? 0;
      const want = profile.terrain[row] === "#";
      if (want ? !isSolid(gid) : gid !== 0) {
        errors.push({
          col,
          row,
          message: `edge column of a ${kind} route must be ${want ? "solid" : "free"} here`,
        });
      }
      const wantZone = row >= profile.zone[0] && row <= profile.zone[1];
      if (inZone !== wantZone) {
        errors.push({
          col,
          row,
          message: `edge column of a ${kind} route has the zone on rows ${profile.zone[0]} to ${profile.zone[1]} only`,
        });
      }
    }
  }

  const moves = standingMoves(width, terrain, validatorReach(), ground.platforms, ground.springs);
  for (let row = 0; row < MAP_HEIGHT - 1; row += 1) {
    for (let col = 0; col < width; col += 1) {
      if (zone[at(col, row)] === 1 && moves.standing(col, row) && zone[at(col, row + 1)] !== 1) {
        errors.push({
          col,
          row: row + 1,
          message: "the ground of a standing place of the zone is outside it",
        });
      }
    }
  }

  if (kind === "tunnel") {
    for (let col = 0; col < width; col += 1) {
      let first = -1;
      for (let row = 0; row < MAP_HEIGHT && first < 0; row += 1)
        if (zone[at(col, row)] === 1) first = row;
      if (first < 0) continue;
      for (let row = first; row < MAP_HEIGHT; row += 1) {
        if (zone[at(col, row)] !== 1) {
          errors.push({ col, row, message: "the zone of a tunnel goes down to row 14" });
          break;
        }
      }
    }
  }
  return errors;
}

export interface RoutesInput {
  width: number;
  terrain: readonly number[];
  start: { x: number; y: number };
  flag: { x: number; y: number };
  zone: Uint8Array;
  /** Spawns of the map: its platforms enter the validator's terrain (ADR 0017). */
  spawns?: readonly Spawn[];
  /**
   * First column of the `route-exit` chunk, when the route comes back to the main one before
   * the flag (revision 1h4c): tests 2, 3 and 4 stop there.
   */
  exitFrom?: number;
}

/** Columns of one point of entry: neighbouring columns with an entry position. */
export interface EntryPoint {
  first: number;
  last: number;
}

export type RouteTest = 1 | 2 | 3 | 4 | 5;

export type RoutesResult =
  | { ok: true; entries: EntryPoint[] }
  | { ok: false; test: RouteTest; col: number };

/** Neighbouring columns grouped: [3, 4, 9] → [3–4], [9–9]. */
function groupColumns(cols: Iterable<number>): EntryPoint[] {
  const sorted = [...new Set(cols)].sort((a, b) => a - b);
  const groups: EntryPoint[] = [];
  for (const col of sorted) {
    const last = groups[groups.length - 1];
    if (last !== undefined && col === last.last + 1) last.last = col;
    else groups.push({ first: col, last: col });
  }
  return groups;
}

/**
 * Points of entry of a map on its own, from every standing place (the library test and the
 * preview). The column of the flag counts for both routes, so it is no entry.
 */
export function entryPointsOf(
  width: number,
  rawTerrain: readonly number[],
  zone: Uint8Array,
  flagCol = -1,
  spawns: readonly Spawn[] = [],
): EntryPoint[] {
  const ground = validatorTerrain(width, rawTerrain, spawns, zone);
  const moves = standingMoves(
    width,
    ground.terrain,
    validatorReach(),
    ground.platforms,
    ground.springs,
  );
  const cols: number[] = [];
  for (let key = 0; key < width * MAP_HEIGHT; key += 1) {
    const c = key % width;
    if (c === flagCol || zone[key] === 1 || !moves.standing(c, (key - c) / width)) continue;
    let entry = false;
    moves.forEachMove(key, (tc, tr) => {
      if (tc !== flagCol && zone[tr * width + tc] === 1) entry = true;
    });
    if (entry) cols.push(c);
  }
  return groupColumns(cols);
}

/** The five tests of ADR 0016 in order; the first one that fails, at its leftmost column. */
export function checkRoutes(input: RoutesInput, reach = validatorReach()): RoutesResult {
  const { width, zone } = input;
  const ground = validatorTerrain(width, input.terrain, input.spawns, zone);
  const moves = standingMoves(width, ground.terrain, reach, ground.platforms, ground.springs);
  const startCell = cellOf(input.start);
  const flagCell = cellOf(input.flag);
  const startRow = moves.fall(startCell.col, startCell.row);
  if (startRow === null) return { ok: false, test: 1, col: startCell.col };
  const size = width * MAP_HEIGHT;
  const colOf = (key: number): number => key % width;
  const isGoal = (key: number): boolean => {
    const c = colOf(key);
    const r = (key - c) / width;
    return c === flagCell.col && (r === flagCell.row || r === flagCell.row - 1);
  };
  // The column of the flag counts for both routes.
  const inZone = (key: number): boolean => zone[key] === 1 && colOf(key) !== flagCell.col;
  const inMain = (key: number): boolean => zone[key] !== 1 || colOf(key) === flagCell.col;

  // R and its edges, forwards and backwards.
  const reached = new Uint8Array(size);
  const order: number[] = [];
  const next = new Map<number, number[]>();
  const previous = new Map<number, number[]>();
  const startKey = startRow * width + startCell.col;
  reached[startKey] = 1;
  order.push(startKey);
  let head = 0;
  const expand = (): void => {
    for (; head < order.length; head += 1) expandOne(order[head] as number); // head < length
  };
  const expandOne = (key: number): void => {
    const out: number[] = [];
    moves.forEachMove(key, (c, r) => {
      const to = r * width + c;
      out.push(to);
      const back = previous.get(to);
      if (back === undefined) previous.set(to, [key]);
      else back.push(key);
      if (reached[to] !== 1) {
        reached[to] = 1;
        order.push(to);
      }
    });
    next.set(key, out);
  };
  expand();
  const extendThroughFallers = (): void => {
    if (!ground.platforms.includes(PLATFORM_CELL.faller)) return;
    const without = standingMoves(
      width,
      ground.withoutFallers,
      reach,
      ground.platforms,
      ground.springs,
    );
    for (let i = 0; i < order.length; i += 1) {
      const key = order[i] as number; // i < length
      const c = colOf(key);
      const r = (key - c) / width;
      if (ground.platforms[(r + 1) * width + c] !== PLATFORM_CELL.faller) continue;
      const landing = without.fall(c, r);
      if (landing === null) continue;
      const to = landing * width + c;
      if (reached[to] === 1) continue;
      reached[to] = 1;
      order.push(to);
      expand();
    }
  };

  /** Search over the edges of R, from `from`, through the places `allowed` keeps. */
  const search = (
    from: readonly number[],
    edges: Map<number, number[]>,
    allowed: (key: number) => boolean,
  ): Uint8Array => {
    const seen = new Uint8Array(size);
    const queue = from.filter(allowed);
    for (const key of queue) seen[key] = 1;
    for (let head = 0; head < queue.length; head += 1) {
      for (const to of edges.get(queue[head] as number) ?? []) {
        if (seen[to] === 1 || !allowed(to)) continue;
        seen[to] = 1;
        queue.push(to);
      }
    }
    return seen;
  };
  const leftmost = (fails: (key: number) => boolean): number | null => {
    let col: number | null = null;
    for (const key of order) if (fails(key) && (col === null || colOf(key) < col)) col = colOf(key);
    return col;
  };
  const goals = order.filter(isGoal);

  // 1. The main route alone reaches the flag. The column is the farthest one it reaches,
  // where the block is, not the leftmost place that fails.
  const mainAlone = search([startKey], next, inMain);
  if (!goals.some((key) => mainAlone[key] === 1)) {
    let farthest = startCell.col;
    for (const key of order) if (mainAlone[key] === 1) farthest = Math.max(farthest, colOf(key));
    return { ok: false, test: 1, col: farthest };
  }

  // 2. From every place of the zone, the flag without leaving the zone; with an exit, the
  // point of exit: a place of the zone in the route-exit chunk with a move to the main route.
  const exitFrom = input.exitFrom;
  const exitKeys =
    exitFrom === undefined
      ? []
      : order.filter(
          (key) => inZone(key) && colOf(key) >= exitFrom && (next.get(key) ?? []).some(inMain),
        );
  if (exitFrom !== undefined && exitKeys.length === 0) return { ok: false, test: 2, col: exitFrom };
  const zoneToFlag = search([...goals, ...exitKeys], previous, (key) => inZone(key) || isGoal(key));
  const test2 = leftmost((key) => inZone(key) && zoneToFlag[key] !== 1);
  if (test2 !== null) return { ok: false, test: 2, col: test2 };

  // 3. One or two points of entry.
  // Going back into the zone in the route-exit chunk is no point of entry (revision 1h4c).
  const beforeExit = (key: number): boolean => exitFrom === undefined || colOf(key) < exitFrom;
  const entryKeys = order.filter(
    (key) =>
      inMain(key) &&
      colOf(key) !== flagCell.col &&
      beforeExit(key) &&
      (next.get(key) ?? []).some(inZone),
  );
  const entries = groupColumns(entryKeys.map(colOf));
  if (entries.length < 1 || entries.length > 2) {
    return { ok: false, test: 3, col: entries[2]?.first ?? startCell.col };
  }

  // Tests 4 and 5 also count the places reached by falling through a falling platform; the
  // searches below still use it in place, since it comes back (ADR 0017).
  extendThroughFallers();

  // 4. Whoever falls walks back: from every place of the main route right of the first
  // column of the first point of entry, an entry position by the main route.
  const firstCol = (entries[0] as EntryPoint).first; // 1 or 2 entries
  const backToEntry = search(entryKeys, previous, inMain);
  const test4 = leftmost(
    (key) => inMain(key) && colOf(key) > firstCol && beforeExit(key) && backToEntry[key] !== 1,
  );
  if (test4 !== null) return { ok: false, test: 4, col: test4 };

  // 5. No dead end: from every place, the flag.
  const toFlag = search(goals, previous, () => true);
  const test5 = leftmost((key) => toFlag[key] !== 1);
  if (test5 !== null) return { ok: false, test: 5, col: test5 };
  return { ok: true, entries };
}

export interface RouteSide {
  coins: number;
  secret: boolean;
  /** Active enemies plus spike tiles. */
  danger: number;
}

export interface RouteTally {
  zone: RouteSide;
  main: RouteSide;
  /** The zone has the secret item or more coins than the main route (ADR 0016). */
  paysMore: boolean;
  /** Fewer enemies and spikes in the zone than outside it. */
  lessDanger: boolean;
}

const ENEMY_TYPES: ReadonlySet<string> = new Set(["walker", "flyer", "spiky", "flyer-v"]);

/**
 * Reward and danger inside and outside the zone, from column `fromCol` (the first column of
 * the first point of entry) to `toCol` (the flag), by the cell of the spawn or the tile.
 */
export function routeTally(
  input: { width: number; terrain: readonly number[]; spawns: readonly Spawn[]; zone: Uint8Array },
  fromCol: number,
  toCol: number,
): RouteTally {
  const { width, terrain, zone } = input;
  const side = (): RouteSide => ({ coins: 0, secret: false, danger: 0 });
  const tally = { zone: side(), main: side() };
  const sideOf = (col: number, row: number): RouteSide =>
    zone[row * width + col] === 1 ? tally.zone : tally.main;
  for (const s of input.spawns) {
    if (s.col < fromCol || s.col > toCol) continue;
    const target = sideOf(s.col, s.row);
    if (s.type === "coin") target.coins += 1;
    else if (s.type === "secret") target.secret = true;
    // A `spike-timed` or a `spike-drop` counts as one spike tile (ADR 0017).
    else if (ENEMY_TYPES.has(s.type) || isTimedOrDropSpike(s)) target.danger += 1;
  }
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    for (let col = fromCol; col <= toCol; col += 1) {
      const gid = terrain[row * width + col] ?? 0;
      // Lava counts as a spike in a pool on the ground, not at the bottom of a pit (1h4b).
      const pit = isLava(gid) && !isSolid(terrain[(row + 1) * width + col] ?? 0);
      if (isSpike(gid) && !pit) sideOf(col, row).danger += 1;
    }
  }
  return {
    ...tally,
    paysMore: tally.zone.secret || tally.zone.coins > tally.main.coins,
    lessDanger: tally.zone.danger < tally.main.danger,
  };
}

/** Levels whose zone pays more: 40% to 70% of the 99 generated ones (ADR 0016). */
export const PAYS_MORE_RANGE = { min: 40, max: 69 };
/** Fewest levels whose zone has less danger than the main route (ADR 0016). */
export const LESS_DANGER_MIN = 25;

/** Problems with the counts over the generated levels; empty when both are in range. */
export function checkRouteBalance(paysMore: number, lessDanger: number): string[] {
  const problems: string[] = [];
  if (paysMore < PAYS_MORE_RANGE.min || paysMore > PAYS_MORE_RANGE.max) {
    problems.push(
      `the zone pays more in ${paysMore} levels; expected ${PAYS_MORE_RANGE.min} to ${PAYS_MORE_RANGE.max}`,
    );
  }
  if (lessDanger < LESS_DANGER_MIN) {
    problems.push(
      `the zone has less danger in ${lessDanger} levels; expected ${LESS_DANGER_MIN} or more`,
    );
  }
  return problems;
}
