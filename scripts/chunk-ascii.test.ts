import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { zoneMask } from "../src/domain/routes.ts";
import { type FileKind, parseTmj, type TmjMap } from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";
import { AsciiError, fromAscii, toAscii } from "./chunk-ascii.ts";

const repo = path.resolve(import.meta.dirname, "..");
const tileset = parseTsx(
  readFileSync(path.join(repo, "assets/kenney/Tiled/tileset-tiles.tsx"), "utf8"),
);

function load(rel: string, kind: FileKind): TmjMap {
  const parsed = parseTmj(JSON.parse(readFileSync(path.join(repo, rel), "utf8")), {
    kind,
    file: rel,
    tileset,
  });
  if (!parsed.ok) throw new Error(`${rel}: ${JSON.stringify(parsed.errors)}`);
  return parsed.map;
}

function reparse(tmj: string, kind: FileKind): TmjMap {
  const parsed = parseTmj(JSON.parse(tmj), { kind, file: "drawing.tmj", tileset });
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.map;
}

/** Spawn ids follow the drawing (row by row); compare the rest of each spawn. */
const spawnsOf = (map: TmjMap) =>
  map.spawns.map(({ id: _id, ...rest }) => rest).sort((a, b) => a.row - b.row || a.col - b.col);

const sources: { rel: string; kind: FileKind }[] = [
  ...readdirSync(path.join(repo, "levels/chunks"))
    .filter((name) => name.endsWith(".tmj"))
    .map((name) => ({ rel: `levels/chunks/${name}`, kind: "chunk" as const })),
  { rel: "levels/manual/001.tmj", kind: "manual" },
];

describe("chunk-ascii: round trip", () => {
  it.each(sources)("$rel goes to text and back without losing anything", ({ rel, kind }) => {
    const original = load(rel, kind);
    const name = path.basename(rel, ".tmj");
    const text = toAscii(original, name);
    const drawing = fromAscii(text);
    expect(drawing.name).toBe(name);
    expect(drawing.kind).toBe(kind);
    const back = reparse(drawing.tmj, kind);
    expect(back.width).toBe(original.width);
    expect(back.terrain).toEqual(original.terrain);
    expect(back.decor).toEqual(original.decor);
    expect(back.chunk).toEqual(original.chunk);
    expect(spawnsOf(back)).toEqual(spawnsOf(original));
    // The rectangles may differ from Tiled's; their union may not (plan 1h2).
    expect(zoneMask(back.width, back.routes)).toEqual(zoneMask(original.width, original.routes));
    // The text is a fixed point: drawing it again gives the same text and the same file.
    expect(toAscii(back, name)).toBe(text);
    expect(fromAscii(toAscii(back, name)).tmj).toBe(drawing.tmj);
  });

  it("writes the file as Tiled does: a row of the map per line of data", () => {
    const { tmj } = fromAscii(
      toAscii(load("levels/chunks/finish-high.tmj", "chunk"), "finish-high"),
    );
    expect(tmj.endsWith("}\n")).toBe(true);
    expect(tmj).toContain('"data": [\n        0,0,');
  });

  it("keeps minTier", () => {
    const text = toAscii(load("levels/chunks/finish-high.tmj", "chunk"), "finish-high").replace(
      "minTier\n",
      "minTier\n3,10=4\n",
    );
    const back = reparse(fromAscii(text).tmj, "chunk");
    expect(back.spawns.find((s) => s.col === 3 && s.row === 10)?.minTier).toBe(4);
    expect(toAscii(back, "finish-high")).toBe(text);
  });
});

describe("chunk-ascii: errors", () => {
  const base = toAscii(load("levels/chunks/finish-high.tmj", "chunk"), "finish-high");
  const lines = base.split("\n");
  const spawnsAt = lines.indexOf("spawns") + 1;

  it("names the line and column of an unknown spawn letter", () => {
    const edited = [...lines];
    edited[spawnsAt + 4] = `${"."}${"."}${"X"}${(edited[spawnsAt + 4] as string).slice(3)}`;
    expect(() => fromAscii(edited.join("\n"))).toThrow(AsciiError);
    expect(() => fromAscii(edited.join("\n"))).toThrow(
      `line ${spawnsAt + 5}, column 3: unknown spawn letter "X"`,
    );
  });

  it("names the line and column of an unknown terrain character", () => {
    const terrainAt = lines.indexOf("terrain") + 1;
    const edited = [...lines];
    edited[terrainAt + 2] = `?${(edited[terrainAt + 2] as string).slice(1)}`;
    expect(() => fromAscii(edited.join("\n"))).toThrow(
      `line ${terrainAt + 3}, column 1: unknown terrain character "?"`,
    );
  });

  it("rejects a grid with the wrong number of lines or a line of another width", () => {
    const short = [...lines];
    short.splice(spawnsAt, 1);
    expect(() => fromAscii(short.join("\n"))).toThrow(/has 14 lines, expected 15/);
    const wide = [...lines];
    wide[spawnsAt] = `${wide[spawnsAt]}.`;
    expect(() => fromAscii(wide.join("\n"))).toThrow(/is 21 wide, expected 20/);
  });

  it("reads routeKind and the routes grid, and rejects a wrong kind or character", () => {
    expect(base).toContain("routeKind: high\n");
    expect(base).toMatch(/\nroutes\nz{15}\.{5}\n/);
    expect(() => fromAscii(base.replace("routeKind: high", "routeKind: Tunnel"))).toThrow(
      /"routeKind" must be high or tunnel/,
    );
    expect(() => fromAscii(base.replace(/\nroutes\nz/, "\nroutes\nq"))).toThrow(
      /unknown routes character "q"/,
    );
  });

  it("merges a run of the routes grid with the equal run of the row above", () => {
    const tmj = JSON.parse(fromAscii(base).tmj);
    const rects = tmj.layers[3].objects.map(
      (o: { x: number; y: number; width: number; height: number }) =>
        [o.x, o.y, o.width, o.height].map((v) => v / 18),
    );
    expect(rects).toEqual([[0, 0, 15, 7]]);
    expect(tmj.nextlayerid).toBe(5);
  });

  it("rejects a minTier on a cell with no spawn and an unknown header", () => {
    expect(() => fromAscii(base.replace("minTier\n", "minTier\n0,0=3\n"))).toThrow(/no spawn/);
    expect(() => fromAscii(base.replace("tags:", "colour:"))).toThrow(/unknown header "colour"/);
  });

  it("rejects a platform line on a cell with no spawn or written otherwise (ADR 0017)", () => {
    expect(() => fromAscii(`${base}\nplatforms\n0,0 length=2 travel=3\n`)).toThrow(
      /platform on a cell with no spawn \(col 0, row 0\)/,
    );
    expect(() => fromAscii(`${base}\nplatforms\n0,0 travel=3 length=2\n`)).toThrow(
      /expected "col,row length=N \[travel=N\]"/,
    );
  });

  it("rejects a phase line on a cell with no spawn or written otherwise (ADR 0017)", () => {
    expect(() =>
      fromAscii(`${base}
phase
0,0=2
`),
    ).toThrow(/phase on a cell with no spawn \(col 0, row 0\)/);
    expect(() =>
      fromAscii(`${base}
phase
0,0 phase=2
`),
    ).toThrow(/expected "col,row=N"/);
  });

  it("does not draw a tile outside the base palette", () => {
    const map = load("levels/chunks/finish-high.tmj", "chunk");
    map.terrain[0] = 41;
    expect(() => toAscii(map, "finish-high")).toThrow(/GID 41 is not in the base palette/);
  });
});

describe("chunk-ascii: edges by the rule of the joins", () => {
  /** A drawing of 16 columns: `terrain` rows given from the bottom, the rest empty. */
  function draw(bottom: string[]): number[] {
    const empty = ".".repeat(16);
    const rows = [...Array<string>(15 - bottom.length).fill(empty), ...bottom];
    const grid = (fill: string[]) => fill.join("\n");
    const text = [
      "name: edges",
      "difficulty: 1",
      "entryRow: 12",
      "exitRow: 12",
      "tags: ",
      "",
      "terrain",
      grid(rows),
      "",
      "decor",
      grid(Array<string>(15).fill(empty)),
      "",
      "spawns",
      grid(Array<string>(15).fill(empty)),
      "",
      "minTier",
      "",
    ].join("\n");
    return reparse(fromAscii(text).tmj, "chunk").terrain;
  }
  const at = (terrain: number[], col: number, row: number) => terrain[row * 16 + col];

  it("puts grass on top and dirt below, with left, right and alone variants", () => {
    // Rows 11 to 14: a platform, a free row, the ground with a gap at col 5, the dirt.
    const terrain = draw([
      "..=====.........",
      "................",
      "#####.##########",
      "#####.##########",
    ]);
    expect(at(terrain, 0, 13)).toBe(23); // the edge of the map counts as ground: middle
    expect(at(terrain, 4, 13)).toBe(24); // gap on the right: right edge
    expect(at(terrain, 6, 13)).toBe(22); // gap on the left: left edge
    expect(at(terrain, 0, 14)).toBe(123);
    expect(at(terrain, 4, 14)).toBe(124);
    expect(at(terrain, 6, 14)).toBe(122);
    expect(at(terrain, 2, 11)).toBe(2); // platform: left edge, middle, right edge
    expect(at(terrain, 3, 11)).toBe(3);
    expect(at(terrain, 6, 11)).toBe(4);
  });

  it("draws a lone column and a spike", () => {
    const terrain = draw(["...#.^.#........"]);
    expect(at(terrain, 3, 14)).toBe(21);
    expect(at(terrain, 5, 14)).toBe(69);
  });
});
