// Reader of chunks and manual levels written in the subset of the Tiled JSON accepted by
// ADR 0012 (layers and properties from ADR 0013). Every problem comes back with the file,
// the layer and the cell, so a wrong file written by an agent is caught by the build.
import * as z from "zod/mini";
import { BASE_PALETTE, gidOf, LAVA_TILE, SPIKE_TILES } from "./tiles.ts";
import type { TilesetInfo } from "./tsx.ts";

/** Terrain that is not solid: spikes and lava (plan 1h4b). */
const SPIKE_GIDS: readonly number[] = [...SPIKE_TILES.map(gidOf), gidOf(LAVA_TILE)];

/** Tile size in game pixels (ADR 0013). */
export const TILE_SIZE = 18;
/** Every chunk and level is 15 tiles high (ADR 0013). */
export const MAP_HEIGHT = 15;
/** The only tileset a map may use, relative to the repository root (ADR 0012). */
export const TILESET_PATH = "assets/kenney/Tiled/tileset-tiles.tsx";

export const SPAWN_TYPES = [
  "start",
  "flag",
  "walker",
  "flyer",
  "spiky",
  "flyer-v",
  "coin",
  "heart",
  "spring",
  "secret",
  "mover",
  "faller",
  "spike-timed",
  "spike-drop",
  "fireball",
] as const;
export type SpawnType = (typeof SPAWN_TYPES)[number];
/** Spawns that may carry `minTier` (ADR 0012). */
const TIERED_SPAWNS: ReadonlySet<SpawnType> = new Set([
  "walker",
  "flyer",
  "spiky",
  "flyer-v",
  "coin",
  "heart",
  "spring",
  "secret",
]);

const CHUNK_WIDTH = { min: 16, max: 48 };
const MANUAL_WIDTH = { min: 27, max: 300 };
const MAX_TIER = 10;
/** Flip and rotation bits of a Tiled GID. */
const FLIP_BITS = 0xf0000000;
/** Caps the list so a broken file does not print thousands of lines. */
const MAX_ERRORS = 50;

/** `generated`: assembled by the generator, never read from a file (ADR 0013). */
export type MapKind = "manual" | "chunk" | "generated";
/** Kinds read from a .tmj file. */
export type FileKind = Exclude<MapKind, "generated">;

export interface TmjError {
  file: string;
  layer?: string;
  col?: number;
  row?: number;
  message: string;
}

export interface Spawn {
  id: number;
  type: SpawnType;
  x: number;
  y: number;
  col: number;
  row: number;
  minTier?: number;
  /** Width in tiles of a `mover` or a `faller` (ADR 0017). */
  length?: number;
  /** Cells a `mover` travels to the right (ADR 0017). */
  travel?: number;
  /** Quarter of the period that shifts a `spike-timed` cycle; absent means 0 (ADR 0017). */
  phase?: number;
}

type SpawnProperty = "length" | "travel" | "phase";
const SPAWN_PROPERTY_NAMES: readonly string[] = ["length", "travel", "phase"];

/** Properties of the spawns of ADR 0017, by type, with their range and whether required. */
const SPAWN_PROPERTIES: Partial<
  Record<SpawnType, Partial<Record<SpawnProperty, { min: number; max: number; required: boolean }>>>
> = {
  mover: {
    length: { min: 2, max: 3, required: true },
    travel: { min: 2, max: 6, required: true },
  },
  faller: { length: { min: 1, max: 3, required: true } },
  "spike-timed": { phase: { min: 0, max: 3, required: false } },
  fireball: { phase: { min: 0, max: 3, required: false } },
};

/** Kinds of alternative route (ADR 0016). */
export const ROUTE_KINDS = ["high", "tunnel"] as const;
export type RouteKind = (typeof ROUTE_KINDS)[number];
/** Tags a chunk may carry, alone or in the combinations of ADR 0016. */
const KNOWN_TAGS: readonly string[] = ["start", "finish", "route-entry", "route", "route-exit"];

export interface ChunkProperties {
  difficulty: number;
  entryRow: number;
  exitRow: number;
  tags: string[];
  /** Kind of the alternative route of a route chunk; `null` on the others (ADR 0016). */
  routeKind: RouteKind | null;
}

/** A rectangle of the `routes` layer, in cells (ADR 0012). */
export interface RouteRect {
  id: number;
  col: number;
  row: number;
  width: number;
  height: number;
}

export interface TmjMap {
  kind: MapKind;
  width: number;
  height: number;
  terrain: number[];
  decor: number[];
  spawns: Spawn[];
  /** Chunk properties of ADR 0013; `null` for a manual level, which has none. */
  chunk: ChunkProperties | null;
  /** Rectangles whose union is the zone of the alternative route; empty without one. */
  routes: RouteRect[];
}

export type TmjResult = { ok: true; map: TmjMap } | { ok: false; errors: TmjError[] };

export interface ParseOptions {
  kind: FileKind;
  /** Path of the file relative to the repository root, with forward slashes. */
  file: string;
  tileset: TilesetInfo;
}

const propertySchema = z.strictObject({ name: z.string(), type: z.string(), value: z.unknown() });
type Property = z.infer<typeof propertySchema>;

const mapSchema = z.strictObject({
  compressionlevel: z.literal(-1),
  height: z.literal(MAP_HEIGHT),
  infinite: z.literal(false),
  layers: z.array(z.unknown()),
  nextlayerid: z.int(),
  nextobjectid: z.int(),
  orientation: z.literal("orthogonal"),
  properties: z.optional(z.array(propertySchema)),
  renderorder: z.literal("right-down"),
  tiledversion: z.string(),
  tileheight: z.literal(TILE_SIZE),
  tilesets: z.array(z.strictObject({ firstgid: z.literal(1), source: z.string() })),
  tilewidth: z.literal(TILE_SIZE),
  type: z.literal("map"),
  version: z.string(),
  width: z.int(),
});

const tileLayerSchema = z.strictObject({
  data: z.array(z.number()),
  height: z.literal(MAP_HEIGHT),
  id: z.int(),
  name: z.string(),
  opacity: z.literal(1),
  type: z.literal("tilelayer"),
  visible: z.literal(true),
  width: z.int(),
  x: z.literal(0),
  y: z.literal(0),
});

const pointSchema = z.strictObject({
  height: z.literal(0),
  id: z.int(),
  name: z.string(),
  point: z.literal(true),
  properties: z.optional(z.array(propertySchema)),
  rotation: z.literal(0),
  type: z.string(),
  visible: z.literal(true),
  width: z.literal(0),
  x: z.number(),
  y: z.number(),
});

const objectLayerSchema = z.strictObject({
  draworder: z.literal("topdown"),
  id: z.int(),
  name: z.string(),
  objects: z.array(pointSchema),
  opacity: z.literal(1),
  type: z.literal("objectgroup"),
  visible: z.literal(true),
  x: z.literal(0),
  y: z.literal(0),
});

const rectSchema = z.strictObject({
  height: z.number(),
  id: z.int(),
  name: z.string(),
  rotation: z.literal(0),
  type: z.literal("route"),
  visible: z.literal(true),
  width: z.number(),
  x: z.number(),
  y: z.number(),
});

const routesLayerSchema = z.strictObject({
  draworder: z.literal("topdown"),
  id: z.int(),
  name: z.literal("routes"),
  objects: z.array(rectSchema),
  opacity: z.literal(1),
  type: z.literal("objectgroup"),
  visible: z.literal(true),
  x: z.literal(0),
  y: z.literal(0),
});

const LAYERS = [
  { name: "terrain", schema: tileLayerSchema },
  { name: "decor", schema: tileLayerSchema },
  { name: "spawns", schema: objectLayerSchema },
] as const;

/** Resolves `relative` against the folder of `file`, both with forward slashes. */
function resolvePath(file: string, relative: string): string {
  const parts = file.split("/").slice(0, -1);
  for (const part of relative.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== "." && part !== "") parts.push(part);
  }
  return parts.join("/");
}

function issuesOf(error: z.core.$ZodError): string[] {
  // zod/mini ships no messages ("Invalid input"), so the text comes from the issue code.
  return error.issues.map((issue) => {
    let message: string;
    if (issue.code === "unrecognized_keys") message = `unknown field(s) ${issue.keys.join(", ")}`;
    else if (issue.code === "invalid_value") {
      message = `must be ${issue.values.map((v) => JSON.stringify(v)).join(" or ")}`;
    } else if (issue.code === "invalid_type") message = `must be ${issue.expected}`;
    else message = issue.message;
    const where = issue.path.map(String).join(".");
    return where ? `${where}: ${message}` : message;
  });
}

/** Reads one integer property, collecting the problem instead of throwing. */
function intProperty(
  props: Map<string, Property>,
  name: string,
  range: { min: number; max: number },
  fail: (message: string) => void,
): number {
  const prop = props.get(name);
  if (!prop) {
    fail(`missing map property "${name}"`);
    return range.min;
  }
  const { type, value } = prop;
  if (type !== "int" || typeof value !== "number" || !Number.isInteger(value)) {
    fail(`map property "${name}" must be an int`);
    return range.min;
  }
  if (value < range.min || value > range.max) {
    fail(`map property "${name}" must be between ${range.min} and ${range.max}, got ${value}`);
  }
  return value;
}

/** Validates a parsed .tmj (JSON already decoded) against ADR 0013 and ADR 0012. */
export function parseTmj(json: unknown, opts: ParseOptions): TmjResult {
  const { file, kind, tileset } = opts;
  const errors: TmjError[] = [];
  const fail = (message: string, where: Omit<TmjError, "file" | "message"> = {}): void => {
    if (errors.length < MAX_ERRORS) errors.push({ file, ...where, message });
  };

  const parsed = mapSchema.safeParse(json);
  if (!parsed.success) {
    for (const message of issuesOf(parsed.error)) fail(message);
    return { ok: false, errors };
  }
  const map = parsed.data;
  const { width } = map;

  // Format version: the 1.x line from 1.10 on (ADR 0012).
  const minor = /^1\.(\d+)$/.exec(map.version)?.[1];
  if (minor === undefined || Number(minor) < 10) {
    fail(`version must be "1.10" or later in the 1.x line, got "${map.version}"`);
  }

  const widthRange = kind === "chunk" ? CHUNK_WIDTH : MANUAL_WIDTH;
  if (width < widthRange.min || width > widthRange.max) {
    fail(
      `width of a ${kind} must be between ${widthRange.min} and ${widthRange.max}, got ${width}`,
    );
  }

  if (map.tilesets.length !== 1) fail(`exactly one tileset expected, got ${map.tilesets.length}`);
  for (const entry of map.tilesets) {
    const target = resolvePath(file, entry.source);
    if (target !== TILESET_PATH) fail(`tileset must be ${TILESET_PATH}, got ${target}`);
  }

  // Layers: exactly terrain, decor and spawns, in this order, then `routes` if any.
  if (map.layers.length !== LAYERS.length && map.layers.length !== LAYERS.length + 1) {
    fail(
      `layers must be ${LAYERS.map((l) => l.name).join(", ")} (and routes); got ${map.layers.length}`,
    );
  }
  const layerIds = new Set<number>();
  const tileData: number[][] = [];
  const objects: z.infer<typeof pointSchema>[] = [];
  function checkTiles(name: string, layerWidth: number, data: number[]): void {
    if (layerWidth !== width)
      fail(`width ${layerWidth} differs from the map (${width})`, { layer: name });
    if (data.length !== width * MAP_HEIGHT) {
      fail(`data has ${data.length} items, expected ${width * MAP_HEIGHT}`, { layer: name });
      return;
    }
    data.forEach((gid, index) => {
      const where = { layer: name, col: index % width, row: Math.floor(index / width) };
      if (!Number.isInteger(gid) || gid < 0) fail(`invalid GID ${gid}`, where);
      else if ((gid & FLIP_BITS) !== 0) fail(`GID ${gid} has flip or rotation bits`, where);
      else if (gid > tileset.tilecount) {
        fail(`GID ${gid} is outside the tileset (1 to ${tileset.tilecount})`, where);
      } else if (gid !== 0 && !BASE_PALETTE.has(gid)) {
        // Chunks and manual levels draw with the meadow; the build swaps the tiles (ADR 0015).
        fail(`GID ${gid} is outside the base palette (levels/README.md)`, where);
      }
    });
  }

  LAYERS.forEach((expected, index) => {
    const raw = map.layers[index];
    if (raw === undefined) {
      fail(`missing layer "${expected.name}"`, { layer: expected.name });
      return;
    }
    const layerResult = expected.schema.safeParse(raw);
    if (!layerResult.success) {
      for (const message of issuesOf(layerResult.error)) fail(message, { layer: expected.name });
      return;
    }
    const layer = layerResult.data;
    if (layer.name !== expected.name) {
      fail(`layer ${index + 1} must be "${expected.name}", got "${layer.name}"`, {
        layer: layer.name,
      });
    }
    if (layerIds.has(layer.id) || layer.id >= map.nextlayerid) {
      fail(`layer id ${layer.id} must be unique and below nextlayerid`, { layer: layer.name });
    }
    layerIds.add(layer.id);
    if ("data" in layer) {
      checkTiles(layer.name, layer.width, layer.data);
      tileData.push(layer.data);
    } else {
      objects.push(...layer.objects);
    }
  });

  // The optional `routes` layer: rectangles on the grid (ADR 0012).
  const routes: RouteRect[] = [];
  const routeIds: number[] = [];
  const rawRoutes = map.layers[LAYERS.length];
  if (rawRoutes !== undefined) {
    const result = routesLayerSchema.safeParse(rawRoutes);
    if (!result.success) {
      for (const message of issuesOf(result.error)) fail(message, { layer: "routes" });
    } else {
      const layer = result.data;
      if (layerIds.has(layer.id) || layer.id >= map.nextlayerid) {
        fail(`layer id ${layer.id} must be unique and below nextlayerid`, { layer: "routes" });
      }
      if (layer.objects.length === 0)
        fail("the routes layer has no rectangle", { layer: "routes" });
      for (const rect of layer.objects) {
        const cells = [rect.x, rect.y, rect.width, rect.height].map((v) => v / TILE_SIZE);
        const [col, row, w, h] = cells as [number, number, number, number]; // four items
        const where = { layer: "routes", col: Math.floor(col), row: Math.floor(row) };
        routeIds.push(rect.id);
        if (!cells.every(Number.isInteger)) {
          fail(`rectangle ${rect.id} is not on the grid of ${TILE_SIZE} px`, where);
        } else if (
          w < 1 ||
          h < 1 ||
          col < 0 ||
          row < 0 ||
          col + w > width ||
          row + h > MAP_HEIGHT
        ) {
          fail(`rectangle ${rect.id} is empty or outside the map`, where);
        } else {
          routes.push({ id: rect.id, col, row, width: w, height: h });
        }
      }
    }
  }

  // Map properties: none on a manual level; the ADR 0013 set on a chunk.
  const props = new Map<string, Property>();
  for (const prop of map.properties ?? []) {
    if (props.has(prop.name)) fail(`map property "${prop.name}" appears twice`);
    props.set(prop.name, prop);
  }
  let chunk: ChunkProperties | null = null;
  if (kind === "manual") {
    for (const name of props.keys()) fail(`a manual level has no map properties; got "${name}"`);
  } else {
    const known = new Set(["difficulty", "entryRow", "exitRow", "tags", "routeKind"]);
    for (const name of props.keys()) {
      if (!known.has(name)) fail(`unknown map property "${name}"`);
    }
    const rows = { min: 0, max: MAP_HEIGHT - 1 };
    const tagsProp = props.get("tags");
    let tags: string[] = [];
    if (tagsProp) {
      if (tagsProp.type !== "string" || typeof tagsProp.value !== "string") {
        fail('map property "tags" must be a string');
      } else {
        tags = tagsProp.value
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag !== "");
      }
    }
    for (const tag of tags) {
      if (!KNOWN_TAGS.includes(tag)) {
        fail(`unknown tag "${tag}" (expected ${KNOWN_TAGS.join(", ")})`);
      }
    }
    const routeKind = readRouteKind(props.get("routeKind"), tags, fail);
    chunk = {
      difficulty: intProperty(props, "difficulty", { min: 1, max: MAX_TIER }, fail),
      entryRow: intProperty(props, "entryRow", rows, fail),
      exitRow: intProperty(props, "exitRow", rows, fail),
      tags,
      routeKind,
    };
  }
  const hasKind = chunk !== null && chunk.routeKind !== null;
  if (rawRoutes !== undefined && !hasKind) {
    fail("a routes layer needs a chunk with routeKind (ADR 0012)", { layer: "routes" });
  } else if (hasKind && rawRoutes === undefined) {
    fail("a chunk with routeKind needs a routes layer (ADR 0016)");
  }

  const spawns = readSpawns(objects, map.nextobjectid, width, fail);
  const objectIds = new Set(spawns.map((s) => s.id));
  for (const id of routeIds) {
    if (objectIds.has(id) || id >= map.nextobjectid) {
      fail(`object id ${id} must be unique and below nextobjectid`, { layer: "routes" });
    }
    objectIds.add(id);
  }

  // Start and flag: one of each on a manual level; on a chunk only with the matching tag.
  const count = (type: SpawnType): number => spawns.filter((s) => s.type === type).length;
  const expectations: [SpawnType, number][] =
    chunk === null
      ? [
          ["start", 1],
          ["flag", 1],
        ]
      : [
          ["start", chunk.tags.includes("start") ? 1 : 0],
          ["flag", chunk.tags.includes("finish") ? 1 : 0],
        ];
  for (const [type, expected] of expectations) {
    const found = count(type);
    if (found !== expected) {
      fail(`expected ${expected} "${type}" spawn(s), found ${found}`, { layer: "spawns" });
    }
  }

  const [terrain, decor] = tileData;
  if (terrain && terrain.length === width * MAP_HEIGHT) {
    checkEnemySpawns(spawns, terrain, width, fail);
    const taken = new Map<number, number>();
    checkPlatformSpawns(spawns, terrain, width, taken, fail);
    checkSpikeSpawns(spawns, terrain, width, taken, fail);
    checkFireballSpawns(spawns, terrain, width, taken, fail);
  }
  if (errors.length > 0 || !terrain || !decor) return { ok: false, errors };
  return {
    ok: true,
    map: { kind, width, height: MAP_HEIGHT, terrain, decor, spawns, chunk, routes },
  };
}

/**
 * `routeKind` and the route tags go together, in the combinations of ADR 0016: `route-entry`
 * alone, `route` alone, `route-exit` alone (revision 1h4c), or `finish` with `route`.
 */
function readRouteKind(
  prop: Property | undefined,
  tags: readonly string[],
  fail: (message: string) => void,
): RouteKind | null {
  const has = (tag: string): boolean => tags.includes(tag);
  const isRoute = has("route-entry") || has("route") || has("route-exit");
  const allowed =
    !isRoute ||
    (tags.length === 1 && isRoute) ||
    (tags.length === 2 && has("finish") && has("route"));
  if (!allowed) fail(`tags "${tags.join(", ")}" are not a route combination (ADR 0016)`);
  if (prop === undefined) {
    if (isRoute) fail('a route chunk needs the map property "routeKind"');
    return null;
  }
  const kinds: readonly unknown[] = ROUTE_KINDS;
  if (prop.type !== "string" || !kinds.includes(prop.value)) {
    fail(`map property "routeKind" must be ${ROUTE_KINDS.join(" or ")}`);
    return null;
  }
  if (!isRoute) fail('"routeKind" needs the tag route-entry, route or route-exit');
  return prop.value as RouteKind; // checked against ROUTE_KINDS just above
}

function readSpawns(
  objects: z.infer<typeof pointSchema>[],
  nextObjectId: number,
  width: number,
  fail: (message: string, where?: Omit<TmjError, "file" | "message">) => void,
): Spawn[] {
  const spawns: Spawn[] = [];
  const ids = new Set<number>();
  const types: ReadonlySet<string> = new Set(SPAWN_TYPES);
  for (const object of objects) {
    const { x, y, id } = object;
    const col = Math.floor(x / TILE_SIZE);
    const row = Math.floor(y / TILE_SIZE);
    const where = { layer: "spawns", col, row };
    if (ids.has(id) || id >= nextObjectId) {
      fail(`object id ${id} must be unique and below nextobjectid`, where);
    }
    ids.add(id);
    if (x < 0 || y < 0 || x >= width * TILE_SIZE || y >= MAP_HEIGHT * TILE_SIZE) {
      fail(`object ${id} at (${x}, ${y}) is outside the map`, where);
      continue;
    }
    if (!types.has(object.type)) {
      fail(`unknown spawn type "${object.type}" (object ${id})`, where);
      continue;
    }
    const type = object.type as SpawnType; // checked against SPAWN_TYPES just above
    const spawn: Spawn = { id, type, x, y, col, row };
    const allowed = SPAWN_PROPERTIES[type];
    for (const prop of object.properties ?? []) {
      const isOwn = SPAWN_PROPERTY_NAMES.includes(prop.name);
      const range = isOwn ? allowed?.[prop.name as SpawnProperty] : null;
      if (range) {
        if (
          prop.type !== "int" ||
          typeof prop.value !== "number" ||
          !Number.isInteger(prop.value) ||
          prop.value < range.min ||
          prop.value > range.max
        ) {
          fail(
            `"${prop.name}" of a "${type}" must be an int from ${range.min} to ${range.max} (object ${id})`,
            where,
          );
        } else {
          spawn[prop.name as SpawnProperty] = prop.value;
        }
      } else if (isOwn) {
        fail(`"${prop.name}" is not allowed on a "${type}" spawn (object ${id})`, where);
      } else if (prop.name !== "minTier") {
        fail(`unknown property "${prop.name}" on object ${id}`, where);
      } else if (!TIERED_SPAWNS.has(type)) {
        fail(`"minTier" is not allowed on a "${type}" spawn (object ${id})`, where);
      } else if (
        prop.type !== "int" ||
        typeof prop.value !== "number" ||
        !Number.isInteger(prop.value) ||
        prop.value < 1 ||
        prop.value > MAX_TIER
      ) {
        fail(`"minTier" must be an int from 1 to ${MAX_TIER} (object ${id})`, where);
      } else {
        spawn.minTier = prop.value;
      }
    }
    for (const name of ["length", "travel", "phase"] as const) {
      if (
        allowed?.[name]?.required &&
        spawn[name] === undefined &&
        !object.properties?.some((p) => p.name === name)
      ) {
        fail(`a "${type}" spawn needs the property "${name}" (object ${id})`, where);
      }
    }
    spawns.push(spawn);
  }
  return spawns;
}

/**
 * An enemy may not start inside the terrain (solid or spike), and a walker or a spiky needs
 * solid ground below, or it would float still (ADR 0012).
 */
const ENEMY_SPAWNS: ReadonlySet<SpawnType> = new Set(["walker", "flyer", "spiky", "flyer-v"]);

function checkEnemySpawns(
  spawns: readonly Spawn[],
  terrain: readonly number[],
  width: number,
  fail: (message: string, where?: Omit<TmjError, "file" | "message">) => void,
): void {
  const gidAt = (col: number, row: number): number =>
    row < MAP_HEIGHT ? (terrain[row * width + col] ?? 0) : 0;
  const isSolid = (gid: number): boolean => gid !== 0 && !SPIKE_GIDS.includes(gid);
  for (const spawn of spawns) {
    if (!ENEMY_SPAWNS.has(spawn.type)) continue;
    const where = { layer: "spawns", col: spawn.col, row: spawn.row };
    if (gidAt(spawn.col, spawn.row) !== 0) {
      fail(`"${spawn.type}" spawn ${spawn.id} is inside the terrain`, where);
    } else if (
      (spawn.type === "walker" || spawn.type === "spiky") &&
      !isSolid(gidAt(spawn.col, spawn.row + 1))
    ) {
      fail(`"${spawn.type}" spawn ${spawn.id} has no solid ground below`, where);
    }
  }
}

/**
 * The cells a platform of ADR 0017 takes, on the row of its spawn: the whole track of a
 * `mover` (spawn to `spawn + length + travel − 1`), the `length` cells of a `faller`; null
 * for any other spawn.
 */
export function platformCells(spawn: Spawn): { row: number; first: number; last: number } | null {
  if (spawn.type !== "mover" && spawn.type !== "faller") return null;
  const span = (spawn.length ?? 1) + (spawn.type === "mover" ? (spawn.travel ?? 0) : 0);
  return { row: spawn.row, first: spawn.col, last: spawn.col + span - 1 };
}

/** Free rows a `mover` needs above its track (ADR 0017). */
const MOVER_HEADROOM_ROWS = 2;

/**
 * The cells of a platform are free (neither solid nor a spike) and inside the map; a `mover`
 * also has 2 free rows above its track; no two platforms share a cell (ADR 0017).
 */
function checkPlatformSpawns(
  spawns: readonly Spawn[],
  terrain: readonly number[],
  width: number,
  taken: Map<number, number>,
  fail: (message: string, where?: Omit<TmjError, "file" | "message">) => void,
): void {
  for (const spawn of spawns) {
    const cells = platformCells(spawn);
    if (cells === null) continue;
    const { row, first, last } = cells;
    const top = spawn.type === "mover" ? row - MOVER_HEADROOM_ROWS : row;
    let problem: string | null = null;
    let at = { col: first, row };
    for (let col = first; col <= last && problem === null; col += 1) {
      for (let r = top; r <= row && problem === null; r += 1) {
        at = { col, row: r };
        if (col >= width || r < 0) problem = "goes outside the map";
        else if ((terrain[r * width + col] ?? 0) !== 0) {
          problem = r === row ? "crosses the terrain" : "has terrain less than 3 rows above";
        }
      }
      const other = taken.get(row * width + col);
      if (problem === null && other !== undefined) {
        at = { col, row };
        problem = `overlaps the platform of object ${other}`;
      }
      taken.set(row * width + col, spawn.id);
    }
    if (problem !== null) {
      fail(`"${spawn.type}" spawn ${spawn.id} ${problem}`, { layer: "spawns", ...at });
    }
  }
}

/** Free cells a `spike-drop` needs below it before the floor of the passage (ADR 0017). */
export const DROP_FREE_ROWS = { min: 2, max: 8 } as const;

/**
 * Row of the floor under a `spike-drop`: the first non-free cell below it in its column, when
 * it comes after 2 to 8 free cells and is solid ground (not a spike); null otherwise.
 */
export function dropFloorRow(
  terrain: readonly number[],
  width: number,
  col: number,
  row: number,
): number | null {
  for (let r = row + 1; r < MAP_HEIGHT; r += 1) {
    const gid = terrain[r * width + col] ?? 0;
    if (gid === 0) continue;
    const free = r - row - 1;
    if (free < DROP_FREE_ROWS.min || free > DROP_FREE_ROWS.max) return null;
    return SPIKE_GIDS.includes(gid) ? null : r;
  }
  return null;
}

/**
 * The spikes of ADR 0017: a `spike-timed` is in a free cell over solid ground; a `spike-drop`
 * is in a free cell under a solid block, with 2 to 8 free cells below and then solid ground.
 * No spike shares a cell with a platform or another spike.
 */
function checkSpikeSpawns(
  spawns: readonly Spawn[],
  terrain: readonly number[],
  width: number,
  taken: Map<number, number>,
  fail: (message: string, where?: Omit<TmjError, "file" | "message">) => void,
): void {
  const gidAt = (col: number, row: number): number =>
    row >= 0 && row < MAP_HEIGHT ? (terrain[row * width + col] ?? 0) : 0;
  const isSolid = (gid: number): boolean => gid !== 0 && !SPIKE_GIDS.includes(gid);
  for (const spawn of spawns) {
    if (spawn.type !== "spike-timed" && spawn.type !== "spike-drop") continue;
    const { col, row } = spawn;
    let problem: string | null = null;
    if (gidAt(col, row) !== 0) problem = "is inside the terrain";
    else if (spawn.type === "spike-timed" && !isSolid(gidAt(col, row + 1))) {
      problem = "has no solid ground below";
    } else if (spawn.type === "spike-drop" && !isSolid(gidAt(col, row - 1))) {
      problem = "has no solid block above";
    } else if (spawn.type === "spike-drop" && dropFloorRow(terrain, width, col, row) === null) {
      problem = `needs ${DROP_FREE_ROWS.min} to ${DROP_FREE_ROWS.max} free cells below and then solid ground`;
    }
    const other = taken.get(row * width + col);
    if (problem === null && other !== undefined) problem = `overlaps object ${other}`;
    taken.set(row * width + col, spawn.id);
    if (problem !== null) {
      fail(`"${spawn.type}" spawn ${spawn.id} ${problem}`, { layer: "spawns", col, row });
    }
  }
}

/** Free cells a fireball needs above the lava surface, in its column (plan 1h4b). */
const FIREBALL_FREE_ROWS = 7;

/**
 * A `fireball` (plan 1h4b): a free cell right over the surface of lava, with the 7 cells
 * over the surface free (no solid, spike nor lava), and no other object in its cell.
 */
function checkFireballSpawns(
  spawns: readonly Spawn[],
  terrain: readonly number[],
  width: number,
  taken: Map<number, number>,
  fail: (message: string, where?: Omit<TmjError, "file" | "message">) => void,
): void {
  const lava = gidOf(LAVA_TILE);
  const gidAt = (col: number, row: number): number =>
    row >= 0 && row < MAP_HEIGHT ? (terrain[row * width + col] ?? 0) : -1;
  for (const spawn of spawns) {
    if (spawn.type !== "fireball") continue;
    const { col, row } = spawn;
    let problem: string | null = null;
    if (gidAt(col, row + 1) !== lava || gidAt(col, row + 2) !== lava) {
      problem = "is not right over the surface of a lava pit";
    } else {
      for (let k = 0; k < FIREBALL_FREE_ROWS; k += 1) {
        if (gidAt(col, row - k) !== 0)
          problem = `needs ${FIREBALL_FREE_ROWS} free cells over the lava`;
      }
    }
    const other = taken.get(row * width + col);
    if (problem === null && other !== undefined) problem = `overlaps object ${other}`;
    taken.set(row * width + col, spawn.id);
    if (problem !== null) {
      fail(`"fireball" spawn ${spawn.id} ${problem}`, { layer: "spawns", col, row });
    }
  }
}

/** One line per error, for the build output. */
export function formatTmjError(error: TmjError): string {
  const layer = error.layer ? ` [${error.layer}]` : "";
  const cell = error.col !== undefined ? ` (col ${error.col}, row ${error.row})` : "";
  return `${error.file}${layer}${cell}: ${error.message}`;
}
