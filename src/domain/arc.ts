// Enemy off the arc of a jump (ADR 0012): an enemy over a gap turns the obligatory jump into
// near-certain damage, so no cell of an enemy's trail may be inside the arc of a gap.
import { type EnemyType, isSolid, patrolAxis, patrolSpan } from "./enemies.ts";
import { validatorReach } from "./reach.ts";
import { dropFloorRow, MAP_HEIGHT } from "./tmj.ts";

export interface JumpArc {
  /** First and last column of the gap. */
  cols: [number, number];
  /** Top and bottom row of the arc, top limited to row 0. */
  rows: [number, number];
}

/**
 * The gaps of the terrain and the cells a jump over each one passes through. A gap is a run
 * of columns with no solid cell (spikes are not solid: falling in is death). The feet row of
 * a border is the row above its highest solid cell; the arc goes from the higher feet row
 * minus `headroomRows` down to the lower one. A gap at the edge of the map has one border.
 */
export function jumpArcs(
  terrain: readonly number[],
  width: number,
  headroomRows: number,
  bothBorders = false,
): JumpArc[] {
  const feetRow = (col: number): number | null => {
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      if (isSolid(terrain[row * width + col] ?? 0)) return row - 1;
    }
    return null;
  };
  const arcs: JumpArc[] = [];
  let col = 0;
  while (col < width) {
    if (feetRow(col) !== null) {
      col += 1;
      continue;
    }
    const first = col;
    while (col + 1 < width && feetRow(col + 1) === null) col += 1;
    const feet: number[] = [];
    for (const border of [first - 1, col + 1]) {
      const row = border >= 0 && border < width ? feetRow(border) : null;
      if (row !== null) feet.push(row);
    }
    if (feet.length === 2 || (feet.length === 1 && !bothBorders)) {
      const top = Math.max(0, Math.min(...feet) - headroomRows);
      arcs.push({ cols: [first, col], rows: [top, Math.max(...feet)] });
    }
    col += 1;
  }
  return arcs;
}

export interface ArcSpawn {
  id: number;
  type: string;
  col: number;
  row: number;
}

export interface ArcInput {
  terrain: readonly number[];
  width: number;
  spawns: readonly ArcSpawn[];
  /** Zone of the alternative route (ADR 0016); the check is then made once per route. */
  zone?: Uint8Array | undefined;
}

const ENEMIES: ReadonlySet<string> = new Set<EnemyType>(["walker", "flyer", "spiky", "flyer-v"]);

/**
 * Enemies whose trail has a cell inside the arc of a gap, with the column of the first such
 * cell (in the order the trail is walked: left to right, or top to bottom).
 */
export function enemiesInArcs(input: ArcInput): { id: number; col: number }[] {
  const { terrain, width, spawns, zone } = input;
  if (zone === undefined || !zone.includes(1))
    return enemiesOver(terrain, terrain, width, spawns, false);
  // By route (ADR 0012): the main route without the cells of the zone and the enemies outside
  // it; the zone alone, with its enemies and only the gaps with both borders.
  const inZone = (s: ArcSpawn): boolean => zone[s.row * width + s.col] === 1;
  const main = terrain.map((gid, i) => (zone[i] === 1 ? 0 : gid));
  const alternative = terrain.map((gid, i) => (zone[i] === 1 ? gid : 0));
  return [
    ...enemiesOver(
      main,
      terrain,
      width,
      spawns.filter((s) => !inZone(s)),
      false,
    ),
    ...enemiesOver(alternative, terrain, width, spawns.filter(inZone), true),
  ].sort((a, b) => a.id - b.id);
}

/** Enemies whose trail (on the whole `terrain`) crosses an arc of the gaps of `gapTerrain`. */
function enemiesOver(
  gapTerrain: readonly number[],
  terrain: readonly number[],
  width: number,
  spawns: readonly ArcSpawn[],
  bothBorders: boolean,
): { id: number; col: number }[] {
  const arcs = jumpArcs(gapTerrain, width, validatorReach().headroomRows, bothBorders);
  if (arcs.length === 0) return [];
  const inside = (col: number, row: number): boolean =>
    arcs.some(
      (arc) => col >= arc.cols[0] && col <= arc.cols[1] && row >= arc.rows[0] && row <= arc.rows[1],
    );
  const found: { id: number; col: number }[] = [];
  for (const spawn of spawns) {
    // ADR 0017: a `spike-timed` is an enemy whose trail is its cell; a `spike-drop`, one whose
    // trail is the column of its fall, down to the cell above the floor.
    if (spawn.type === "spike-timed" || spawn.type === "spike-drop") {
      const floor =
        spawn.type === "spike-drop"
          ? (dropFloorRow(terrain, width, spawn.col, spawn.row) ?? spawn.row + 1)
          : spawn.row + 1;
      for (let row = spawn.row; row < floor; row += 1) {
        if (inside(spawn.col, row)) {
          found.push({ id: spawn.id, col: spawn.col });
          break;
        }
      }
      continue;
    }
    if (!ENEMIES.has(spawn.type)) continue;
    const type = spawn.type as EnemyType; // checked by the set above
    const { first, last } = patrolSpan(type, spawn, terrain, width);
    const vertical = patrolAxis(type) === "y";
    for (let index = first; index <= last; index += 1) {
      const col = vertical ? spawn.col : index;
      if (inside(col, vertical ? index : spawn.row)) {
        found.push({ id: spawn.id, col });
        break;
      }
    }
  }
  return found;
}
