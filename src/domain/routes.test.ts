import { describe, expect, it } from "vitest";
import {
  checkRouteBalance,
  checkRouteChunk,
  checkRoutes,
  entryPointsOf,
  routeTally,
  zoneMask,
} from "./routes.ts";
import type { Spawn, TmjMap } from "./tmj.ts";

/**
 * A 15-row map: `#` ground, `=` ground in the zone, `^` spike, `.` empty, `z` empty in the
 * zone, `S` start and `F` flag (empty, outside the zone, standing where drawn).
 */
function draw(rows: string[]) {
  if (rows.length !== 15) throw new Error(`15 rows expected, got ${rows.length}`);
  const width = (rows[0] as string).length;
  const terrain: number[] = [];
  const zone = new Uint8Array(width * 15);
  let start = { x: 0, y: 0 };
  let flag = { x: 0, y: 0 };
  const spawns: Spawn[] = [];
  rows.forEach((line, row) => {
    if (line.length !== width) throw new Error(`row ${row} is ${line.length} wide`);
    // `P` a cell of the track of a mover, `Q` of a faller: one platform per run (ADR 0017).
    for (const run of line.matchAll(/P+|Q+/g)) {
      const mover = run[0][0] === "P";
      spawns.push({
        id: spawns.length + 1,
        type: mover ? "mover" : "faller",
        x: run.index * 18 + 9,
        y: row * 18 + 9,
        col: run.index,
        row,
        length: mover ? 2 : run[0].length,
        ...(mover ? { travel: run[0].length - 2 } : {}),
      });
    }
    // `T` a spike-timed, `D` a spike-drop, each on one empty cell (ADR 0017).
    for (const one of line.matchAll(/[TD]/g)) {
      spawns.push({
        id: spawns.length + 1,
        type: one[0] === "T" ? "spike-timed" : "spike-drop",
        x: one.index * 18 + 9,
        y: row * 18 + 9,
        col: one.index,
        row,
      });
    }
    for (let col = 0; col < width; col += 1) {
      const ch = line[col] as string;
      terrain.push(ch === "#" || ch === "=" ? 23 : ch === "^" ? 69 : 0);
      if (ch === "=" || ch === "z") zone[row * width + col] = 1;
      const point = { x: col * 18 + 9, y: row * 18 + 9 };
      if (ch === "S") start = point;
      if (ch === "F") flag = point;
    }
  });
  return { width, terrain, zone, start, flag, spawns };
}

const band = "zzzzzzzzzzzzz";
const ground = "#".repeat(24);
/** High route: stair on column 5 to a band on row 6, a step on column 21, flag on 22. */
function high(edit: (rows: string[]) => void = () => {}): string[] {
  const rows = [
    ...Array.from({ length: 6 }, () => `.......${band}.z..`),
    ".......=============.z..",
    ".....................z..",
    ".....................=..",
    ".....#..................",
    ".....#..................",
    ".S...#................F.",
    ground,
    ground,
    ground,
  ];
  edit(rows);
  return rows;
}
const set = (rows: string[], row: number, col: number, text: string): void => {
  const line = rows[row] as string;
  rows[row] = line.slice(0, col) + text + line.slice(col + text.length);
};

describe("checkRoutes (ADR 0016)", () => {
  it("accepts a high route that only meets the main one on the column of the flag", () => {
    expect(checkRoutes(draw(high()))).toEqual({ ok: true, entries: [{ first: 5, last: 5 }] });
  });

  it("fails test 1 on a wall of 4 rows under the band, with the column", () => {
    const rows = high((r) => {
      for (let row = 8; row <= 11; row += 1) set(r, row, 12, "#");
    });
    expect(checkRoutes(draw(rows))).toEqual({ ok: false, test: 1, col: 11 });
  });

  it("fails test 2 on a gap of 4 in the band and accepts a gap of 3", () => {
    expect(checkRoutes(draw(high((r) => set(r, 6, 11, "zzzz"))))).toEqual({
      ok: false,
      test: 2,
      col: 7,
    });
    expect(checkRoutes(draw(high((r) => set(r, 6, 11, "zzz")))).ok).toBe(true);
  });

  it("fails test 3 on three separate stairs or none, and accepts two", () => {
    // A gap of 3 in the band over a second stair on column 13; a third stair on column 3.
    const two = high((r) => {
      set(r, 6, 12, "zzz");
      for (let row = 9; row <= 11; row += 1) set(r, row, 13, "#");
    });
    expect(checkRoutes(draw(two))).toEqual({
      ok: true,
      entries: [
        { first: 5, last: 5 },
        { first: 13, last: 13 },
      ],
    });
    const three = [...two];
    for (let row = 9; row <= 11; row += 1) set(three, row, 3, "#");
    expect(checkRoutes(draw(three))).toMatchObject({ ok: false, test: 3, col: 13 });
    const none = high((r) => {
      for (let row = 9; row <= 11; row += 1) set(r, row, 5, ".");
    });
    expect(checkRoutes(draw(none))).toMatchObject({ ok: false, test: 3 });
  });

  /**
   * Main ground under feet on row `feet` from column 0 to 9, then on row 13; a zone platform
   * 3 rows above the left feet, open over the drop.
   */
  function descent(feet: number): string[] {
    const platformRow = feet - 2;
    return Array.from({ length: 15 }, (_, row) => {
      let line = "";
      for (let col = 0; col < 24; col += 1) {
        const left = col <= 9;
        const solid = row >= (left ? feet + 1 : 13);
        const onPlatform = col >= 4 && col <= 21 && (col <= 8 || col >= 12);
        if (row === 12 && col === 22) line += "F";
        else if (row === feet && col === 1) line += "S";
        else if (solid) line += "#";
        else if (onPlatform && row === platformRow) line += "=";
        else if (onPlatform && row < platformRow) line += "z";
        else if (col >= 9 && col <= 11 && row < platformRow) line += "z";
        else line += ".";
      }
      return line;
    });
  }

  it("fails test 4 after a drop of 4 on the main route and accepts a drop of 3", () => {
    expect(checkRoutes(draw(descent(8)))).toMatchObject({ ok: false, test: 4, col: 10 });
    expect(checkRoutes(draw(descent(9))).ok).toBe(true);
  });

  it("fails test 5 on a well with walls of 4 rows, reachable, left of the entry", () => {
    const rows = high((r) => {
      for (let row = 8; row <= 13; row += 1) set(r, row, 0, "##..#");
      set(r, 7, 0, ".S...");
    });
    expect(checkRoutes(draw(rows))).toEqual({ ok: false, test: 5, col: 2 });
  });

  it("enters a tunnel by falling from feet on row 8 next to the hole, to feet on row 12", () => {
    // The flag sits on the floor of the tunnel; a step right of it leads back up.
    const tunnel = [
      ...Array.from({ length: 8 }, () => ".".repeat(24)),
      ".S......................",
      "######.###############..",
      "######zzzzzzzzzzzzzzzz.#",
      "######zzzzzzzzzzzzzzzz.#",
      "######zzzzzzzzzzzzzzzzF#",
      "######================##",
      "######================##",
    ];
    const map = draw(tunnel);
    const result = checkRoutes(map);
    expect(result.ok).toBe(true);
    // Both sides of the hole: one point each, two in all.
    expect(result.ok && result.entries).toEqual([
      { first: 2, last: 5 },
      { first: 7, last: 10 },
    ]);
  });
});

describe("checkRoutes with the platforms of ADR 0017", () => {
  it("fails test 5 on a well with walls of 4 rows under a faller, left of the entry", () => {
    const rows = high((r) => {
      for (let row = 9; row <= 13; row += 1) set(r, row, 0, "##..#");
      set(r, 8, 0, "##QQ#");
      set(r, 7, 0, ".S...");
    });
    expect(checkRoutes(draw(rows))).toEqual({ ok: false, test: 5, col: 2 });
  });

  it("accepts a faller needed over a gap that kills; without it, test 1 fails", () => {
    // 10 columns of ground before the high route (no band above: room to jump), with a pit
    // of 7 open to the bottom on columns 2 to 8.
    const pit = (middle: string) =>
      high((r) => set(r, 11, 1, ".")).map((line, row) => {
        if (row === 11) return `S.........${line}`;
        if (row === 12) return `##..${middle}..#${line}`;
        if (row > 12) return `##.......#${line}`;
        return `..........${line}`;
      });
    expect(checkRoutes(draw(pit("QQQ")))).toMatchObject({ ok: true });
    expect(checkRoutes(draw(pit("...")))).toMatchObject({ ok: false, test: 1 });
  });

  it("a mover is walked like ground on the main route", () => {
    const rows = high((r) => {
      set(r, 12, 10, "PPPPPP");
      set(r, 13, 10, "......");
      set(r, 14, 10, "......");
    });
    expect(checkRoutes(draw(rows)).ok).toBe(true);
  });
});

describe("entryPointsOf", () => {
  it("finds the stair of the high route on its own", () => {
    const { width, terrain, zone } = draw(high());
    expect(entryPointsOf(width, terrain, zone)).toEqual([{ first: 5, last: 5 }]);
  });
});

const chunkMap = (
  rows: string[],
  tags: string[],
  routeKind: "high" | "tunnel" = "high",
): TmjMap => {
  const { width, terrain, zone } = draw(rows);
  const routes = [];
  for (let i = 0; i < zone.length; i += 1) {
    if (zone[i] === 1) {
      routes.push({ id: i + 1, col: i % width, row: Math.floor(i / width), width: 1, height: 1 });
    }
  }
  return {
    kind: "chunk",
    width,
    height: 15,
    terrain,
    decor: terrain.map(() => 0),
    spawns: draw(rows).spawns,
    chunk: { difficulty: 1, entryRow: 12, exitRow: 12, tags, routeKind },
    routes,
  };
};

/** A `route` chunk of the high kind: the two bands of ADR 0016 straight across. */
function highChunk(): string[] {
  return [
    ...Array.from({ length: 6 }, () => "z".repeat(16)),
    "=".repeat(16),
    ...Array.from({ length: 5 }, () => ".".repeat(16)),
    "#".repeat(16),
    "#".repeat(16),
    "#".repeat(16),
  ];
}

describe("checkRouteChunk (ADR 0016)", () => {
  it("accepts the two bands straight across", () => {
    expect(checkRouteChunk(chunkMap(highChunk(), ["route"]))).toEqual([]);
  });

  it("fails a ground of the alternative on row 7 in the last column, with the column", () => {
    const rows = highChunk();
    set(rows, 6, 15, "z");
    set(rows, 7, 15, "=");
    const errors = checkRouteChunk(chunkMap(rows, ["route"]));
    expect(errors.map((e) => e.col)).toContain(15);
    expect(errors.some((e) => e.row === 7 && /solid|free/.test(e.message))).toBe(true);
  });

  it("fails a zone that goes down to row 7 at the edge", () => {
    const rows = highChunk();
    set(rows, 7, 0, "z");
    const errors = checkRouteChunk(chunkMap(rows, ["route"]));
    expect(errors).toContainEqual(expect.objectContaining({ col: 0, row: 7 }));
  });

  it("fails a standing place of the zone whose ground is outside it, with column and row", () => {
    const rows = highChunk();
    set(rows, 6, 8, "#");
    expect(checkRouteChunk(chunkMap(rows, ["route"]))).toEqual([
      { col: 8, row: 6, message: "the ground of a standing place of the zone is outside it" },
    ]);
  });

  it("checks only the right edge of a route-entry and the left one of a finish", () => {
    const rows = highChunk();
    set(rows, 6, 15, "z");
    expect(checkRouteChunk(chunkMap(rows, ["finish", "route"]))).toEqual([]);
    expect(checkRouteChunk(chunkMap(rows, ["route-entry"])).length).toBeGreaterThan(0);
    const entry = highChunk();
    for (let row = 0; row <= 6; row += 1) set(entry, row, 0, ".");
    expect(checkRouteChunk(chunkMap(entry, ["route-entry"]))).toEqual([]);
    const zoned = highChunk();
    expect(checkRouteChunk(chunkMap(zoned, ["route-entry"]))).toContainEqual(
      expect.objectContaining({ col: 0, message: "the left edge of a route-entry has no zone" }),
    );
  });

  it("fails a tunnel whose zone stops above row 14", () => {
    const rows = [
      ...Array.from({ length: 9 }, () => ".".repeat(16)),
      "#".repeat(16),
      ...Array.from({ length: 3 }, () => "z".repeat(16)),
      "=".repeat(16),
      "=".repeat(16),
    ];
    expect(checkRouteChunk(chunkMap(rows, ["route"], "tunnel"))).toEqual([]);
    set(rows, 14, 5, "#");
    expect(checkRouteChunk(chunkMap(rows, ["route"], "tunnel"))).toEqual([
      { col: 5, row: 14, message: "the zone of a tunnel goes down to row 14" },
    ]);
  });

  it("fails a track on the edge column of a high route (ADR 0017)", () => {
    const rows = highChunk();
    set(rows, 9, 10, "PPPP");
    expect(checkRouteChunk(chunkMap(rows, ["route"]))).toEqual([]);
    const edge = highChunk();
    set(edge, 9, 10, "PPPPPP");
    const errors = checkRouteChunk(chunkMap(edge, ["route"]));
    expect(errors).toContainEqual(
      expect.objectContaining({
        col: 15,
        row: 9,
        message: "edge column of a high route must be free here",
      }),
    );
  });

  it("fails a spike-drop on the edge column of a high route (ADR 0017)", () => {
    const inside = highChunk();
    set(inside, 7, 8, "D");
    expect(checkRouteChunk(chunkMap(inside, ["route"]))).toEqual([]);
    const edge = highChunk();
    set(edge, 7, 15, "D");
    expect(checkRouteChunk(chunkMap(edge, ["route"]))).toContainEqual(
      expect.objectContaining({
        col: 15,
        row: 7,
        message: "edge column of a high route must be free here",
      }),
    );
  });

  it("has nothing to check on a chunk without routeKind", () => {
    const map = chunkMap(highChunk(), ["route"]);
    expect(
      checkRouteChunk({
        ...map,
        chunk: { ...(map.chunk as NonNullable<TmjMap["chunk"]>), routeKind: null },
      }),
    ).toEqual([]);
  });
});

describe("routeTally and checkRouteBalance (ADR 0016)", () => {
  const width = 10;
  const zone = zoneMask(width, [{ id: 1, col: 0, row: 0, width, height: 5 }]);
  const spawn = (type: Spawn["type"], col: number, row: number): Spawn => ({
    id: 0,
    type,
    x: col * 18 + 9,
    y: row * 18 + 9,
    col,
    row,
  });
  const coins = (n: number, row: number) =>
    Array.from({ length: n }, (_, i) => spawn("coin", i, row));
  const terrain = new Array<number>(width * 15).fill(0);

  it("3 coins in the zone, 5 outside and the gem outside: does not pay more; the gem inside does", () => {
    const outside = [...coins(3, 2), ...coins(5, 10), spawn("secret", 6, 10)];
    expect(routeTally({ width, terrain, spawns: outside, zone }, 0, 9).paysMore).toBe(false);
    const inside = [...coins(3, 2), ...coins(5, 10), spawn("secret", 6, 2)];
    expect(routeTally({ width, terrain, spawns: inside, zone }, 0, 9).paysMore).toBe(true);
  });

  it("counts enemies and spikes by side, and only between the entry and the flag", () => {
    const spiked = [...terrain];
    spiked[11 * width + 4] = 69;
    const spawns = [spawn("walker", 3, 2), spawn("walker", 3, 11), spawn("flyer", 9, 11)];
    const tally = routeTally({ width, terrain: spiked, spawns, zone }, 2, 8);
    expect(tally.zone.danger).toBe(1);
    expect(tally.main.danger).toBe(2);
    expect(tally.lessDanger).toBe(true);
  });

  it("counts a spike-timed and a spike-drop as one spike each (ADR 0017)", () => {
    const spawns = [spawn("spike-timed", 3, 2), spawn("spike-drop", 4, 11), spawn("coin", 5, 11)];
    const tally = routeTally({ width, terrain, spawns, zone }, 0, 9);
    expect(tally.zone.danger).toBe(1);
    expect(tally.main.danger).toBe(1);
  });

  it("passes 40 levels paying more and fails 39 or 70; passes 25 with less danger, fails 24", () => {
    expect(checkRouteBalance(40, 25)).toEqual([]);
    expect(checkRouteBalance(69, 99)).toEqual([]);
    expect(checkRouteBalance(39, 25)).toHaveLength(1);
    expect(checkRouteBalance(70, 25)).toHaveLength(1);
    expect(checkRouteBalance(40, 24)).toHaveLength(1);
  });
});
