// Alternative routes over the 99 generated levels (ADR 0016): every level has one, levels 2
// to 10 go high, 11 to 100 use both kinds, and reward and danger vary within the ranges.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateLevels, type LibraryChunk } from "../src/domain/generator.ts";
import { checkRouteBalance, checkRoutes, routeTally, zoneMask } from "../src/domain/routes.ts";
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

// Generated again from the chunks: `levels:check` keeps them equal to levels/generated/.
const generated = generateLevels(library, 100);
const levels = Array.from({ length: 99 }, (_, i) => {
  const n = i + 2;
  const made = generated.get(n) as NonNullable<ReturnType<typeof generated.get>>; // 2 to 100
  if (!made.ok) throw new Error(made.error);
  const { map } = made;
  const zone = zoneMask(map.width, map.routes);
  const start = map.spawns.find((s) => s.type === "start");
  const flag = map.spawns.find((s) => s.type === "flag");
  if (start === undefined || flag === undefined) throw new Error(`level ${n}: no start or flag`);
  const routes = checkRoutes({
    width: map.width,
    terrain: map.terrain,
    start,
    flag,
    zone,
    spawns: map.spawns,
    ...(made.exitFrom === null ? {} : { exitFrom: made.exitFrom }),
  });
  if (!routes.ok) throw new Error(`level ${n}: route test ${routes.test} at ${routes.col}`);
  const first = (routes.entries[0] as { first: number }).first; // 1 or 2 entries
  // With an exit, up to the last column of the zone (revision 1h4c).
  let lastZone = flag.col;
  if (made.exitFrom !== null) {
    lastZone = 0;
    for (let k = 0; k < zone.length; k += 1)
      if (zone[k] === 1) lastZone = Math.max(lastZone, k % map.width);
  }
  const tally = routeTally({ ...map, zone }, first, lastZone);
  return { n, kind: made.routeKind, zone, tally };
});

describe("alternative routes of the generated levels (ADR 0016)", () => {
  it("gives every level a zone; levels 2 to 10 a high one, 11 to 100 both kinds", () => {
    for (const { n, kind, zone } of levels) {
      expect(zone.includes(1), `level ${n}`).toBe(true);
      if (n <= 10) expect(kind, `level ${n}`).toBe("high");
    }
    const later = new Set(levels.filter(({ n }) => n > 10).map(({ kind }) => kind));
    expect(later).toEqual(new Set(["high", "tunnel"]));
  });

  it("pays more in 40 to 69 levels and is safer in 25 or more", () => {
    const paysMore = levels.filter(({ tally }) => tally.paysMore).length;
    const lessDanger = levels.filter(({ tally }) => tally.lessDanger).length;
    expect(
      checkRouteBalance(paysMore, lessDanger),
      `${paysMore} pay more, ${lessDanger} safer`,
    ).toEqual([]);
  });
});
