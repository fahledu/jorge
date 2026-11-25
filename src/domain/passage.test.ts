import { describe, expect, it } from "vitest";
import {
  crossingSteps,
  waitingPassageCells,
  waitingPassageErrors,
  waitingWindowHolds,
} from "./passage.ts";
import { checkReachable } from "./reach.ts";
import { MAP_HEIGHT, type Spawn } from "./tmj.ts";

const GROUND = 23;
const SPIKE = 69;
const WIDTH = 14;

/**
 * A tunnel 14 columns wide (ADR 0016): ceiling on row 9, free rows 10 to 12, floor on 13 and
 * 14, the zone on rows 10 to 14. `floor` puts `^` (fixed spike) and `T` (spike-timed) on row
 * 12, and `D` (spike-drop) on row 10 above the same column.
 */
function tunnel(floor: string) {
  const terrain = Array<number>(WIDTH * MAP_HEIGHT).fill(0);
  const zone = new Uint8Array(WIDTH * MAP_HEIGHT);
  const spawns: Spawn[] = [];
  for (let col = 0; col < WIDTH; col += 1) {
    terrain[9 * WIDTH + col] = GROUND;
    terrain[13 * WIDTH + col] = GROUND;
    terrain[14 * WIDTH + col] = GROUND;
    for (let row = 10; row < MAP_HEIGHT; row += 1) zone[row * WIDTH + col] = 1;
    const ch = floor[col] ?? ".";
    if (ch === "^") terrain[12 * WIDTH + col] = SPIKE;
    const at = (type: Spawn["type"], row: number) =>
      spawns.push({ id: spawns.length + 1, type, x: col * 18 + 9, y: row * 18 + 9, col, row });
    if (ch === "T") at("spike-timed", 12);
    if (ch === "D") at("spike-drop", 10);
  }
  return { width: WIDTH, terrain, spawns, zone };
}

const cross = (map: ReturnType<typeof tunnel>, zone = true) =>
  checkReachable({
    width: map.width,
    terrain: map.terrain,
    spawns: map.spawns,
    start: { x: 9, y: 12 * 18 + 9 },
    flag: { x: (WIDTH - 1) * 18 + 9, y: 12 * 18 + 9 },
    ...(zone ? { zone: map.zone } : {}),
  }).ok;

describe("waiting passage (ADR 0017, revision 1h4)", () => {
  it("holds the lowered stretch: 72 steps against 3 crossings of 20", () => {
    expect(crossingSteps()).toBe(20);
    expect(waitingWindowHolds()).toBe(true);
    expect(waitingWindowHolds(59)).toBe(false);
    expect(waitingWindowHolds(72, 80)).toBe(false);
  });

  it("accepts a spike-timed with 2 free columns each side and crosses it walking", () => {
    const map = tunnel("......T.......");
    expect(waitingPassageErrors(map)).toEqual([]);
    expect(waitingPassageCells(map).size).toBe(1);
    expect(cross(map)).toBe(true);
  });

  it("fails with 1 free column on a side, naming the column", () => {
    expect(waitingPassageErrors(tunnel("....^.T.......")).map((e) => e.col)).toEqual([6]);
    expect(waitingPassageErrors(tunnel("......T.T.....")).map((e) => e.col)).toEqual([6, 8]);
    expect(waitingPassageErrors(tunnel(".....DT.......")).map((e) => e.col)).toEqual([6]);
    expect(waitingPassageErrors(tunnel("T.............")).map((e) => e.col)).toEqual([0]);
  });

  it("fails on two in a row and accepts two with 2 free columns between them", () => {
    expect(waitingPassageErrors(tunnel("....TT........")).length).toBe(2);
    expect(waitingPassageErrors(tunnel("...T..T.......")).length).toBe(0);
    expect(cross(tunnel("...T..T......."))).toBe(true);
  });

  it("keeps the spike-timed fixed without the zone, and a fixed spike in the tunnel blocks", () => {
    expect(cross(tunnel("......T......."), false)).toBe(false);
    expect(cross(tunnel("......^......."))).toBe(false);
  });
});
