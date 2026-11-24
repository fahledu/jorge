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

describe("enemiesInArcs by route (ADR 0012, revision 1h2)", () => {
  /** `#` ground, `=` ground in the zone, `z` empty in the zone, `.` empty. */
  function draw(rows: string[]) {
    const width = (rows[0] as string).length;
    const data: number[] = [];
    const zone = new Uint8Array(width * MAP_HEIGHT);
    rows.forEach((line, row) => {
      for (let col = 0; col < width; col += 1) {
        const ch = line[col] as string;
        data.push(ch === "#" || ch === "=" ? GROUND : 0);
        if (ch === "=" || ch === "z") zone[row * width + col] = 1;
      }
    });
    return { terrain: data, width, zone };
  }
  const rows = (top: string[], bottom: string[]) => [...top, ...bottom];

  // Main on row 9 over a tunnel (zone rows 10 to 14), with a hole of 3 over the tunnel.
  const tunnel = draw(
    rows(
      Array.from({ length: 9 }, () => ".".repeat(20)),
      [
        "########...#########",
        "z".repeat(20),
        "z".repeat(20),
        "z".repeat(20),
        "=".repeat(20),
        "=".repeat(20),
      ],
    ),
  );

  it("fails a flyer of the main route 2 rows above a hole of 3 over the tunnel", () => {
    const flyer = { id: 7, type: "flyer", col: 9, row: 6 };
    expect(enemiesInArcs({ ...tunnel, spawns: [flyer] })).toEqual([{ id: 7, col: 8 }]);
    // Without the check by route the hole is no gap: the tunnel floor is below it.
    expect(enemiesInArcs({ terrain: tunnel.terrain, width: 20, spawns: [flyer] })).toEqual([]);
  });

  // High band on row 6 (zone rows 0 to 6) with a gap of 3, the main ground whole below.
  const band = draw([
    ...Array.from({ length: 6 }, () => "z".repeat(20)),
    "========zzz=========",
    ...Array.from({ length: 5 }, () => ".".repeat(20)),
    "#".repeat(20),
    "#".repeat(20),
    "#".repeat(20),
  ]);

  it("fails a flyer of the zone 2 rows above a gap of 3 in the band", () => {
    const flyer = { id: 3, type: "flyer", col: 9, row: 3 };
    expect(enemiesInArcs({ ...band, spawns: [flyer] })).toEqual([{ id: 3, col: 8 }]);
  });

  it("accepts a walker of the main route under the band, away from a gap of the main route", () => {
    const walker = { id: 4, type: "walker", col: 15, row: 11 };
    expect(enemiesInArcs({ ...band, spawns: [walker] })).toEqual([]);
  });
});

describe("enemiesInArcs with the platforms of ADR 0017", () => {
  it("a mover does not cover the gap: a flyer 2 rows above a gap of 6 it crosses fails", () => {
    const gap6 = terrain({ gap: [9, 14] });
    const mover = { ...spawn("mover", 9, 12, 2), length: 3, travel: 3 };
    expect(check(gap6, [mover, spawn("flyer", 11, 9)])).toEqual([{ id: 1, col: 9 }]);
  });
});

describe("enemiesInArcs with the spikes of ADR 0017", () => {
  it("accepts a spike-timed on the ground next to a gap", () => {
    expect(
      check(terrain(), [spawn("spike-timed", 9, 11), spawn("spike-timed", 13, 11, 2)]),
    ).toEqual([]);
  });

  it("accepts a spike-drop over the landing border of a gap: its column has a floor", () => {
    const ceiling = terrain({ extra: [[13, 7]] });
    expect(check(ceiling, [spawn("spike-drop", 13, 8)])).toEqual([]);
  });

  it("counts the cell of a spike-timed and the column of a spike-drop as their trail", () => {
    // The ground and the ceiling of column 5 are in the zone: on the main route, it is a gap.
    const data = terrain({ extra: [[5, 7]] });
    const zone = new Uint8Array(WIDTH * MAP_HEIGHT);
    for (const row of [7, 12, 13, 14]) zone[row * WIDTH + 5] = 1;
    const spikes = [spawn("spike-timed", 5, 11), spawn("spike-drop", 5, 8, 2)];
    expect(enemiesInArcs({ terrain: data, width: WIDTH, spawns: spikes, zone })).toEqual([
      { id: 1, col: 5 },
      { id: 2, col: 5 },
    ]);
  });
});
