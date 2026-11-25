// Chunk libraries for the generator tests: maps built in memory, already "parsed".
import type { LibraryChunk } from "../generator.ts";
import {
  MAP_HEIGHT,
  type RouteKind,
  type RouteRect,
  type Spawn,
  type SpawnType,
  TILE_SIZE,
} from "../tmj.ts";

export interface ChunkSpec {
  difficulty?: number;
  entryRow?: number;
  exitRow?: number;
  tags?: string[];
  routeKind?: RouteKind;
  /** Zone of the route; a route chunk without it gets rows 0 to 4 across the chunk. */
  routes?: RouteRect[];
  width?: number;
  /** Middle chunks get one heart on their own; `false` leaves it out. */
  hearts?: boolean;
  /** Spawns by type and column, standing on the ground of that half. */
  spawns?: { type: SpawnType; col: number; minTier?: number }[];
}

/** Flat ground at `entryRow` on the left half and `exitRow` on the right half. */
export function makeChunk(name: string, spec: ChunkSpec = {}): LibraryChunk {
  const { difficulty = 1, entryRow = 12, exitRow = 12, tags = [], width = 16 } = spec;
  const groundAt = (col: number): number => (col < width / 2 ? entryRow : exitRow);
  const terrain: number[] = [];
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const ground = groundAt(col);
      terrain.push(row === ground ? 23 : row > ground ? 123 : 0);
    }
  }
  const types = [...(spec.spawns ?? [])];
  // A middle chunk has exactly one heart (ADR 0013); `hearts: false` leaves it out.
  const isMiddle = !tags.includes("start") && !tags.includes("finish");
  const routeKind = spec.routeKind ?? null;
  const routes =
    spec.routes ?? (routeKind === null ? [] : [{ id: 99, col: 0, row: 0, width, height: 5 }]);
  if (isMiddle && spec.hearts !== false && !types.some((s) => s.type === "heart")) {
    types.push({ type: "heart", col: 7 });
  }
  if (tags.includes("start")) types.unshift({ type: "start", col: 1 });
  if (tags.includes("finish")) types.push({ type: "flag", col: width - 2 });
  const spawns: Spawn[] = types.map((s, index) => {
    const row = groundAt(s.col) - (s.type === "flyer" || s.type === "flyer-v" ? 3 : 1);
    const spawn: Spawn = {
      id: index + 1,
      type: s.type,
      x: s.col * TILE_SIZE + 9,
      y: row * TILE_SIZE + 9,
      col: s.col,
      row,
    };
    if (s.minTier !== undefined) spawn.minTier = s.minTier;
    return spawn;
  });
  return {
    name,
    map: {
      kind: "chunk",
      width,
      height: MAP_HEIGHT,
      terrain,
      decor: terrain.map(() => 0),
      spawns,
      chunk: { difficulty, entryRow, exitRow, tags, routeKind },
      routes,
    },
  };
}

/**
 * Route chunks for every tier (ADR 0016): per difficulty, one `route-entry`, two `route` and one `route-exit`
 * chunks of `high` (1 to 10) and of `tunnel` (2 to 10), one finish of each kind and one without a route. Flat
 * ground on `ground`, so they fit after any chunk the tests use.
 */
export function routeSet(ground = 12): LibraryChunk[] {
  const set: LibraryChunk[] = [];
  const flat = { entryRow: ground, exitRow: ground };
  for (const [kind, letter, first] of [
    ["high", "h", 1],
    ["tunnel", "t", 2],
  ] as const) {
    for (let d = first; d <= 10; d += 1) {
      const spec = { ...flat, difficulty: d, routeKind: kind };
      set.push(
        makeChunk(`${letter}${d}e`, { ...spec, tags: ["route-entry"] }),
        makeChunk(`${letter}${d}a`, { ...spec, tags: ["route"] }),
        makeChunk(`${letter}${d}b`, { ...spec, tags: ["route"] }),
        makeChunk(`${letter}${d}x`, { ...spec, tags: ["route-exit"] }),
      );
    }
    set.push(makeChunk(`finish-${kind}`, { ...flat, tags: ["finish", "route"], routeKind: kind }));
  }
  set.push(makeChunk("finish", { ...flat, tags: ["finish"] }));
  return set;
}

/** Start, two plain middle chunks for every difficulty from 1 to 10 and the route chunks. */
export function fullLibrary(): LibraryChunk[] {
  const library = [makeChunk("start", { tags: ["start"] }), ...routeSet()];
  for (let d = 1; d <= 10; d += 1) {
    library.push(makeChunk(`m${d}a`, { difficulty: d }), makeChunk(`m${d}b`, { difficulty: d }));
  }
  return library;
}
