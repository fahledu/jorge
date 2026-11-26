// Level generator of ADR 0013: draws a start chunk, the middle chunks and a finish chunk
// with the level's own sequence, joins them side by side, redraws the edges at the joins
// swaps the tiles for the tier's theme and turns spawns on or off by tier, enemy density and
// the draws of the hearts and of the secret item. Pure: the scripts read the files.
import {
  activeHeartCount,
  chunkWeight,
  difficultyWindow,
  enemyDensity,
  FLYER_MIN_TIER,
  FLYER_V_MIN_TIER,
  middleChunkCount,
  SPIKY_MIN_TIER,
  tierOf,
} from "./curve.ts";
import { isSolid } from "./enemies.ts";
import { createPrng, levelSeed } from "./prng.ts";
import { applyTheme, type Theme, themeOf } from "./theme.ts";
import { EDGE_FAMILIES, THEME_TILES } from "./tiles.ts";
import {
  MAP_HEIGHT,
  type RouteKind,
  type RouteRect,
  type Spawn,
  TILE_SIZE,
  type TmjMap,
} from "./tmj.ts";

/** Attempts of a level whose chunks run out of candidates before failing the build. */
export const MAX_ATTEMPTS = 20;
/** A chunk may start at most this many rows above where the previous one ended. */
const MAX_STEP_UP = 2;
/** Route kinds in draw order and the first tier of each (ADR 0016). */
const ROUTE_TIERS: readonly { kind: RouteKind; minTier: number }[] = [
  { kind: "high", minTier: 1 },
  { kind: "tunnel", minTier: 2 },
];
/** Fewest `route` chunks of a kind in the window of a tier (ADR 0016). */
const MIN_ROUTE_CHUNKS = 2;
/** Route length in middle chunks, entry and exit included (ADR 0016, revision 1h4c). */
const ROUTE_LENGTH = { min: 2, spread: 4 } as const;
/** Middle chunks without a route before the entry (revision 1h4c). */
const BEFORE_ENTRY = 2;
/** Most uses of one middle chunk in a level (ADR 0013, R1). */
const MAX_USES = 2;
/** Middle positions at the start of a level that no two levels of a block share (R3). */
const DISTINCT_POSITIONS = 2;
/** Length of the runs of middle chunks no two levels share (ADR 0013, R2). */
const RUN = 3;

/**
 * What the levels planned before this one used (ADR 0013, revision 1h4d): the runs of 3
 * middle chunks (R2) and the chunks of the first two middle positions of each level of the
 * tier (R3).
 */
export interface LevelHistory {
  runs: Set<string>;
  firsts: Map<number, Set<string>>;
}

export function emptyHistory(): LevelHistory {
  return { runs: new Set(), firsts: new Map() };
}

export interface LibraryChunk {
  /** File name without `.tmj`. */
  name: string;
  map: TmjMap;
}

export type GeneratedLevel =
  | {
      ok: true;
      map: TmjMap;
      chunks: string[];
      seed: number;
      tier: number;
      routeKind: RouteKind;
      /** First column of the `route-exit` chunk, or null when the route reaches the flag. */
      exitFrom: number | null;
    }
  | { ok: false; error: string };

interface Candidate {
  name: string;
  map: TmjMap;
  difficulty: number;
  entryRow: number;
  exitRow: number;
}

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

/** Generates level `levelNumber` from the chunk library; the same input, the same output. */
export function generateLevel(
  levelNumber: number,
  library: readonly LibraryChunk[],
  themeTable: Partial<Record<Theme, ReadonlyMap<number, number>>> = THEME_TILES,
  history: LevelHistory = emptyHistory(),
): GeneratedLevel {
  const tier = tierOf(levelNumber);
  const where = `level ${levelNumber} (tier ${tier})`;
  const starts: Candidate[] = [];
  const middles: Candidate[] = [];
  const entries = new Map<RouteKind, Candidate[]>();
  const routes = new Map<RouteKind, Candidate[]>();
  const exits = new Map<RouteKind, Candidate[]>();
  const finishes = new Map<RouteKind, Candidate[]>();
  const plainFinishes: Candidate[] = [];
  const add = (into: Map<RouteKind, Candidate[]>, kind: RouteKind, c: Candidate): void => {
    const list = into.get(kind);
    if (list === undefined) into.set(kind, [c]);
    else list.push(c);
  };
  for (const { name, map } of [...library].sort(byName)) {
    if (map.chunk === null) return { ok: false, error: `chunk ${name} has no chunk properties` };
    const { tags, difficulty, entryRow, exitRow, routeKind } = map.chunk;
    const candidate = { name, map, difficulty, entryRow, exitRow };
    const isStart = tags.includes("start");
    const isFinish = tags.includes("finish");
    if (isStart && isFinish) {
      return { ok: false, error: `chunk ${name} has both the "start" and "finish" tags` };
    }
    const hearts = map.spawns.filter((s) => s.type === "heart").length;
    if ((isStart || isFinish) && hearts > 0) {
      return { ok: false, error: `chunk ${name} is a start or finish chunk and has a heart` };
    }
    if (!isStart && !isFinish && hearts !== 1) {
      return { ok: false, error: `chunk ${name} has ${hearts} hearts; a middle chunk has 1` };
    }
    if (isStart) starts.push(candidate);
    else if (routeKind === null) {
      // A finish without a route ends a level whose route came back (revision 1h4c).
      if (isFinish) plainFinishes.push(candidate);
      else middles.push(candidate);
    } else if (isFinish) add(finishes, routeKind, candidate);
    else if (tags.includes("route-entry")) add(entries, routeKind, candidate);
    else if (tags.includes("route-exit")) add(exits, routeKind, candidate);
    else add(routes, routeKind, candidate);
  }
  if (starts.length === 0) return { ok: false, error: `${where}: no chunk with the "start" tag` };
  for (const { kind } of ROUTE_TIERS) {
    if ((finishes.get(kind) ?? []).length === 0) {
      return { ok: false, error: `${where}: no "finish" chunk with routeKind ${kind}` };
    }
  }
  const range = difficultyWindow(tier);
  const windowText = `difficulty ${range.min} to ${range.max}`;
  const inRange = (list: readonly Candidate[]): Candidate[] =>
    list.filter((c) => chunkWeight(tier, c.difficulty) > 0);
  const inWindow = inRange(middles);
  if (inWindow.length === 0) {
    return { ok: false, error: `${where}: no middle chunk with ${windowText}` };
  }
  const kinds = ROUTE_TIERS.filter((k) => tier >= k.minTier).map((k) => k.kind);
  for (const kind of kinds) {
    const entryCount = inRange(entries.get(kind) ?? []).length;
    const routeCount = inRange(routes.get(kind) ?? []).length;
    if (entryCount < 1 || routeCount < MIN_ROUTE_CHUNKS) {
      return {
        ok: false,
        error:
          `${where}: the ${kind} route needs 1 route-entry and ${MIN_ROUTE_CHUNKS} route chunks ` +
          `with ${windowText}; found ${entryCount} and ${routeCount}`,
      };
    }
    const exitCount = inRange(exits.get(kind) ?? []).length;
    if (exitCount < 1) {
      return {
        ok: false,
        error: `${where}: the ${kind} route needs 1 route-exit with ${windowText}; found 0 (1 missing)`,
      };
    }
  }
  if (plainFinishes.length === 0) {
    return { ok: false, error: `${where}: no "finish" chunk without a route (1 missing)` };
  }
  const firstsOfTier = history.firsts.get(tier) ?? new Set<string>();

  const seed = levelSeed(levelNumber);
  const random = createPrng(seed);
  const count = middleChunkCount(levelNumber);
  const fits = (c: Candidate, previous: Candidate): boolean =>
    c.entryRow >= previous.exitRow - MAX_STEP_UP && c.name !== previous.name;

  let chosen: Candidate[] | null = null;
  let kind: RouteKind = "high";
  let exitAt: number | null = null;
  let failure = "";
  for (let attempt = 0; attempt < MAX_ATTEMPTS && chosen === null; attempt += 1) {
    const start = starts[Math.floor(random() * starts.length)] as Candidate; // index < length
    // Kind, length and entry of the route: one value each, always (ADR 0016, revision 1h4c).
    kind = kinds[Math.floor(random() * kinds.length)] as RouteKind; // index < length
    const length = ROUTE_LENGTH.min + Math.floor(random() * ROUTE_LENGTH.spread);
    const entryAt = BEFORE_ENTRY + 1 + Math.floor(random() * (count - length - 1));
    const lastOfRoute = entryAt + length - 1;
    exitAt = lastOfRoute < count ? lastOfRoute : null;
    const sequence = [start];
    const uses = new Map<string, number>();
    const runs = new Set<string>();
    let previous = start;
    let stuck = false;
    for (let position = 1; position <= count + 1; position += 1) {
      const isFinish = position === count + 1;
      const pool = isFinish
        ? exitAt === null
          ? (finishes.get(kind) ?? [])
          : plainFinishes
        : position < entryAt || (exitAt !== null && position > exitAt)
          ? inWindow
          : inRange(
              (position === entryAt ? entries : position === exitAt ? exits : routes).get(kind) ??
                [],
            );
      const runOf = (c: Candidate): string =>
        [...sequence.slice(-(RUN - 1)).map((x) => x.name), c.name].join(",");
      const options = pool.filter(
        (c) =>
          fits(c, previous) &&
          (isFinish ||
            ((uses.get(c.name) ?? 0) < MAX_USES &&
              (position < RUN || (!history.runs.has(runOf(c)) && !runs.has(runOf(c)))) &&
              (position > DISTINCT_POSITIONS || !firstsOfTier.has(c.name)))),
      );
      if (options.length === 0) {
        failure =
          `${where}: no chunk fits ${isFinish ? "the finish" : `middle position ${position}`} ` +
          `of the ${kind} route after ${previous.name} (exitRow ${previous.exitRow}), ` +
          `${pool.filter((c) => fits(c, previous)).length} fit but repeat a chunk or a run of ${RUN}`;
        stuck = true;
        break;
      }
      const next = isFinish ? pickEqual(options, random()) : pickWeighted(options, tier, random());
      if (!isFinish) {
        uses.set(next.name, (uses.get(next.name) ?? 0) + 1);
        if (position >= RUN) runs.add(runOf(next));
      }
      sequence.push(next);
      previous = next;
    }
    if (!stuck) chosen = sequence;
  }
  if (chosen === null) return { ok: false, error: `${failure}, after ${MAX_ATTEMPTS} attempts` };
  // What the next levels must not repeat (R2, R3).
  const middleNames = chosen.slice(1, -1).map((c) => c.name);
  for (let i = 0; i + RUN <= middleNames.length; i += 1) {
    history.runs.add(middleNames.slice(i, i + RUN).join(","));
  }
  history.firsts.set(tier, new Set([...firstsOfTier, ...middleNames.slice(0, DISTINCT_POSITIONS)]));
  let exitFrom: number | null = null;
  if (exitAt !== null) {
    exitFrom = 0;
    for (const c of chosen.slice(0, exitAt)) exitFrom += c.map.width;
  }

  const map = join(chosen.map((c) => c.map));
  map.routes = shiftedRoutes(chosen.map((c) => c.map));
  // The edges were redrawn with the base palette above; only now do the tiles change.
  try {
    Object.assign(map, applyTheme(map.terrain, map.decor, themeOf(tier), themeTable));
  } catch (error) {
    return { ok: false, error: `${where}: ${error instanceof Error ? error.message : error}` };
  }
  map.spawns = activeSpawns(chosen, levelNumber, tier, random);
  return {
    ok: true,
    map,
    chunks: chosen.map((c) => c.name),
    seed,
    tier,
    routeKind: kind,
    exitFrom,
  };
}

/**
 * Levels 1 to `last` in order, each one with the history of the ones before it (ADR 0013,
 * revision 1h4c): what the build writes and `levels:check` compares. The manual ones are
 * skipped and stay out of the history.
 */
export function generateLevels(
  library: readonly LibraryChunk[],
  last: number,
  manual: ReadonlySet<number> = new Set([1]),
  themeTable: Partial<Record<Theme, ReadonlyMap<number, number>>> = THEME_TILES,
): Map<number, GeneratedLevel> {
  const history = emptyHistory();
  const levels = new Map<number, GeneratedLevel>();
  const short = new Map<number, string | null>();
  for (let n = 1; n <= last; n += 1) {
    if (manual.has(n)) continue;
    const tier = tierOf(n);
    if (!short.has(tier)) {
      let generated = 0;
      for (let m = 1; m <= last; m += 1) if (tierOf(m) === tier && !manual.has(m)) generated += 1;
      short.set(tier, shortLibrary(library, tier, generated));
    }
    const error = short.get(tier) ?? null;
    // A tier with a short library stops at its first level, with the count in the message.
    if (error !== null) {
      if (!levels.has(n - 1) || tierOf(n - 1) !== tier) levels.set(n, { ok: false, error });
      continue;
    }
    levels.set(n, generateLevel(n, library, themeTable, history));
  }
  return levels;
}

/** The rectangles of every chunk, shifted by its offset, in chunk order and then by id. */
function shiftedRoutes(maps: readonly TmjMap[]): RouteRect[] {
  const rects: RouteRect[] = [];
  let offset = 0;
  for (const m of maps) {
    for (const r of [...m.routes].sort((a, b) => a.id - b.id)) {
      rects.push({ ...r, id: rects.length + 1, col: r.col + offset });
    }
    offset += m.width;
  }
  return rects;
}

function pickEqual(options: readonly Candidate[], value: number): Candidate {
  return options[Math.floor(value * options.length)] as Candidate; // index < length
}

/** Cumulative sum of the weights, in name order. */
function pickWeighted(options: readonly Candidate[], tier: number, value: number): Candidate {
  let total = 0;
  for (const c of options) total += chunkWeight(tier, c.difficulty);
  let target = value * total;
  for (const c of options) {
    target -= chunkWeight(tier, c.difficulty);
    if (target < 0) return c;
  }
  return options[options.length - 1] as Candidate; // rounding guard; options is not empty
}

/** Chunks side by side; the two columns of every join get their edges redrawn. */
function join(maps: readonly TmjMap[]): TmjMap {
  const width = maps.reduce((sum, m) => sum + m.width, 0);
  const terrain = new Array<number>(width * MAP_HEIGHT).fill(0);
  const decor = new Array<number>(width * MAP_HEIGHT).fill(0);
  const joins: number[] = [];
  let offset = 0;
  for (const m of maps) {
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      for (let col = 0; col < m.width; col += 1) {
        terrain[row * width + offset + col] = m.terrain[row * m.width + col] ?? 0;
        decor[row * width + offset + col] = m.decor[row * m.width + col] ?? 0;
      }
    }
    if (offset > 0) joins.push(offset - 1, offset);
    offset += m.width;
  }
  for (const col of joins) {
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      const index = row * width + col;
      const family = EDGE_FAMILIES.find((f) => f.includes(terrain[index] ?? 0));
      if (family === undefined) continue;
      // The edge of the map counts as ground that goes on (levels/README.md).
      const filled = (c: number): boolean =>
        c < 0 || c >= width || isSolid(terrain[row * width + c] ?? 0);
      const left = filled(col - 1);
      const right = filled(col + 1);
      const variant = !left && !right ? 0 : !left ? 1 : !right ? 3 : 2;
      terrain[index] = family[variant] as number; // variant 0 to 3
    }
  }
  return {
    kind: "generated",
    width,
    height: MAP_HEIGHT,
    terrain,
    decor,
    spawns: [],
    chunk: null,
    routes: [],
  };
}

/** Index in the chosen chunks (start = 0) of the first chunk whose heart may be active. */
const FIRST_HEART_CHUNK = 3;

const ENEMY_TYPES: ReadonlySet<string> = new Set(["walker", "flyer", "spiky", "flyer-v"]);

/** Spawns of the level: tier filters, then the enemy density, then ids 1 to N (ADR 0013). */
function activeSpawns(
  chunks: readonly Candidate[],
  levelNumber: number,
  tier: number,
  random: () => number,
): Spawn[] {
  const kept: Spawn[] = [];
  let offset = 0;
  chunks.forEach(({ map }, chunkIndex) => {
    for (const spawn of [...map.spawns].sort((a, b) => a.id - b.id)) {
      if (spawn.minTier !== undefined && spawn.minTier > tier) continue;
      if (spawn.type === "flyer" && tier < FLYER_MIN_TIER) continue;
      if (spawn.type === "spiky" && tier < SPIKY_MIN_TIER) continue;
      if (spawn.type === "flyer-v" && tier < FLYER_V_MIN_TIER) continue;
      // The first two middle chunks (positions 1 and 2) never keep a heart.
      if (spawn.type === "heart" && chunkIndex < FIRST_HEART_CHUNK) continue;
      const x = spawn.x + offset * TILE_SIZE;
      kept.push({
        id: 0,
        type: spawn.type,
        x,
        y: spawn.y,
        col: spawn.col + offset,
        row: spawn.row,
        ...(spawn.length === undefined ? {} : { length: spawn.length }),
        ...(spawn.travel === undefined ? {} : { travel: spawn.travel }),
        ...(spawn.phase === undefined ? {} : { phase: spawn.phase }),
      });
    }
    offset += map.width;
  });

  const enemies = kept.filter((s) => ENEMY_TYPES.has(s.type));
  const active = Math.floor(enemyDensity(levelNumber) * enemies.length + 0.5);
  // Partial Fisher–Yates over the enemies in level order.
  const order = enemies.map((_, i) => i);
  for (let i = 0; i < active; i += 1) {
    const j = i + Math.floor(random() * (order.length - i));
    [order[i], order[j]] = [order[j] as number, order[i] as number]; // i, j < length
  }
  const on = new Set(order.slice(0, active).map((i) => enemies[i]));

  // Hearts: `activeHeartCount(tier)` of the candidates, drawn the same way, one per chunk.
  const heartCandidates = kept.filter((s) => s.type === "heart");
  const hearts = Math.min(activeHeartCount(tier), heartCandidates.length);
  for (let i = 0; i < hearts; i += 1) {
    const j = i + Math.floor(random() * (heartCandidates.length - i));
    [heartCandidates[i], heartCandidates[j]] = [
      heartCandidates[j] as Spawn, // i, j < length
      heartCandidates[i] as Spawn,
    ];
  }
  const heartsOn = new Set(heartCandidates.slice(0, hearts));

  // The secret item: no eligible one, none; one, it stays without using a value; more, one
  // value picks among them in level order (plan 1g2, decision 6). After the enemies, so it
  // never changes which of them are active.
  const secrets = kept.filter((s) => s.type === "secret");
  const secret = secrets.length <= 1 ? secrets[0] : secrets[Math.floor(random() * secrets.length)];

  const spawns = kept.filter(
    (s) =>
      (!ENEMY_TYPES.has(s.type) || on.has(s)) &&
      (s.type !== "secret" || s === secret) &&
      (s.type !== "heart" || heartsOn.has(s)),
  );
  spawns.forEach((s, index) => {
    s.id = index + 1;
  });
  return spawns;
}

/**
 * The short-library count of ADR 0013 (revision 1h4d), before drawing anything: the first
 * two middle positions of the `generated` levels of a tier need 2 × `generated` distinct
 * middle chunks of its window that fit after a start chunk. Null when there are enough.
 */
export function shortLibrary(
  library: readonly LibraryChunk[],
  tier: number,
  generated: number,
): string | null {
  const need = DISTINCT_POSITIONS * generated;
  const starts = library.filter(({ map }) => map.chunk?.tags.includes("start"));
  const found = library.filter(({ map }) => {
    const c = map.chunk;
    if (c === null || c.routeKind !== null) return false;
    if (c.tags.includes("start") || c.tags.includes("finish")) return false;
    return (
      chunkWeight(tier, c.difficulty) > 0 &&
      starts.some((st) => c.entryRow >= (st.map.chunk?.exitRow ?? 0) - MAX_STEP_UP)
    );
  }).length;
  if (found >= need) return null;
  const range = difficultyWindow(tier);
  return (
    `tier ${tier}: the first two middle positions need ${need} distinct middle chunks with ` +
    `difficulty ${range.min} to ${range.max} that fit after a start chunk; found ${found} ` +
    `(${need - found} missing)`
  );
}
