import { describe, expect, it } from "vitest";
import { enemiesInArcs, jumpArcs } from "./arc.ts";
import { MAP_HEIGHT } from "./tmj.ts";

const GROUND = 23;
const SPIKE = 69;
const WIDTH = 24;
const HEADROOM = 5;

interface TerrainOptions {
  ground?: number;
  rightGround?: number;
  gap?: [number, number];
  extra?: [number, number][];
}

/** Ground on row `ground` everywhere but the gap columns 10 to 12 (by default). */
function terrain(options: TerrainOptions = {}): number[] {
  const { ground = 12, rightGround = ground, gap = [10, 12], extra = [] } = options;
  const data = new Array<number>(WIDTH * MAP_HEIGHT).fill(0);
  for (let col = 0; col < WIDTH; col += 1) {
    if (col >= gap[0] && col <= gap[1]) continue;
    for (let row = col < gap[0] ? ground : rightGround; row < MAP_HEIGHT; row += 1) {
      data[row * WIDTH + col] = GROUND;
    }
  }
  for (const [col, row] of extra) data[row * WIDTH + col] = GROUND;
  return data;
}

const spawn = (type: string, col: number, row: number, id = 1) => ({ id, type, col, row });
const check = (data: number[], spawns: ReturnType<typeof spawn>[]) =>
  enemiesInArcs({ terrain: data, width: WIDTH, spawns });

describe("jumpArcs", () => {
  it("makes the arc from the feet row minus the headroom down to the feet row", () => {
    expect(jumpArcs(terrain(), WIDTH, HEADROOM)).toEqual([{ cols: [10, 12], rows: [6, 11] }]);
  });

  it("starts at the higher border and is limited to row 0", () => {
    expect(jumpArcs(terrain({ rightGround: 9 }), WIDTH, HEADROOM)).toEqual([
      { cols: [10, 12], rows: [3, 11] },
    ]);
    expect(jumpArcs(terrain({ ground: 4 }), WIDTH, HEADROOM)[0]?.rows).toEqual([0, 3]);
  });

  it("splits the gap in two when a platform stands in a column", () => {
    const arcs = jumpArcs(terrain({ extra: [[11, 4]] }), WIDTH, HEADROOM);
    expect(arcs.map((a) => a.cols)).toEqual([
      [10, 10],
      [12, 12],
    ]);
    expect(arcs.map((a) => a.rows[0])).toEqual([0, 0]);
  });

  it("uses only the border that exists at the edge of the map", () => {
    const arcs = jumpArcs(terrain({ gap: [0, 2] }), WIDTH, HEADROOM);
    expect(arcs).toEqual([{ cols: [0, 2], rows: [6, 11] }]);
  });

  it("has no arc without a border or without a gap", () => {
    expect(jumpArcs(new Array<number>(WIDTH * MAP_HEIGHT).fill(0), WIDTH, HEADROOM)).toEqual([]);
    expect(jumpArcs(terrain({ gap: [30, 31] }), WIDTH, HEADROOM)).toEqual([]);
  });

  it("counts a gap with only spikes as a gap", () => {
    const data = terrain();
    for (let col = 10; col <= 12; col += 1) data[14 * WIDTH + col] = SPIKE;
    expect(jumpArcs(data, WIDTH, HEADROOM)).toEqual([{ cols: [10, 12], rows: [6, 11] }]);
  });
});

describe("enemiesInArcs", () => {
  it("fails a flyer over the gap with the first column of its trail in the arc", () => {
    expect(check(terrain(), [spawn("flyer", 11, 9)])).toEqual([{ id: 1, col: 10 }]);
    expect(check(terrain(), [spawn("flyer", 11, 6)])).toEqual([{ id: 1, col: 10 }]);
  });

  it("accepts a flyer above the arc", () => {
    expect(check(terrain(), [spawn("flyer", 11, 5)])).toEqual([]);
  });

  it("raises the arc when the right border is higher", () => {
    const data = terrain({ rightGround: 9 });
    expect(check(data, [spawn("flyer", 11, 4)])).toEqual([{ id: 1, col: 10 }]);
    expect(check(data, [spawn("flyer", 11, 2)])).toEqual([]);
  });

  it("checks the whole trail of a vertical flyer", () => {
    expect(check(terrain(), [spawn("flyer-v", 11, 2)])).toEqual([]);
    expect(check(terrain(), [spawn("flyer-v", 11, 3)])).toEqual([{ id: 1, col: 11 }]);
  });

  it("fails a flyer over a pit of spikes", () => {
    const data = terrain();
    for (let col = 10; col <= 12; col += 1) data[14 * WIDTH + col] = SPIKE;
    expect(check(data, [spawn("flyer", 11, 9)])).toEqual([{ id: 1, col: 10 }]);
  });

  it("accepts a walker on the landing and a flyer whose trail ends at the border", () => {
    expect(check(terrain(), [spawn("walker", 13, 11)])).toEqual([]);
    expect(check(terrain(), [spawn("flyer", 6, 9)])).toEqual([]);
  });

  it("ignores spawns that are not enemies and reports each enemy once", () => {
    const spawns = [spawn("coin", 11, 9, 1), spawn("flyer", 11, 9, 2), spawn("flyer", 12, 8, 3)];
    expect(check(terrain(), spawns)).toEqual([
      { id: 2, col: 10 },
      { id: 3, col: 10 },
    ]);
  });
});
