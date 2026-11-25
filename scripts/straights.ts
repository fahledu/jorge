// Longest run of columns without a challenge in a chunk (ADR 0013, "reta máxima", revision
// 1h4), counted apart on the main route (cells out of the zone) and in the zone of the route
// (ADR 0016). Used by the library test; the start chunk is exempt there.
import { isSolid, isSpike, patrolSpan } from "../src/domain/enemies.ts";
import { zoneMask } from "../src/domain/routes.ts";
import { MAP_HEIGHT, platformCells, type TmjMap } from "../src/domain/tmj.ts";

/** Most columns in a row without a challenge (ADR 0013). */
export const MAX_STRAIGHT = 10;

export type Layer = "main" | "zone";

export interface Straight {
  layer: Layer;
  /** First column of the longest run. */
  col: number;
  length: number;
}

const ENEMIES: ReadonlySet<string> = new Set(["walker", "flyer", "spiky", "flyer-v"]);
const MOVING_SPIKES: ReadonlySet<string> = new Set(["spike-timed", "spike-drop"]);

/**
 * The longest run without a challenge in each layer the chunk has. A column has a challenge
 * when, in the cells of that layer: it has no solid ground (a gap), a spike (fixed or moving),
 * a platform cell, a step of 2 rows or more to the next column, or a cell of the trail of an
 * enemy of the chunk.
 */
export function longestStraights(map: TmjMap): Straight[] {
  const { width, terrain } = map;
  const zone = zoneMask(width, map.routes);
  const inLayer = (layer: Layer, col: number, row: number): boolean =>
    (zone[row * width + col] === 1) === (layer === "zone");
  const gid = (col: number, row: number): number => terrain[row * width + col] ?? 0;

  const marks: Record<Layer, Uint8Array> = {
    main: new Uint8Array(width),
    zone: new Uint8Array(width),
  };
  const mark = (col: number, row: number): void => {
    if (col < 0 || col >= width || row < 0 || row >= MAP_HEIGHT) return;
    marks[zone[row * width + col] === 1 ? "zone" : "main"][col] = 1;
  };

  for (const layer of ["main", "zone"] as const) {
    const surface: (number | null)[] = [];
    for (let col = 0; col < width; col += 1) {
      let top: number | null = null;
      for (let row = 0; row < MAP_HEIGHT; row += 1) {
        if (!inLayer(layer, col, row)) continue;
        if (isSpike(gid(col, row))) marks[layer][col] = 1;
        if (top === null && isSolid(gid(col, row))) top = row;
      }
      surface.push(top);
    }
    for (let col = 0; col < width; col += 1) {
      const here = surface[col] ?? null;
      if (here === null) marks[layer][col] = 1;
      const next = col + 1 < width ? (surface[col + 1] ?? null) : here;
      if (here !== null && next !== null && Math.abs(here - next) >= 2) marks[layer][col] = 1;
    }
  }

  for (const spawn of map.spawns) {
    if (MOVING_SPIKES.has(spawn.type)) mark(spawn.col, spawn.row);
    const cells = platformCells(spawn);
    if (cells !== null) for (let c = cells.first; c <= cells.last; c += 1) mark(c, cells.row);
    if (ENEMIES.has(spawn.type)) {
      const cell = { col: spawn.col, row: spawn.row };
      const { first, last } = patrolSpan(spawn.type as "walker", cell, terrain, width);
      if (spawn.type === "flyer-v") for (let r = first; r <= last; r += 1) mark(spawn.col, r);
      else for (let c = first; c <= last; c += 1) mark(c, spawn.row);
    }
  }

  const present = (layer: Layer, col: number): boolean => {
    for (let row = 0; row < MAP_HEIGHT; row += 1) if (inLayer(layer, col, row)) return true;
    return false;
  };
  const result: Straight[] = [];
  for (const layer of ["main", "zone"] as const) {
    let best: Straight | null = null;
    let runStart = 0;
    let run = 0;
    for (let col = 0; col <= width; col += 1) {
      const counts = col < width && present(layer, col) && marks[layer][col] === 0;
      if (counts) {
        if (run === 0) runStart = col;
        run += 1;
      } else if (run > 0) {
        if (best === null || run > best.length) best = { layer, col: runStart, length: run };
        run = 0;
      }
    }
    if (best !== null) result.push(best);
    else if (layer === "main" || map.routes.length > 0) result.push({ layer, col: 0, length: 0 });
  }
  return result;
}
