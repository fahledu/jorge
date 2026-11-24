// The real chunk library (plan 1h, decisions 4 to 6): composition per difficulty, secret items,
// the enemy types each difficulty teaches and a route that is walkable. The arc check runs in
// the build.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { jumpArcs } from "../src/domain/arc.ts";
import { isSolid } from "../src/domain/enemies.ts";
import { generateLevel } from "../src/domain/generator.ts";
import { checkReachable, validatorReach } from "../src/domain/reach.ts";
import { parseTmj, type Spawn, type TmjMap } from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";

const repo = path.resolve(import.meta.dirname, "..");
const dir = path.join(repo, "levels/chunks");
const tileset = parseTsx(
  readFileSync(path.join(repo, "assets/kenney/Tiled/tileset-tiles.tsx"), "utf8"),
);

const chunks = readdirSync(dir)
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

const chunkOf = (map: TmjMap) => map.chunk as NonNullable<TmjMap["chunk"]>; // chunks have it
const middles = chunks.filter(
  ({ map }) => !chunkOf(map).tags.includes("start") && !chunkOf(map).tags.includes("finish"),
);
const byDifficulty = (d: number) => middles.filter(({ map }) => chunkOf(map).difficulty === d);
const has = (map: TmjMap, type: string) => map.spawns.some((s) => s.type === type);
const SPIKE_GID = 69;
const DIFFICULTIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe("chunk library", () => {
  it("has 6 middle chunks in difficulty 1, 4 in difficulty 2 and 3 in the others", () => {
    for (const d of DIFFICULTIES)
      expect(byDifficulty(d)).toHaveLength(d === 1 ? 6 : d === 2 ? 4 : 3);
  });

  it("has 3 start chunks, 1 finish chunk, 16 to 48 columns wide", () => {
    expect(chunks.filter(({ map }) => chunkOf(map).tags.includes("start"))).toHaveLength(3);
    expect(chunks.filter(({ map }) => chunkOf(map).tags.includes("finish"))).toHaveLength(1);
    for (const { name, map } of chunks) {
      expect(map.width, name).toBeGreaterThanOrEqual(16);
      expect(map.width, name).toBeLessThanOrEqual(48);
    }
  });

  it("has at least 2 chunks per difficulty that fit after any exit (entry row 12 or lower)", () => {
    for (const d of DIFFICULTIES) {
      const low = byDifficulty(d).filter(({ map }) => chunkOf(map).entryRow >= 12);
      expect(low.length, `difficulty ${d}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("puts one secret item at most in a chunk and in half or more of the middle chunks", () => {
    for (const { name, map } of middles) {
      expect(map.spawns.filter((s) => s.type === "secret").length, name).toBeLessThanOrEqual(1);
    }
    const withSecret = middles.filter(({ map }) => has(map, "secret")).length;
    expect(withSecret * 2).toBeGreaterThanOrEqual(middles.length);
  });

  it("makes every secret item reachable from the entry of its chunk", () => {
    for (const { name, map } of middles) {
      const secret = map.spawns.find((s) => s.type === "secret");
      if (secret === undefined) continue;
      const entry = chunkOf(map).entryRow;
      const result = checkReachable({
        width: map.width,
        terrain: map.terrain,
        start: { x: 9, y: (entry - 1) * 18 + 9 },
        flag: { x: secret.x, y: secret.y },
      });
      expect(result.ok, name).toBe(true);
    }
  });

  it("makes every middle chunk crossable from its entry to its exit", () => {
    for (const { name, map } of middles) {
      const { entryRow, exitRow } = chunkOf(map);
      const result = checkReachable({
        width: map.width,
        terrain: map.terrain,
        start: { x: 9, y: (entryRow - 1) * 18 + 9 },
        flag: { x: (map.width - 1) * 18 + 9, y: (exitRow - 1) * 18 + 9 },
      });
      expect(result.ok, name).toBe(true);
    }
  });

  it("has no overhang: nothing solid hangs over a floor, so the head never hits it", () => {
    for (const { name, map } of chunks) {
      for (let col = 0; col < map.width; col += 1) {
        for (let row = 0; row < 14; row += 1) {
          const solid = (r: number) => isSolid(map.terrain[r * map.width + col] ?? 0);
          if (!solid(row) || solid(row + 1)) continue;
          const below = Array.from({ length: 14 - row }, (_, k) => solid(row + 2 + k)).some(
            Boolean,
          );
          expect(below, `${name} column ${col} row ${row}`).toBe(false);
        }
      }
    }
  });

  it("has exactly one heart in each middle chunk and none in the start or finish chunks", () => {
    for (const { name, map } of chunks) {
      const hearts = map.spawns.filter((s) => s.type === "heart").length;
      expect(hearts, name).toBe(middles.some((m) => m.name === name) ? 1 : 0);
    }
  });

  it("hides each heart: a gap, spike or step in the 3 columns before it, off the arcs and the secret", () => {
    const arcs = (map: TmjMap) => jumpArcs(map.terrain, map.width, validatorReach().headroomRows);
    for (const { name, map } of middles) {
      const heart = map.spawns.find((s) => s.type === "heart") as Spawn; // one per middle chunk, checked above
      const solidAt = (col: number, row: number) =>
        isSolid(map.terrain[row * map.width + col] ?? 0);
      const surface = (col: number) => {
        for (let row = 0; row < 15; row += 1) if (solidAt(col, row)) return row;
        return null;
      };
      const hazard = (col: number) =>
        surface(col) === null ||
        surface(col) !== surface(heart.col) ||
        Array.from({ length: 15 }, (_, row) => map.terrain[row * map.width + col]).includes(
          SPIKE_GID,
        );
      expect(
        [1, 2, 3].some((d) => heart.col - d >= 0 && hazard(heart.col - d)),
        `${name}: heart on flat ground`,
      ).toBe(true);
      expect(
        arcs(map).some(
          (a) =>
            heart.col >= a.cols[0] &&
            heart.col <= a.cols[1] &&
            heart.row >= a.rows[0] &&
            heart.row <= a.rows[1],
        ),
        `${name}: heart in the arc of a gap`,
      ).toBe(false);
      const secret = map.spawns.find((s) => s.type === "secret");
      if (secret !== undefined) {
        const near = Math.abs(secret.col - heart.col) <= 1 && Math.abs(secret.row - heart.row) <= 1;
        expect(near, `${name}: heart beside the secret item`).toBe(false);
      }
      const reach = checkReachable({
        width: map.width,
        terrain: map.terrain,
        start: { x: 9, y: (chunkOf(map).entryRow - 1) * 18 + 9 },
        flag: { x: heart.x, y: heart.y },
      });
      expect(reach.ok, `${name}: heart not reachable`).toBe(true);
    }
  });

  it("has at least 2 walkers and a gap or spike on the route in difficulty 1 and 2 chunks", () => {
    for (const { name, map } of [...byDifficulty(1), ...byDifficulty(2)]) {
      expect(map.spawns.filter((s) => s.type === "walker").length, name).toBeGreaterThanOrEqual(2);
      // The route is the only one, so any spike is on it; a gap counts as a jump arc.
      const spike = map.terrain.includes(SPIKE_GID);
      const gap = jumpArcs(map.terrain, map.width, validatorReach().headroomRows).length > 0;
      expect(spike || gap, `${name} has no gap or spike`).toBe(true);
    }
  });

  it("has the enemies each difficulty teaches (walker, then flyer, spiky, vertical flyer)", () => {
    for (const d of DIFFICULTIES) {
      const maps = byDifficulty(d).map(({ map }) => map);
      expect(
        maps.some((m) => has(m, "walker")),
        `walker in ${d}`,
      ).toBe(true);
      if (d >= 2) {
        expect(
          maps.some((m) => has(m, "flyer")),
          `flyer in ${d}`,
        ).toBe(true);
      }
      if (d >= 3) {
        expect(
          maps.some((m) => has(m, "spiky")),
          `spiky in ${d}`,
        ).toBe(true);
      }
      if (d >= 4) {
        expect(
          maps.some((m) => has(m, "flyer-v")),
          `flyer-v in ${d}`,
        ).toBe(true);
      }
    }
  });

  it("gives the levels 2 to 10 different middle chunks from one level to the next", () => {
    const library = chunks;
    const middleOf = (n: number): string => {
      const made = generateLevel(n, library);
      if (!made.ok) throw new Error(made.error);
      return made.chunks.slice(1, -1).join(",");
    };
    for (let n = 2; n < 10; n += 1)
      expect(middleOf(n), `levels ${n} and ${n + 1}`).not.toBe(middleOf(n + 1));
  });
});
