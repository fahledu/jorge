// How often the generated levels have the elements of ADR 0017 and springs (ADR 0013),
// revision 1h4. Generated again from the chunks: `levels:check` keeps them equal to
// levels/generated/.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateLevels, type LibraryChunk } from "../src/domain/generator.ts";
import { parseTmj } from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";

const repo = path.resolve(import.meta.dirname, "..");
const dir = path.join(repo, "levels/chunks");
const tileset = parseTsx(
  readFileSync(path.join(repo, "assets/kenney/Tiled/tileset-tiles.tsx"), "utf8"),
);
const library: LibraryChunk[] = readdirSync(dir)
  .filter((name) => name.endsWith(".tmj"))
  .map((name) => {
    const parsed = parseTmj(JSON.parse(readFileSync(path.join(dir, name), "utf8")), {
      kind: "chunk",
      file: name,
      tileset,
    });
    if (!parsed.ok) throw new Error(`${name}: ${JSON.stringify(parsed.errors)}`);
    return { name: name.slice(0, -".tmj".length), map: parsed.map };
  });
const widths = new Map(library.map((c) => [c.name, c.map.width]));
const MOVING: ReadonlySet<string> = new Set([
  "mover",
  "faller",
  "spike-timed",
  "spike-drop",
  "fireball",
]);

const generated = generateLevels(library, 100);
const levels = Array.from({ length: 99 }, (_, i) => {
  const n = i + 2;
  const made = generated.get(n) as NonNullable<ReturnType<typeof generated.get>>; // 2 to 100
  if (!made.ok) throw new Error(made.error);
  // Index of the chunk of each column: 0 is the start, the last one the finish.
  const starts: number[] = [];
  let col = 0;
  for (const name of made.chunks) {
    starts.push(col);
    col += widths.get(name) ?? 0;
  }
  const chunkOf = (c: number): number => starts.findLastIndex((s) => s <= c);
  const middles = made.chunks.length - 2;
  const movingChunks = new Set(
    made.map.spawns.filter((s) => MOVING.has(s.type)).map((s) => chunkOf(s.col)),
  );
  return {
    n,
    mover: made.map.spawns.some((s) => s.type === "mover"),
    moving: movingChunks.size > 0,
    // Middle chunks are 1 to `middles`; the second half starts after the first half of them.
    spread: movingChunks.size >= 2 && [...movingChunks].some((k) => k > Math.floor(middles / 2)),
    spring: made.map.spawns.some((s) => s.type === "spring"),
  };
});

const count = (from: number, to: number, has: (l: (typeof levels)[number]) => boolean) =>
  levels.filter((l) => l.n >= from && l.n <= to && has(l)).length;

describe("frequency over the generated levels (revision 1h4)", () => {
  it("has a mover in 5 or more of levels 11 to 20 (ADR 0017)", () => {
    const found = count(11, 20, (l) => l.mover);
    expect(found, `${found} of levels 11 to 20 with a mover`).toBeGreaterThanOrEqual(5);
  });

  it("has an element of ADR 0017 in 7 or more of levels 21 to 30", () => {
    const found = count(21, 30, (l) => l.moving);
    expect(found, `${found} of levels 21 to 30 with one`).toBeGreaterThanOrEqual(7);
  });

  it("spreads them over 2 chunks or more, one in the second half, in 63 of levels 31 to 100", () => {
    const found = count(31, 100, (l) => l.spread);
    expect(found, `${found} of 70 levels spread`).toBeGreaterThanOrEqual(63);
  });

  it("has a spring in 25 or more of the 99 generated levels (ADR 0013)", () => {
    const found = count(2, 100, (l) => l.spring);
    expect(found, `${found} levels with a spring`).toBeGreaterThanOrEqual(25);
  });
});
