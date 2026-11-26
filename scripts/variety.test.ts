// The generated levels do not repeat themselves (ADR 0013, revision 1h4c): R1, R2 and R3 (revision 1h4d),
// and the route starts after 2 middle chunks without one (ADR 0016). Generated again from the
// chunks: `levels:check` keeps them equal to levels/generated/.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tierOf } from "../src/domain/curve.ts";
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
const tags = new Map(library.map((c) => [c.name, c.map.chunk?.tags ?? []]));
const levels = [...generateLevels(library, 100)].map(([n, made]) => {
  if (!made.ok) throw new Error(made.error);
  return { n, middles: made.chunks.slice(1, -1), exitFrom: made.exitFrom };
});

describe("variety of the generated levels (revision 1h4c)", () => {
  it("uses no middle chunk more than twice in a level (R1)", () => {
    for (const { n, middles } of levels) {
      const uses = new Map<string, number>();
      for (const name of middles) uses.set(name, (uses.get(name) ?? 0) + 1);
      const most = Math.max(...uses.values());
      expect(most, `level ${n}: ${middles.join(" ")}`).toBeLessThanOrEqual(2);
    }
  });

  it("repeats no run of 3 middle chunks, between levels or in one (R2)", () => {
    const seen = new Map<string, number>();
    for (const { n, middles } of levels) {
      for (let i = 0; i + 3 <= middles.length; i += 1) {
        const run = middles.slice(i, i + 3).join(" ");
        expect(seen.get(run), `level ${n} repeats "${run}"`).toBeUndefined();
        seen.set(run, n);
      }
    }
  });

  it("shares no chunk of the first two middle positions inside a block of 10 (R3)", () => {
    const seen = new Map<string, number>();
    for (const { n, middles } of levels) {
      for (const name of middles.slice(0, 2)) {
        const key = `${tierOf(n)}:${name}`;
        expect(
          seen.get(key),
          `level ${n} repeats ${name} of level ${seen.get(key)}`,
        ).toBeUndefined();
        seen.set(key, n);
      }
    }
  });

  it("enters the route after 2 middle chunks without one, and comes back in most levels", () => {
    for (const { n, middles } of levels) {
      const entry = middles.findIndex((name) => tags.get(name)?.includes("route-entry"));
      expect(entry, `level ${n}`).toBeGreaterThanOrEqual(2);
    }
    const withExit = levels.filter((l) => l.exitFrom !== null).length;
    expect(withExit, `${withExit} levels come back to the main route`).toBeGreaterThan(50);
  });
});
