import { describe, expect, it } from "vitest";
import { middleChunkCount } from "./curve.ts";
import { isSolid } from "./enemies.ts";
import { fullLibrary, makeChunk, routeSet } from "./fixtures/chunks.ts";
import {
  type GeneratedLevel,
  generateLevel,
  generateLevels,
  type LibraryChunk,
  shortLibrary,
} from "./generator.ts";
import { createPrng, levelSeed } from "./prng.ts";
import { checkReachable } from "./reach.ts";
import { THEME_TILES } from "./tiles.ts";
import type { SpawnType } from "./tmj.ts";

const START = makeChunk("start", { tags: ["start"] });
/** Route chunks on row 12 and, for the tests of the joins, on row 14. */
const ROUTES = routeSet();
const ROUTES_14 = routeSet(14);
const ROUTE_NAMES = new Set(ROUTES.filter((c) => c.map.chunk?.routeKind).map((c) => c.name));
/** Middle chunks before the point of entry, the only ones the tests of plain chunks see. */
const plain = (level: ReturnType<typeof ok>): string[] =>
  middles(level).filter((name) => !ROUTE_NAMES.has(name));

function ok(level: GeneratedLevel) {
  if (!level.ok) throw new Error(level.error);
  return level;
}

const middles = (level: ReturnType<typeof ok>): string[] => level.chunks.slice(1, -1);
const count = (level: ReturnType<typeof ok>, type: SpawnType): number =>
  level.map.spawns.filter((s) => s.type === type).length;

/** A library whose start chunk carries the given spawns, with plain middles for every tier. */
function withStartSpawns(spawns: { type: SpawnType; col: number; minTier?: number }[]) {
  return [
    makeChunk("start", { tags: ["start"], width: 32, spawns }),
    ...fullLibrary().filter((c) => c.name !== "start"),
  ];
}

describe("generateLevel", () => {
  it("gives the same output for the same input", () => {
    expect(generateLevel(57, fullLibrary())).toEqual(generateLevel(57, fullLibrary()));
  });

  it("reads the library in name order, whatever the order it comes in", () => {
    expect(generateLevel(57, [...fullLibrary()].reverse())).toEqual(
      generateLevel(57, fullLibrary()),
    );
  });

  it("starts with the start chunk and ends with the finish of the route kind", () => {
    const level = ok(generateLevel(42, fullLibrary()));
    expect(level.chunks[0]).toBe("start");
    // With a route-exit the finish has no route; otherwise it is the one of the kind (1h4c).
    expect(level.chunks.at(-1)).toBe(
      level.exitFrom === null ? `finish-${level.routeKind}` : "finish",
    );
    expect(level.tier).toBe(5);
  });

  it("has 8 middle chunks on level 10 and 16 on level 100", () => {
    expect(middles(ok(generateLevel(10, fullLibrary())))).toHaveLength(8);
    expect(middles(ok(generateLevel(100, fullLibrary())))).toHaveLength(16);
  });

  it("never puts the same chunk twice in a row and stays in the difficulty range, on 100 levels", () => {
    for (let n = 1; n <= 100; n += 1) {
      const level = ok(generateLevel(n, fullLibrary()));
      level.chunks.forEach((name, i) => {
        if (i > 0) expect(name).not.toBe(level.chunks[i - 1]);
      });
      const tier = Math.ceil(n / 10);
      for (const name of middles(level)) {
        const difficulty = Number(/^[mht](\d+)/.exec(name)?.[1]);
        expect(difficulty).toBeGreaterThanOrEqual(Math.max(1, tier - 2));
        expect(difficulty).toBeLessThanOrEqual(Math.min(10, tier + 1));
      }
    }
  });

  it("refuses a chunk 3 rows above the previous exit and accepts 2 above or any below", () => {
    const library = [
      START,
      ...ROUTES,
      makeChunk("high", { entryRow: 9 }),
      makeChunk("step", { entryRow: 10, exitRow: 12 }),
      makeChunk("low", { entryRow: 14, exitRow: 12 }),
    ];
    const seen = new Set<string>();
    for (let n = 2; n <= 10; n += 1)
      for (const name of plain(ok(generateLevel(n, library)))) seen.add(name);
    expect(seen).toEqual(new Set(["step", "low"]));
  });

  it("draws only the difficulty-8 chunks on tier 10 when nothing else is in the difficulty range", () => {
    // Eight of them: a level of tier 10 has up to 14 middle chunks off the route, each used
    // twice at most (R1, revision 1h4c).
    const eight = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const library = [START, ...ROUTES, ...eight.map((name) => makeChunk(name, { difficulty: 8 }))];
    const seen = new Set<string>();
    for (let n = 91; n <= 100; n += 1) {
      const drawn = plain(ok(generateLevel(n, library)));
      for (const name of drawn) seen.add(name);
      drawn.forEach((name, i) => {
        if (i > 0) expect(name).not.toBe(drawn[i - 1]);
      });
    }
    for (const name of seen) expect(eight).toContain(name);
  });

  it("fails naming the position and the route when no chunk fits, after 20 attempts", () => {
    const steep = routeSet().map((c) =>
      c.map.chunk?.tags.includes("route") === true && !c.map.chunk.tags.includes("finish")
        ? makeChunk(c.name, {
            difficulty: c.map.chunk.difficulty,
            entryRow: 5,
            routeKind: "high",
            tags: ["route"],
          })
        : c,
    );
    const level = generateLevel(2, [START, ...steep, makeChunk("a"), makeChunk("b")]);
    expect(level).toMatchObject({
      ok: false,
      error:
        /^level 2 \(tier 1\): no chunk fits middle position \d of the high route after h1e \(exitRow 12\), after 20 attempts$/,
    });
  });

  it("fails with the level and the tier when the difficulty range is empty", () => {
    const level = generateLevel(100, [START, ...ROUTES, makeChunk("a", { difficulty: 7 })]);
    expect(level).toEqual({
      ok: false,
      error: "level 100 (tier 10): no middle chunk with difficulty 8 to 10",
    });
  });

  it("fails on a chunk with both tags, without a finish and without a start", () => {
    const both = makeChunk("both", { tags: ["start", "finish"] });
    expect(generateLevel(2, [...fullLibrary(), both])).toEqual({
      ok: false,
      error: 'chunk both has both the "start" and "finish" tags',
    });
    const noFinish = fullLibrary().filter((c) => c.name !== "finish-tunnel");
    expect(generateLevel(2, noFinish)).toEqual({
      ok: false,
      error: 'level 2 (tier 1): no "finish" chunk with routeKind tunnel',
    });
    const noStart = fullLibrary().filter((c) => c.name !== "start");
    expect(generateLevel(2, noStart)).toMatchObject({ ok: false, error: /"start" tag/ });
  });

  it("fails on a chunk without chunk properties", () => {
    const manual: LibraryChunk = { name: "odd", map: { ...START.map, chunk: null } };
    expect(generateLevel(2, [manual])).toEqual({
      ok: false,
      error: "chunk odd has no chunk properties",
    });
  });

  it("keeps round(density × enemies) enemies: 4 of 5 on level 2, 13 of 16 on level 10, 10 of 10 on 100", () => {
    const five = [2, 4, 6, 8, 10].map((col) => ({ type: "walker" as const, col }));
    expect(count(ok(generateLevel(2, withStartSpawns(five))), "walker")).toBe(4);
    const ten = [2, 4, 6, 8, 10, 12, 14, 18, 20, 22].map((col) => ({
      type: "walker" as const,
      col,
    }));
    expect(count(ok(generateLevel(100, withStartSpawns(ten))), "walker")).toBe(10);
    // Level 10: density 0.818, 16 walkers eligible.
    const sixteen = Array.from({ length: 16 }, (_, i) => ({ type: "walker" as const, col: i }));
    const library = [
      makeChunk("start", { tags: ["start"], width: 32, spawns: sixteen }),
      ...fullLibrary().filter((c) => c.name !== "start"),
    ];
    expect(count(ok(generateLevel(10, library)), "walker")).toBe(13);
  });

  it("turns flyers on from tier 3: off on level 20, eligible on 21", () => {
    const flyers = [2, 6, 10, 14].map((col) => ({ type: "flyer" as const, col }));
    expect(count(ok(generateLevel(20, withStartSpawns(flyers))), "flyer")).toBe(0);
    // Density 0.84 on level 21: round(0.84 × 4) = 3.
    expect(count(ok(generateLevel(21, withStartSpawns(flyers))), "flyer")).toBe(3);
  });

  it("turns a coin with minTier 4 off on level 30 and on on 31", () => {
    const coin = [{ type: "coin" as const, col: 5, minTier: 4 }];
    expect(count(ok(generateLevel(30, withStartSpawns(coin))), "coin")).toBe(0);
    const level = ok(generateLevel(31, withStartSpawns(coin)));
    expect(count(level, "coin")).toBe(1);
    expect(level.map.spawns.some((s) => s.minTier !== undefined)).toBe(false);
  });

  it("numbers the spawns from 1 and shifts them by the chunk offset", () => {
    const library = [
      START,
      ...ROUTES.filter((c) => c.name !== "finish-high"),
      makeChunk("finish-high", {
        tags: ["finish", "route"],
        routeKind: "high",
        spawns: [{ type: "coin", col: 3 }],
      }),
      makeChunk("a", { spawns: [{ type: "coin", col: 4 }] }),
      makeChunk("b", { spawns: [{ type: "heart", col: 5 }] }),
    ];
    const level = ok(generateLevel(2, library));
    expect(level.map.spawns.length).toBeGreaterThan(3);
    expect(level.map.spawns.map((s) => s.id)).toEqual(
      level.map.spawns.map((_, index) => index + 1),
    );
    const flag = level.map.spawns.find((s) => s.type === "flag");
    // Finish chunk is the last 16 columns; its flag sits on column 14 of the chunk.
    expect(flag?.x).toBe((level.map.width - 16 + 14) * 18 + 9);
    expect(flag?.col).toBe(level.map.width - 2);
  });

  it("redraws grass and dirt edges at the joins and leaves other tiles alone", () => {
    const start = makeChunk("start", { tags: ["start"] });
    start.map.terrain[11 * 16 + 15] = 69; // spike on the last column, above the grass
    const library = [
      start,
      ...ROUTES_14,
      makeChunk("a", { entryRow: 14 }),
      makeChunk("b", { entryRow: 14 }),
    ];
    const { map } = ok(generateLevel(2, library));
    const at = (col: number, row: number): number => map.terrain[row * map.width + col] ?? -1;
    // Start ends at column 15 with ground on row 12; the next chunk begins lower (row 14).
    expect(at(15, 12)).toBe(24); // grass, right edge
    expect(at(15, 13)).toBe(124); // dirt, right edge
    expect(at(15, 14)).toBe(123); // dirt with ground on both sides stays the middle
    expect(at(15, 11)).toBe(69);
    expect(at(16, 14)).toBe(23); // grass of the next chunk, ground on the left
  });

  it("makes a lone column when both sides are empty", () => {
    const pillar = makeChunk("start", { tags: ["start"] });
    const library = [
      pillar,
      ...ROUTES_14,
      makeChunk("a", { entryRow: 14 }),
      makeChunk("b", { entryRow: 14 }),
    ];
    pillar.map.terrain[12 * 16 + 14] = 0; // empty left of the last column at row 12
    const { map } = ok(generateLevel(2, library));
    expect(map.terrain[12 * map.width + 15]).toBe(21);
  });
});

describe("alternative route (ADR 0016)", () => {
  /** The position of the entry the level's own sequence gives on the first attempt. */
  const expectedEntry = (n: number): number => {
    const random = createPrng(levelSeed(n));
    random(); // start chunk
    random(); // kind
    const length = 2 + Math.floor(random() * 4);
    return 3 + Math.floor(random() * (middleChunkCount(n) - length - 1));
  };
  const kindOf = (name: string): string => (name.startsWith("t") ? "tunnel" : "high");

  it("draws a high route on tier 1 and still uses one value for the kind", () => {
    for (const n of [2, 5, 10]) {
      const level = ok(generateLevel(n, fullLibrary()));
      expect(level.routeKind).toBe("high");
      expect(middles(level).findIndex((name) => /e$/.test(name)) + 1).toBe(expectedEntry(n));
    }
  });

  it("puts the entry after 2 chunks off the route and the route 2 to 5 long (revision 1h4c)", () => {
    for (let n = 1; n <= 100; n += 1) {
      const level = ok(generateLevel(n, fullLibrary()));
      const inner = middles(level);
      const p = inner.findIndex((name) => /e$/.test(name)) + 1;
      const exit = inner.findIndex((name) => /x$/.test(name)) + 1;
      const last = exit > 0 ? exit : inner.length;
      expect(p, `level ${n}`).toBeGreaterThanOrEqual(3);
      expect(last - p + 1, `level ${n}`).toBeGreaterThanOrEqual(2);
      expect(last - p + 1, `level ${n}`).toBeLessThanOrEqual(5);
      if (exit > 0) expect(exit, `level ${n}`).toBeLessThan(inner.length);
    }
    expect(middleChunkCount(100)).toBe(16);
  });

  it("goes plain, entry, route chunks, then exit and plain or the finish, of one kind", () => {
    for (let n = 1; n <= 100; n += 1) {
      const level = ok(generateLevel(n, fullLibrary()));
      const inner = middles(level);
      const p = inner.findIndex((name) => /e$/.test(name));
      const x = inner.findIndex((name) => /x$/.test(name));
      inner.forEach((name, i) => {
        if (i < p || (x >= 0 && i > x)) expect(name, `level ${n}`).toMatch(/^m/);
        else if (i === p) expect(name).toMatch(/^[ht]\d+e$/);
        else if (i === x) expect(name).toMatch(/^[ht]\d+x$/);
        else expect(name).toMatch(/^[ht]\d+[ab]$/);
        if (i >= p && (x < 0 || i <= x)) expect(kindOf(name)).toBe(level.routeKind);
      });
      expect(level.chunks.at(-1)).toBe(x >= 0 ? "finish" : `finish-${level.routeKind}`);
      if (n <= 10) expect(level.routeKind).toBe("high");
    }
    const kinds = new Set(
      Array.from({ length: 90 }, (_, i) => ok(generateLevel(i + 11, fullLibrary())).routeKind),
    );
    expect(kinds).toEqual(new Set(["high", "tunnel"]));
  });

  it("shifts the rectangles of the zone by the chunk offset and numbers them from 1", () => {
    const level = ok(generateLevel(42, fullLibrary()));
    const routeChunks = level.chunks.filter((name) => ROUTE_NAMES.has(name));
    expect(level.map.routes).toHaveLength(routeChunks.length);
    level.map.routes.forEach((r, i) => {
      expect(r.id).toBe(i + 1);
      expect(r.col % 16).toBe(0);
    });
    const first = level.chunks.findIndex((name) => ROUTE_NAMES.has(name));
    expect(level.map.routes[0]?.col).toBe(first * 16);
  });

  it("fails without a tunnel entry in the difficulty range of tier 2, naming the tier and the kind", () => {
    const library = fullLibrary().filter((c) => !/^t[234]e$/.test(c.name));
    expect(generateLevel(11, library)).toEqual({
      ok: false,
      error:
        "level 11 (tier 2): the tunnel route needs 1 route-entry and 2 route chunks with difficulty 1 to 3; found 0 and 4",
    });
  });

  it("fails on tier 1 with a single high route chunk, and without a tunnel finish", () => {
    // Tier 1 draws from difficulties 1 and 2: one high route chunk left in that window.
    const one = fullLibrary().filter((c) => !["h1b", "h2a", "h2b"].includes(c.name));
    expect(generateLevel(2, one)).toMatchObject({ ok: false, error: /high route needs/ });
    const noFinish = fullLibrary().filter((c) => c.name !== "finish-tunnel");
    expect(generateLevel(50, noFinish)).toMatchObject({ ok: false, error: /routeKind tunnel/ });
  });
});

describe("new enemies, secret item and theme (plan 1g2)", () => {
  const dense = (types: SpawnType[], minTier?: number) =>
    withStartSpawns(
      types.map((type, i) => ({
        type,
        col: 3 + i * 2,
        ...(minTier === undefined ? {} : { minTier }),
      })),
    );

  it("turns the spiky on from tier 4 and the vertical flyer from tier 5", () => {
    const library = dense(["spiky", "flyer-v"]);
    for (const [level, spiky, flyerV] of [
      [30, 0, 0],
      [31, 1, 0],
      [40, 1, 0],
      [41, 1, 1],
    ] as const) {
      const made = ok(generateLevel(level, library));
      // Density may switch them off; use a level count that proves eligibility instead.
      expect(count(made, "spiky")).toBeLessThanOrEqual(spiky);
      expect(count(made, "flyer-v")).toBeLessThanOrEqual(flyerV);
    }
    let seenSpiky = 0;
    let seenFlyerV = 0;
    for (let n = 31; n <= 100; n += 1) {
      const made = ok(generateLevel(n, library));
      seenSpiky += count(made, "spiky");
      if (n <= 40) expect(count(made, "flyer-v")).toBe(0);
      else seenFlyerV += count(made, "flyer-v");
    }
    expect(seenSpiky).toBeGreaterThan(0);
    expect(seenFlyerV).toBeGreaterThan(0);
  });

  it("counts the new enemies in the density", () => {
    const library = dense(["walker", "walker", "walker", "walker", "walker"]);
    expect(count(ok(generateLevel(2, library)), "walker")).toBe(4);
    const mixed = dense(["walker", "walker", "spiky", "spiky", "flyer-v"]);
    const made = ok(generateLevel(100, mixed));
    const enemies = ["walker", "spiky", "flyer-v"].reduce(
      (sum, t) => sum + count(made, t as SpawnType),
      0,
    );
    expect(enemies).toBe(5);
  });

  it("keeps at most one secret item, the same in two generations", () => {
    const library = dense(["secret", "secret", "secret"]);
    const first = ok(generateLevel(2, library));
    expect(count(first, "secret")).toBe(1);
    expect(ok(generateLevel(2, library)).map.spawns).toEqual(first.map.spawns);
    expect(count(ok(generateLevel(2, dense(["secret"]))), "secret")).toBe(1);
    expect(count(ok(generateLevel(2, dense([]))), "secret")).toBe(0);
  });

  it("does not use a secret item below its minTier", () => {
    expect(count(ok(generateLevel(40, dense(["secret"], 5))), "secret")).toBe(0);
    expect(count(ok(generateLevel(41, dense(["secret"], 5))), "secret")).toBe(1);
  });

  it("a secret item does not change which enemies are active", () => {
    const enemies = (types: SpawnType[]) =>
      ok(generateLevel(60, dense(types))).map.spawns.filter((s) => s.type === "walker").length;
    const base: SpawnType[] = ["walker", "walker", "walker", "walker"];
    expect(enemies([...base, "secret"])).toBe(enemies(base));
    const a = ok(generateLevel(60, dense(base))).map.spawns.filter((s) => s.type === "walker");
    const b = ok(generateLevel(60, dense([...base, "secret"]))).map.spawns.filter(
      (s) => s.type === "walker",
    );
    expect(b.map((s) => s.col)).toEqual(a.map((s) => s.col));
  });

  it("the same level in the desert with another table: same solids, other tiles", () => {
    const desert = ok(generateLevel(35, fullLibrary())).map;
    const other = new Map(THEME_TILES.desert);
    other.set(23, 64);
    const changed = ok(generateLevel(35, fullLibrary(), { ...THEME_TILES, desert: other })).map;
    const solid = (gids: number[]) => gids.map((g) => (g === 0 ? 0 : 1));
    expect(solid(changed.terrain)).toEqual(solid(desert.terrain));
    expect(changed.terrain).not.toEqual(desert.terrain);
    expect(ok(generateLevel(5, fullLibrary())).map.terrain).toContain(23);
    expect(desert.terrain).not.toContain(23);
  });

  it("changing only one theme's table changes only its 10 levels", () => {
    const library = fullLibrary();
    const normal = Array.from({ length: 100 }, (_, i) =>
      ok(generateLevel(i + 1, library)).map.terrain.join(),
    );
    const changedWith = (theme: "desert" | "farm", from: number, to: number): number[] => {
      const other = new Map(THEME_TILES[theme]);
      other.set(from, to);
      const changed: number[] = [];
      for (let n = 1; n <= 100; n += 1) {
        const made = ok(generateLevel(n, library, { ...THEME_TILES, [theme]: other }));
        if (made.map.terrain.join() !== normal[n - 1]) changed.push(n);
      }
      return changed;
    };
    expect(changedWith("desert", 23, 64)).toEqual(Array.from({ length: 10 }, (_, i) => 31 + i));
    expect(changedWith("farm", 23, 197)).toEqual(Array.from({ length: 10 }, (_, i) => 21 + i));
  });

  it("the same chunks in the meadow, the farm and the factory: same solids, same reach", () => {
    const solid = (gids: number[]) => gids.map((g) => (isSolid(g) ? 1 : g === 0 ? 0 : 2));
    const library = fullLibrary();
    const farm = ok(generateLevel(25, library)).map;
    const meadowTables = { ...THEME_TILES, farm: THEME_TILES.meadow, factory: THEME_TILES.meadow };
    const asMeadow = ok(generateLevel(25, library, meadowTables)).map;
    expect(solid(farm.terrain)).toEqual(solid(asMeadow.terrain));
    expect(farm.terrain.some((g) => g > 180)).toBe(true);
    const factory = ok(generateLevel(55, library)).map;
    const factoryAsMeadow = ok(generateLevel(55, library, meadowTables)).map;
    expect(solid(factory.terrain)).toEqual(solid(factoryAsMeadow.terrain));
    const reach = (map: typeof farm) => {
      const start = map.spawns.find((s) => s.type === "start");
      const flag = map.spawns.find((s) => s.type === "flag");
      if (!start || !flag) throw new Error("no start or flag");
      return checkReachable({ width: map.width, terrain: map.terrain, start, flag });
    };
    expect(reach(farm)).toEqual(reach(asMeadow));
    expect(reach(factory)).toEqual(reach(factoryAsMeadow));
  });

  it("fails with a theme that has no table", () => {
    const made = generateLevel(35, fullLibrary(), {});
    expect(made.ok).toBe(false);
  });
});

describe("hearts (ADR 0013, plan 1h)", () => {
  const heartsOf = (level: ReturnType<typeof ok>) =>
    level.map.spawns.filter((s) => s.type === "heart");
  /** Index of the chunk (start = 0) that holds a column of the joined level. */
  const chunkIndexAt = (level: ReturnType<typeof ok>, col: number): number => {
    let offset = 0;
    for (let i = 0; i < level.chunks.length; i += 1) {
      offset += 16; // every fixture chunk is 16 columns wide
      if (col < offset) return i;
    }
    return -1;
  };

  it("keeps 1 heart on level 10, 2 on level 31 and 4 on level 100, in distinct chunks", () => {
    for (const [n, expected] of [
      [2, 1],
      [10, 1],
      [31, 2],
      [100, 4],
    ] as const) {
      const level = ok(generateLevel(n, fullLibrary()));
      const hearts = heartsOf(level);
      expect(hearts, `level ${n}`).toHaveLength(expected);
      const chunkIndexes = hearts.map((h) => chunkIndexAt(level, h.col));
      expect(new Set(chunkIndexes).size).toBe(expected);
    }
  });

  it("never keeps a heart in the first two middle chunks, on 100 levels", () => {
    for (let n = 1; n <= 100; n += 1) {
      const level = ok(generateLevel(n, fullLibrary()));
      for (const heart of heartsOf(level)) {
        expect(chunkIndexAt(level, heart.col), `level ${n}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("draws the hearts with the level's own sequence, the same in two generations", () => {
    expect(heartsOf(ok(generateLevel(77, fullLibrary())))).toEqual(
      heartsOf(ok(generateLevel(77, fullLibrary()))),
    );
  });

  it("fails on a middle chunk without a heart or with two, naming the file", () => {
    const none = [...fullLibrary(), makeChunk("bare", { hearts: false })];
    expect(generateLevel(2, none)).toEqual({
      ok: false,
      error: "chunk bare has 0 hearts; a middle chunk has 1",
    });
    const two = [
      ...fullLibrary(),
      makeChunk("pair", {
        spawns: [
          { type: "heart", col: 3 },
          { type: "heart", col: 9 },
        ],
      }),
    ];
    expect(generateLevel(2, two)).toEqual({
      ok: false,
      error: "chunk pair has 2 hearts; a middle chunk has 1",
    });
  });

  it("fails on a start or finish chunk with a heart", () => {
    const start = makeChunk("start", { tags: ["start"], spawns: [{ type: "heart", col: 5 }] });
    const library = [start, ...fullLibrary().filter((c) => c.name !== "start")];
    expect(generateLevel(2, library)).toEqual({
      ok: false,
      error: "chunk start is a start or finish chunk and has a heart",
    });
    const finish = makeChunk("finish", { tags: ["finish"], spawns: [{ type: "heart", col: 5 }] });
    const other = [finish, ...fullLibrary()];
    expect(generateLevel(2, other)).toMatchObject({
      ok: false,
      error: /finish chunk and has a heart/,
    });
  });
});

describe("first two middle positions and the short library (ADR 0013, revision 1h4d)", () => {
  const plainChunks = (count: number, difficulty: number): LibraryChunk[] =>
    Array.from({ length: count }, (_, i) =>
      makeChunk(`p${difficulty}-${String(i).padStart(2, "0")}`, { difficulty }),
    );

  it("shares no chunk of the first two middle positions inside a block of 10 (R3)", () => {
    const library = [...fullLibrary(), ...plainChunks(28, 1)];
    const levels = generateLevels(library, 10);
    const seen = new Map<string, number>();
    for (const [n, level] of levels) {
      const { chunks } = ok(level);
      for (const name of chunks.slice(1, 3)) {
        expect(seen.get(name), `level ${n} repeats ${name} from level ${seen.get(name)}`).toBe(
          undefined,
        );
        seen.set(name, n);
      }
    }
    expect(levels.size).toBe(9);
  });

  it("lets the next block reuse them", () => {
    const library = [...fullLibrary(), ...plainChunks(28, 1)];
    const levels = generateLevels(library, 12);
    expect(ok(levels.get(11) as GeneratedLevel).chunks.length).toBeGreaterThan(3);
    expect(ok(levels.get(12) as GeneratedLevel).chunks.length).toBeGreaterThan(3);
  });

  it("counts the library before drawing: 18 in tier 1 and 20 in the others", () => {
    const short = [START, ...ROUTES, ...plainChunks(11, 1)];
    const message =
      "tier 1: the first two middle positions need 18 distinct middle chunks with difficulty 1 to 2 that fit after a start chunk; found 11 (7 missing)";
    expect(shortLibrary(short, 1, 9)).toBe(message);
    const levels = generateLevels(short, 10);
    expect(levels.get(2)).toEqual({ ok: false, error: message });
    expect(levels.has(3)).toBe(false);
    expect(shortLibrary([START, ...ROUTES, ...plainChunks(20, 8)], 10, 10)).toBeNull();
    expect(shortLibrary([START, ...ROUTES, ...plainChunks(19, 8)], 10, 10)).toBe(
      "tier 10: the first two middle positions need 20 distinct middle chunks with difficulty 8 to 10 that fit after a start chunk; found 19 (1 missing)",
    );
  });
});
