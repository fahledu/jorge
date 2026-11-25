// The real chunk library (plan 1h, decisions 4 to 6; plan 1h2): composition per difficulty,
// secret items, the enemy types each difficulty teaches, a route that is walkable and the
// route chunks of ADR 0016. The arc check and the edge profiles run in the build.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { jumpArcs } from "../src/domain/arc.ts";
import { difficultyWindow } from "../src/domain/curve.ts";
import { isSolid } from "../src/domain/enemies.ts";
import { generateLevel } from "../src/domain/generator.ts";
import { jumpReach } from "../src/domain/physics.ts";
import { checkReachable, validatorReach } from "../src/domain/reach.ts";
import { entryPointsOf, zoneMask } from "../src/domain/routes.ts";
import {
  parseTmj,
  platformCells,
  type RouteKind,
  type Spawn,
  type TmjMap,
} from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";
import { longestStraights, MAX_STRAIGHT } from "./straights.ts";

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
/** Every middle chunk: the plain ones and the route-entry and route ones. */
const allMiddles = chunks.filter(
  ({ map }) => !chunkOf(map).tags.includes("start") && !chunkOf(map).tags.includes("finish"),
);
/** The middle chunks without a route: the counts of plan 1h are about these. */
const middles = allMiddles.filter(({ map }) => chunkOf(map).routeKind === null);
const routeChunks = chunks.filter(({ map }) => chunkOf(map).routeKind !== null);
const byDifficulty = (d: number) => middles.filter(({ map }) => chunkOf(map).difficulty === d);
const ofRoute = (kind: RouteKind, tag: string) =>
  routeChunks.filter(
    ({ map }) =>
      chunkOf(map).routeKind === kind &&
      chunkOf(map).tags.includes(tag) &&
      (tag === "finish" || !chunkOf(map).tags.includes("finish")),
  );
/** The feet row of the alternative route on the left edge of a route chunk (ADR 0016). */
const ZONE_FEET: Record<RouteKind, number> = { high: 5, tunnel: 12 };
/** Where a chunk can be entered: the main route, and the zone for a `route` or finish one. */
const entriesOf = (map: TmjMap) => {
  const { entryRow, routeKind, tags } = chunkOf(map);
  const main = { x: 9, y: (entryRow - 1) * 18 + 9 };
  if (routeKind === null || tags.includes("route-entry")) return [main];
  return [main, { x: 9, y: ZONE_FEET[routeKind] * 18 + 9 }];
};
const reachableFrom = (map: TmjMap, target: { x: number; y: number }) =>
  entriesOf(map).some(
    (start) =>
      checkReachable({
        width: map.width,
        terrain: map.terrain,
        start,
        flag: target,
        spawns: map.spawns,
        zone: zoneMask(map.width, map.routes),
      }).ok,
  );
/**
 * Cells of the roof of a passage with a `spike-drop` (plan 1h3): the run of solid cells of the
 * row above the spike, up to 8 columns each way, over 2 free cells or more. A short tunnel of
 * the main route, like the band of a high route, is not an overhang; a longer slab is.
 */
const ROOF_REACH = 8;
const dropRoofs = (map: TmjMap): Set<number> => {
  const roofs = new Set<number>();
  const solidAt = (col: number, row: number) => isSolid(map.terrain[row * map.width + col] ?? 0);
  for (const s of map.spawns) {
    if (s.type !== "spike-drop") continue;
    const row = s.row - 1;
    for (const dir of [-1, 1]) {
      for (let k = 0; k <= ROOF_REACH; k += 1) {
        const col = s.col + dir * k;
        if (col < 0 || col >= map.width || !solidAt(col, row)) break;
        if (solidAt(col, row + 1) || solidAt(col, row + 2)) break;
        roofs.add(row * map.width + col);
      }
    }
  }
  return roofs;
};
const has = (map: TmjMap, type: string) => map.spawns.some((s) => s.type === type);
const SPIKE_GID = 69;
/** Lava: the water surface GID of the base palette (plan 1h4b). */
const LAVA_GID = 34;
const DIFFICULTIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe("chunk library", () => {
  it("has the middle chunks of plans 1h and 1h3 by difficulty", () => {
    // 6, 4 and then 3 of plan 1h, plus plan 1h3: movers in 2, 5 and 8, fallers in 3, 6 and 9,
    // timed spikes in 4, 7 and 10, ceiling spikes in 5, 8 and 10, all four in 6 and 9; plan
    // 1h4b: lava in 3, fireballs in 5.
    const counts = [6, 5, 5, 4, 6, 5, 4, 5, 5, 5];
    for (const d of DIFFICULTIES)
      expect(byDifficulty(d), `difficulty ${d}`).toHaveLength(counts[d - 1] as number);
  });

  it("has 3 start chunks, a finish chunk of each route kind, 16 to 48 columns wide", () => {
    expect(chunks.filter(({ map }) => chunkOf(map).tags.includes("start"))).toHaveLength(3);
    expect(ofRoute("high", "finish").map((c) => c.name)).toEqual(["finish-high"]);
    expect(ofRoute("tunnel", "finish").map((c) => c.name)).toEqual(["finish-tunnel"]);
    expect(chunks.filter(({ map }) => chunkOf(map).tags.includes("finish"))).toHaveLength(2);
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
    for (const { name, map } of allMiddles) {
      const secret = map.spawns.find((s) => s.type === "secret");
      if (secret === undefined) continue;
      expect(reachableFrom(map, secret), name).toBe(true);
    }
  });

  it("makes every middle chunk crossable from its entry to its exit", () => {
    for (const { name, map } of allMiddles) {
      const { entryRow, exitRow } = chunkOf(map);
      const result = checkReachable({
        width: map.width,
        terrain: map.terrain,
        start: { x: 9, y: (entryRow - 1) * 18 + 9 },
        flag: { x: (map.width - 1) * 18 + 9, y: (exitRow - 1) * 18 + 9 },
        spawns: map.spawns,
      });
      expect(result.ok, name).toBe(true);
    }
  });

  it("has no overhang outside a route: nothing hangs over a floor, the head never hits it", () => {
    for (const { name, map } of chunks) {
      // The band over the main route and the roof over the tunnel are the routes (ADR 0016).
      const zone = zoneMask(map.width, map.routes);
      const roofs = dropRoofs(map);
      for (let col = 0; col < map.width; col += 1) {
        const inZone = (r: number) =>
          zone[r * map.width + col] === 1 || roofs.has(r * map.width + col);
        for (let row = 0; row < 14; row += 1) {
          const solid = (r: number) => isSolid(map.terrain[r * map.width + col] ?? 0);
          if (!solid(row) || solid(row + 1) || inZone(row)) continue;
          const below = Array.from(
            { length: 14 - row },
            (_, k) => solid(row + 2 + k) && !inZone(row + 2 + k),
          ).some(Boolean);
          expect(below, `${name} column ${col} row ${row}`).toBe(false);
        }
      }
    }
  });

  it("has exactly one heart in each middle chunk and none in the start or finish chunks", () => {
    for (const { name, map } of chunks) {
      const hearts = map.spawns.filter((s) => s.type === "heart").length;
      expect(hearts, name).toBe(allMiddles.some((m) => m.name === name) ? 1 : 0);
    }
  });

  it("hides each heart: a gap, spike or step in the 3 columns before it, off the arcs and the secret", () => {
    const arcs = (map: TmjMap) => jumpArcs(map.terrain, map.width, validatorReach().headroomRows);
    for (const { name, map } of allMiddles) {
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
      expect(reachableFrom(map, heart), `${name}: heart not reachable`).toBe(true);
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

  it("has the route chunks of plans 1h2 and 1h3, by kind and difficulty, 24 to 48 columns wide", () => {
    const difficulties = (kind: RouteKind, tag: string) =>
      ofRoute(kind, tag)
        .map(({ map }) => chunkOf(map).difficulty)
        .sort((a, b) => a - b);
    expect(difficulties("high", "route-entry")).toEqual([1, 4, 7, 10]);
    expect(difficulties("high", "route")).toEqual([
      1, 1, 1, 2, 3, 4, 4, 5, 6, 6, 7, 7, 8, 9, 10, 10,
    ]);
    expect(difficulties("tunnel", "route-entry")).toEqual([2, 5, 8]);
    expect(difficulties("tunnel", "route")).toEqual([2, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const { name, map } of routeChunks) {
      expect(map.width, name).toBeGreaterThanOrEqual(
        chunkOf(map).tags.includes("finish") ? 16 : 24,
      );
    }
  });

  it("gives every tier 1 route-entry and 3 route chunks of each kind it allows", () => {
    for (let tier = 1; tier <= 10; tier += 1) {
      const { min, max } = difficultyWindow(tier);
      const inRange = (kind: RouteKind, tag: string) =>
        ofRoute(kind, tag).filter(({ map }) => {
          const d = chunkOf(map).difficulty;
          return d >= min && d <= max;
        }).length;
      for (const kind of tier === 1 ? (["high"] as const) : (["high", "tunnel"] as const)) {
        expect(inRange(kind, "route-entry"), `${kind} entry, tier ${tier}`).toBeGreaterThanOrEqual(
          1,
        );
        expect(inRange(kind, "route"), `${kind} route, tier ${tier}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("passes into the zone only in a route-entry, by 1 or 2 points of entry", () => {
    for (const { name, map } of routeChunks) {
      const zone = zoneMask(map.width, map.routes);
      const flag = map.spawns.find((s) => s.type === "flag")?.col;
      const points = entryPointsOf(map.width, map.terrain, zone, flag, map.spawns).length;
      if (chunkOf(map).tags.includes("route-entry")) {
        expect(points, name).toBeGreaterThanOrEqual(1);
        expect(points, name).toBeLessThanOrEqual(2);
      } else {
        expect(points, name).toBe(0);
      }
    }
  });

  it("keeps the tunnel free of gaps and spikies, and puts every secret in the zone", () => {
    for (const { name, map } of routeChunks) {
      const zone = zoneMask(map.width, map.routes);
      const at = (col: number, row: number) => row * map.width + col;
      for (const secret of map.spawns.filter((s) => s.type === "secret")) {
        expect(zone[at(secret.col, secret.row)], `${name}: secret outside the zone`).toBe(1);
      }
      // Spikes may be in the tunnel if the validator passes (ADR 0016, revision 1h4).
      if (chunkOf(map).routeKind !== "tunnel") continue;
      for (const s of map.spawns) {
        if (s.type === "spiky")
          expect(zone[at(s.col, s.row)], `${name}: spiky in the tunnel`).toBe(0);
      }
      for (let col = 0; col < map.width; col += 1) {
        if (zone[at(col, 12)] !== 1) continue;
        expect(isSolid(map.terrain[at(col, 13)] ?? 0), `${name}: gap in the tunnel at ${col}`).toBe(
          true,
        );
      }
    }
  });

  it("ends every route on flat ground: the 2 columns left of the flag, on its row", () => {
    for (const { name, map } of [...ofRoute("high", "finish"), ...ofRoute("tunnel", "finish")]) {
      const flag = map.spawns.find((s) => s.type === "flag") as Spawn; // a finish chunk has one
      for (const col of [flag.col - 2, flag.col - 1]) {
        expect(map.terrain[flag.row * map.width + col], `${name} column ${col}`).toBe(0);
        expect(
          isSolid(map.terrain[(flag.row + 1) * map.width + col] ?? 0),
          `${name} column ${col}`,
        ).toBe(true);
      }
    }
  });

  it("puts the platforms and spikes of ADR 0017 from their difficulty on, no platform in a tunnel", () => {
    const fromDifficulty: Record<string, number> = {
      mover: 2,
      faller: 3,
      "spike-timed": 4,
      "spike-drop": 5,
      fireball: 5,
    };
    for (const { name, map } of chunks) {
      const zone = zoneMask(map.width, map.routes);
      for (const s of map.spawns) {
        const min = fromDifficulty[s.type];
        if (min === undefined) continue;
        expect(chunkOf(map).difficulty, `${name}: ${s.type}`).toBeGreaterThanOrEqual(min);
        const inZone = zone[s.row * map.width + s.col] === 1;
        // Platforms stay out of the tunnel; the spikes may be in it (ADR 0017, revision 1h4).
        if (chunkOf(map).routeKind === "tunnel") {
          if (s.type === "mover" || s.type === "faller")
            expect(inZone, `${name}: ${s.type} in the tunnel`).toBe(false);
          continue;
        }
        // On the high route, only in a route chunk (not the entry nor the finish).
        if (inZone) {
          expect(chunkOf(map).tags, `${name}: ${s.type} in the zone`).toEqual(["route"]);
        }
      }
    }
    // Plan 1h3: a mover over a gap of 6 or more (the E2E one); a chunk with both platforms.
    const overGap = chunks.some(({ map }) =>
      map.spawns.some(
        (s) =>
          s.type === "mover" &&
          (s.length ?? 0) + (s.travel ?? 0) >= 6 &&
          jumpArcs(map.terrain, map.width, validatorReach().headroomRows).some(
            (a) => a.cols[0] === s.col && a.cols[1] - a.cols[0] + 1 >= 6,
          ),
      ),
    );
    expect(overGap).toBe(true);
    expect(chunks.some(({ map }) => has(map, "mover") && has(map, "faller"))).toBe(true);
    // Plan 1h3b: a spike-drop under the high band.
    expect(
      routeChunks.some(({ map }) => {
        const zone = zoneMask(map.width, map.routes);
        return map.spawns.some(
          (s) => s.type === "spike-drop" && zone[(s.row - 1) * map.width + s.col] === 1,
        );
      }),
    ).toBe(true);
  });

  it("puts lava from difficulty 3 on (plan 1h4b)", () => {
    for (const { name, map } of chunks) {
      if (!map.terrain.includes(LAVA_GID)) continue;
      expect(chunkOf(map).difficulty, `${name}: lava`).toBeGreaterThanOrEqual(3);
    }
    expect(chunks.some(({ map }) => map.terrain.includes(LAVA_GID))).toBe(true);
  });

  it("puts every platform over a gap of 6 columns or more, wider than any jump (ADR 0017)", () => {
    // The real jump lands across 5 columns at most (4,99 tiles and the width of the body): a
    // gap of 6 needs the platform. The gap is either the empty run on the track's row between
    // solid cells, or the run of columns with nothing to stand on (empty or spikes) under it.
    const MIN_GAP = 6;
    for (const { name, map } of chunks) {
      const at = (c: number, r: number) => map.terrain[r * map.width + c] ?? 0;
      for (const s of map.spawns) {
        const cells = platformCells(s);
        if (cells === null) continue;
        const run = (inGap: (c: number) => boolean): number | null => {
          let a = cells.first;
          while (a - 1 >= 0 && inGap(a - 1)) a -= 1;
          let b = cells.last;
          while (b + 1 < map.width && inGap(b + 1)) b += 1;
          return a > 0 && b < map.width - 1 ? b - a + 1 : null;
        };
        const onRow = run((c) => !isSolid(at(c, cells.row)));
        // Nothing to stand on: the first thing under the track is a spike, or nothing at all.
        const deadly = (c: number) => {
          for (let r = cells.row + 1; r < 15; r += 1) {
            if (at(c, r) === 0) continue;
            return !isSolid(at(c, r));
          }
          return true;
        };
        const below = run(deadly);
        const widest = Math.max(onRow ?? 0, below ?? 0);
        expect(widest, `${name}: ${s.type} ${s.id} over a gap of ${widest}`).toBeGreaterThanOrEqual(
          MIN_GAP,
        );
      }
    }
  });

  it("has at most 2 of the 5 types of ADR 0017 in a chunk (revisions 1h4 and 1h4b)", () => {
    const types = ["mover", "faller", "spike-timed", "spike-drop", "fireball"];
    for (const { name, map } of chunks) {
      const found = types.filter((type) => has(map, type));
      expect(found.length, `${name}: ${found.join(", ")}`).toBeLessThanOrEqual(2);
    }
  });

  it("has no straight of more than 10 columns without a challenge, start chunks apart (ADR 0013)", () => {
    const over = chunks
      .filter(({ map }) => !chunkOf(map).tags.includes("start"))
      .flatMap(({ name, map }) =>
        longestStraights(map)
          .filter((s) => s.length > MAX_STRAIGHT)
          .map(
            (s) =>
              `${name}.tmj: ${s.length} columns from column ${s.col} (${s.layer === "main" ? "main route" : "zone"})`,
          ),
      );
    expect(over).toEqual([]);
  });

  it("makes every spring a crossing: run-up, landing 5 or 6 rows up, only with it (ADR 0013)", () => {
    const { spring, headroomRows } = { ...validatorReach(), headroomRows: 0 };
    if (spring === undefined) throw new Error("no spring limits");
    const lowest = Math.floor(jumpReach().heightTiles) + 1;
    for (const { name, map } of chunks) {
      const springs = map.spawns.filter((s) => s.type === "spring");
      if (springs.length === 0) continue;
      expect(chunkOf(map).routeKind, `${name}: spring in a route chunk`).toBe(null);
      const at = (c: number, r: number) => map.terrain[r * map.width + c] ?? 0;
      const standing = (c: number, r: number) =>
        c >= 0 && c < map.width && at(c, r) === 0 && at(c, r - 1) === 0 && isSolid(at(c, r + 1));
      for (const s of springs) {
        expect(s.minTier, `${name}: spring with minTier`).toBeUndefined();
        expect(isSolid(at(s.col, s.row + 1)), `${name}: spring not on solid ground`).toBe(true);
        // A landing 5 or 6 rows up, 3 columns away or more, within the measured reach.
        const landings: { col: number; dir: number }[] = [];
        for (let k = lowest; k <= spring.rise; k += 1) {
          for (let dist = 3; dist <= (spring.cols[k] ?? 0); dist += 1) {
            for (const dir of [-1, 1]) {
              if (standing(s.col + dir * dist, s.row - k))
                landings.push({ col: s.col + dir * dist, dir });
            }
          }
        }
        expect(
          landings.length,
          `${name}: spring at column ${s.col} has no landing`,
        ).toBeGreaterThan(0);
        // The run-up: 2 standing columns on the side away from the landing.
        const back = -(landings[0]?.dir ?? 1);
        for (const d of [1, 2]) {
          expect(standing(s.col + back * d, s.row), `${name}: no run-up at ${s.col}`).toBe(true);
        }
        // No enemy trail over the launch: the columns from the spring to the landing.
        const from = Math.min(s.col, landings[0]?.col ?? s.col);
        const to = Math.max(s.col, landings[0]?.col ?? s.col);
        const top = s.row - (spring.headroomRows + headroomRows);
        for (const e of map.spawns) {
          if (!["walker", "flyer", "spiky", "flyer-v"].includes(e.type)) continue;
          const inside = e.col >= from && e.col <= to && e.row >= top && e.row <= s.row;
          expect(inside, `${name}: enemy ${e.id} over the spring's launch`).toBe(false);
        }
      }
      // The chunk is crossed with the springs and not without them.
      const { entryRow, exitRow } = chunkOf(map);
      const cross = (spawns: readonly Spawn[]) =>
        checkReachable({
          width: map.width,
          terrain: map.terrain,
          start: { x: 9, y: (entryRow - 1) * 18 + 9 },
          flag: { x: (map.width - 1) * 18 + 9, y: (exitRow - 1) * 18 + 9 },
          spawns,
        }).ok;
      expect(cross(map.spawns), `${name}: not crossed with the spring`).toBe(true);
      expect(
        cross(map.spawns.filter((s) => s.type !== "spring")),
        `${name}: crossed without the spring`,
      ).toBe(false);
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
