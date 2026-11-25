// Lava of plan 1h4b (ADR 0012, ADR 0014): the shapes a level may have, and the box that
// kills on contact. The validator and everything else treat lava as a spike (`isSpike`).
import { isLava, isSolid } from "./enemies.ts";
import type { Rect } from "./geometry.ts";
import { MAP_HEIGHT, TILE_SIZE } from "./tmj.ts";

/** Rows of a lava pit: the last two of the map (ADR 0012). */
export const PIT_ROWS = [13, 14] as const;
/** Lowest row the banks of a pit may have their ground on: the lava stays below the feet. */
const PIT_BANK_ROW = 12;
/**
 * Px from the top of a surface cell to the top of the drawn liquid, the first full row of
 * the surface frame of `assets/own/hazards.png` (checked against the sprite by a test).
 */
export const LAVA_TOP_PX = 1;
/** The kill box stays this far in from each side of the cell, like the spike's. */
const LAVA_INSET_PX = 2;

export interface LavaShapeError {
  col: number;
  row: number;
  message: string;
}

interface TerrainMap {
  width: number;
  terrain: readonly number[];
}

/**
 * Lava that is neither a pool (1 row sunk into the ground: solid below, free above, ground or
 * lava each side) nor a pit (a column with no
 * solid cell, lava on rows 13 and 14 only, banks with ground on row 12 or above).
 */
export function lavaShapeErrors(map: TerrainMap): LavaShapeError[] {
  const { width, terrain } = map;
  const gid = (c: number, r: number): number =>
    c < 0 || c >= width || r < 0 || r >= MAP_HEIGHT ? 0 : (terrain[r * width + c] ?? 0);
  const columnSolid = (c: number): boolean => {
    for (let r = 0; r < MAP_HEIGHT; r += 1) if (isSolid(gid(c, r))) return true;
    return false;
  };
  const topSolid = (c: number): number | null => {
    for (let r = 0; r < MAP_HEIGHT; r += 1) if (isSolid(gid(c, r))) return r;
    return null;
  };
  const bankOk = (c: number, step: number): boolean => {
    for (let x = c + step; x >= 0 && x < width; x += step) {
      if (!columnSolid(x)) continue;
      const top = topSolid(x);
      return top !== null && top <= PIT_BANK_ROW;
    }
    return true; // the edge of the map: the next chunk has its own check at the join
  };
  const errors: LavaShapeError[] = [];
  for (let col = 0; col < width; col += 1) {
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      if (!isLava(gid(col, row))) continue;
      // A pool is sunk into the ground: solid below, free above, ground or lava each side.
      const side = (c: number): boolean => isSolid(gid(c, row)) || isLava(gid(c, row));
      const pool =
        row + 1 < MAP_HEIGHT &&
        isSolid(gid(col, row + 1)) &&
        gid(col, row - 1) === 0 &&
        side(col - 1) &&
        side(col + 1);
      if (pool) continue;
      const pitColumn =
        !columnSolid(col) &&
        PIT_ROWS.every((r) => isLava(gid(col, r))) &&
        Array.from({ length: MAP_HEIGHT }, (_, r) => r).every(
          (r) => (PIT_ROWS as readonly number[]).includes(r) || gid(col, r) === 0,
        );
      if (!pitColumn) {
        errors.push({ col, row, message: "lava is neither a pool on the ground nor a pit" });
      } else if (row === PIT_ROWS[0] && !(bankOk(col, -1) && bankOk(col, 1))) {
        errors.push({ col, row, message: "a bank of the lava pit is below row 12" });
      }
    }
  }
  return errors;
}

/** Whether a lava cell is the surface (the cell above is not lava). */
export function isLavaSurface(
  terrain: readonly number[],
  width: number,
  col: number,
  row: number,
): boolean {
  return row === 0 || !isLava(terrain[(row - 1) * width + col] ?? 0);
}

/**
 * The box of a lava cell that kills (ADR 0014): 2 px in from each side, from the top of the
 * drawn liquid (a surface cell) or the top of the cell (a body cell) to its bottom.
 */
export function lavaBox(cell: { col: number; row: number }, surface: boolean, out: Rect): Rect {
  const left = cell.col * TILE_SIZE;
  const top = cell.row * TILE_SIZE;
  out.left = left + LAVA_INSET_PX;
  out.right = left + TILE_SIZE - LAVA_INSET_PX;
  out.top = top + (surface ? LAVA_TOP_PX : 0);
  out.bottom = top + TILE_SIZE;
  return out;
}
