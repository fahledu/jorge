// Normalizes a manual or generated level into the file the game loads (ADR 0012, ADR 0013):
// Tiled JSON with the tileset embedded and the level properties, in a canonical serialization so the
// same source always gives the same bytes and the same `contentHash`.
import * as z from "zod/mini";
import { LEVEL_COUNT, tierOf } from "./curve.ts";
import { type EnemyType, isSolid, type PatrolRange, patrolRange } from "./enemies.ts";
import { type Cell, cellOf, cellsWith, pitColumns } from "./geometry.ts";
import { isLavaSurface } from "./lava.ts";
import { type Theme, themeOf } from "./theme.ts";
import {
  BASE_TILECOUNT,
  EXPANSION_SHEETS,
  type ExpansionSheet,
  gidOf,
  LAVA_TILE,
  SPIKE_TILES,
} from "./tiles.ts";
import { dropFloorRow, MAP_HEIGHT, TILE_SIZE, type TmjMap } from "./tmj.ts";
import type { TilesetInfo } from "./tsx.ts";

export { LEVEL_COUNT, tierOf };
/** Goes up with every change of the generator that changes its output (ADR 0013). */
export const GENERATOR_VERSION = 7;

/** Tiles per second the target time assumes (ADR 0006). */
const TILES_PER_SECOND = 4;
const HASH_LENGTH = 16;
/** Written in every output, whatever the Tiled version that saved the source. */
const FORMAT_VERSION = "1.10";
const TILED_VERSION = "1.10.2";

/** Target time of ADR 0006: one second per 4 tiles, rounded up. */
export function targetTimeSeconds(widthInTiles: number): number {
  return Math.ceil(widthInTiles / TILES_PER_SECOND);
}

interface LevelFileInput {
  map: TmjMap;
  tileset: TilesetInfo;
  /** Path of the sheet relative to the output folder, so Tiled opens the output too. */
  imagePath: string;
  /** SHA-256 as lowercase hex; injected, the domain does not import node:crypto. */
  sha256: (text: string) => string;
  /**
   * The sheet of an expansion theme, embedded as a second tileset (ADR 0012); the build
   * reads its size from the PNG and passes it only to the levels of that theme.
   */
  expansion?: ExpansionInput | undefined;
}

export interface ExpansionInput {
  sheet: ExpansionSheet;
  /** Path of the sheet relative to the output folder, like `imagePath`. */
  imagePath: string;
  imagewidth: number;
  imageheight: number;
}

export interface ManualLevelInput extends LevelFileInput {
  levelNumber: number;
  /** Path of the .tmj relative to `levels/`, with forward slashes. */
  source: string;
}

export interface GeneratedLevelInput extends LevelFileInput {
  levelNumber: number;
  seed: number;
  /** Names of the chunks, in level order (ADR 0013). */
  chunks: readonly string[];
}

export interface BuiltLevel {
  json: string;
  contentHash: string;
}

type Json = string | number | boolean | Json[] | { [key: string]: Json };

/** Two-space JSON; `data` arrays get one map row per line so diffs stay readable. */
function serialize(value: Json, width: number, indent = "", key = ""): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (key === "data") {
      const rows: string[] = [];
      for (let start = 0; start < value.length; start += width) {
        rows.push(inner + value.slice(start, start + width).join(","));
      }
      return `[\n${rows.join(",\n")}\n${indent}]`;
    }
    const items = value.map((item) => inner + serialize(item, width, inner));
    return `[\n${items.join(",\n")}\n${indent}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value).map(
      ([k, v]) => `${inner}${JSON.stringify(k)}: ${serialize(v, width, inner, k)}`,
    );
    return entries.length === 0 ? "{}" : `{\n${entries.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

function property(name: string, value: string | number): Json {
  return { name, type: typeof value === "number" ? "int" : "string", value };
}

function checkLevelNumber(levelNumber: number): void {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > LEVEL_COUNT) {
    throw new Error(`level number must be 1 to ${LEVEL_COUNT}, got ${levelNumber}`);
  }
}

/** Builds `levels/generated/NNN.json` from a validated manual level. */
export function buildManualLevel(input: ManualLevelInput): BuiltLevel {
  const { levelNumber, source, map } = input;
  checkLevelNumber(levelNumber);
  return buildLevelFile(input, [
    ["levelNumber", levelNumber],
    ["source", source],
    ["targetTimeSeconds", targetTimeSeconds(map.width)],
    ["tier", tierOf(levelNumber)],
  ]);
}

/** Builds `levels/generated/NNN.json` from the map the generator assembled (ADR 0013). */
export function buildGeneratedLevel(input: GeneratedLevelInput): BuiltLevel {
  const { levelNumber, seed, chunks, map } = input;
  checkLevelNumber(levelNumber);
  return buildLevelFile(input, [
    ["chunks", chunks.join(",")],
    ["generatorVersion", GENERATOR_VERSION],
    ["levelNumber", levelNumber],
    ["seed", seed],
    ["targetTimeSeconds", targetTimeSeconds(map.width)],
    ["tier", tierOf(levelNumber)],
  ]);
}

/**
 * Every GID of the output belongs to an embedded tileset (ADR 0012): 1 to 180 to the base,
 * 181 to `180 + tilecount` to the expansion, if the level has one.
 */
function checkGids(map: TmjMap, baseTilecount: number, sheet: ExpansionSheet | undefined): void {
  if (sheet !== undefined && baseTilecount !== BASE_TILECOUNT) {
    throw new Error(
      `base tileset has ${baseTilecount} tiles, the expansion needs ${BASE_TILECOUNT}`,
    );
  }
  const last = sheet === undefined ? baseTilecount : BASE_TILECOUNT + sheet.tilecount;
  for (const [name, data] of [
    ["terrain", map.terrain],
    ["decor", map.decor],
  ] as const) {
    data.forEach((gid, i) => {
      if (gid < 0 || gid > last) {
        const where = `layer ${name}, column ${i % map.width}, row ${Math.floor(i / map.width)}`;
        throw new Error(`GID ${gid} at ${where} is outside the embedded tilesets (1 to ${last})`);
      }
    });
  }
}

/** The canonical file: `contentHash` is the hash of the same file without it. */
function buildLevelFile(
  input: LevelFileInput,
  properties: readonly [string, string | number][],
): BuiltLevel {
  const { map, tileset, expansion } = input;
  checkGids(map, tileset.tilecount, expansion?.sheet);

  const spawns = [...map.spawns].sort((a, b) => a.id - b.id);
  const objects: Json[] = spawns.map((spawn) => {
    // Keys in Tiled's alphabetical order; `properties` only when there is one.
    const object: { [key: string]: Json } = { height: 0, id: spawn.id, name: "", point: true };
    // Properties in name order (ADR 0012): length, minTier, phase, travel.
    const props: Json[] = [];
    if (spawn.length !== undefined) props.push(property("length", spawn.length));
    if (spawn.minTier !== undefined) props.push(property("minTier", spawn.minTier));
    if (spawn.phase !== undefined) props.push(property("phase", spawn.phase));
    if (spawn.travel !== undefined) props.push(property("travel", spawn.travel));
    if (props.length > 0) object.properties = props;
    Object.assign(object, { rotation: 0, type: spawn.type, visible: true, width: 0 });
    Object.assign(object, { x: spawn.x, y: spawn.y });
    return object;
  });
  const lastSpawnId = spawns.reduce((max, spawn) => Math.max(max, spawn.id), 0);
  // Rectangles of the zone after the spawns: Tiled wants one id space per map (ADR 0012).
  const rects: Json[] = map.routes.map((r, index) => ({
    height: r.height * TILE_SIZE,
    id: lastSpawnId + index + 1,
    name: "",
    rotation: 0,
    type: "route",
    visible: true,
    width: r.width * TILE_SIZE,
    x: r.col * TILE_SIZE,
    y: r.row * TILE_SIZE,
  }));
  const nextObjectId = lastSpawnId + rects.length + 1;
  const objectLayer = (id: number, name: string, items: Json[]): Json => ({
    draworder: "topdown",
    id,
    name,
    objects: items,
    opacity: 1,
    type: "objectgroup",
    visible: true,
    x: 0,
    y: 0,
  });

  const tileLayer = (id: number, name: string, data: number[]): Json => ({
    data,
    height: MAP_HEIGHT,
    id,
    name,
    opacity: 1,
    type: "tilelayer",
    visible: true,
    width: map.width,
    x: 0,
    y: 0,
  });

  // Properties in name order (ADR 0012); contentHash is added after hashing the rest.
  const levelProperties = (hash?: string): Json[] =>
    [...properties, ...(hash === undefined ? [] : [["contentHash", hash] as const])]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([name, value]) => property(name, value));

  const levelFile = (hash?: string): Json => ({
    compressionlevel: -1,
    height: MAP_HEIGHT,
    infinite: false,
    layers: [
      tileLayer(1, "terrain", map.terrain),
      tileLayer(2, "decor", map.decor),
      objectLayer(3, "spawns", objects),
      ...(rects.length === 0 ? [] : [objectLayer(4, "routes", rects)]),
    ],
    nextlayerid: rects.length === 0 ? 4 : 5,
    nextobjectid: nextObjectId,
    orientation: "orthogonal",
    properties: levelProperties(hash),
    renderorder: "right-down",
    tiledversion: TILED_VERSION,
    tileheight: TILE_SIZE,
    tilesets: [
      {
        columns: tileset.columns,
        firstgid: 1,
        image: input.imagePath,
        imageheight: tileset.imageheight,
        imagewidth: tileset.imagewidth,
        margin: tileset.margin,
        name: tileset.name,
        spacing: tileset.spacing,
        tilecount: tileset.tilecount,
        tileheight: tileset.tileheight,
        tilewidth: tileset.tilewidth,
      },
      ...(expansion === undefined
        ? []
        : [
            {
              columns: expansion.sheet.columns,
              firstgid: BASE_TILECOUNT + 1,
              image: expansion.imagePath,
              imageheight: expansion.imageheight,
              imagewidth: expansion.imagewidth,
              margin: 0,
              name: expansion.sheet.name,
              spacing: 0,
              tilecount: expansion.sheet.tilecount,
              tileheight: TILE_SIZE,
              tilewidth: TILE_SIZE,
            },
          ]),
    ],
    tilewidth: TILE_SIZE,
    type: "map",
    version: FORMAT_VERSION,
    width: map.width,
  });

  const contentHash = input.sha256(`${serialize(levelFile(), map.width)}\n`).slice(0, HASH_LENGTH);
  return { json: `${serialize(levelFile(contentHash), map.width)}\n`, contentHash };
}

const pointSchema = z.object({
  id: z.int(),
  type: z.string(),
  x: z.number(),
  y: z.number(),
  properties: z.optional(z.array(z.object({ name: z.string(), value: z.unknown() }))),
});
const levelFileSchema = z.object({
  width: z.int(),
  properties: z.array(z.object({ name: z.string(), value: z.unknown() })),
  layers: z.array(
    z.object({
      name: z.string(),
      objects: z.optional(z.array(pointSchema)),
      data: z.optional(z.array(z.int())),
    }),
  ),
  tilesets: z.array(z.object({ name: z.string(), firstgid: z.int() })),
});

export interface LevelInfo {
  levelNumber: number;
  widthInTiles: number;
  /** Time for the full bonus, written by the build (ADR 0006). */
  targetTimeSeconds: number;
  /**
   * Embedded tilesets, the base first and the expansion of the theme, if any (ADR 0012);
   * the scene binds each name to its sheet's texture.
   */
  tilesets: { name: string; firstgid: number }[];
  /** Theme of the block (ADR 0015). */
  theme: Theme;
  start: { x: number; y: number };
  flag: { x: number; y: number };
  /** Coins, hearts and springs, at their spawn points (centre of a cell). */
  items: LevelItem[];
  /** Cells of the terrain holding a spike. */
  spikes: Cell[];
  /** Cells of lava (plan 1h4b); `surface` when the cell above is not lava. */
  lava: (Cell & { surface: boolean })[];
  /** The secret item of the challenge mode, if the level has one (ADR 0014). */
  secret: { id: number; x: number; y: number } | null;
  /** Enemies with their patrol range (plans 1e and 1g2). */
  enemies: LevelEnemy[];
  /** Columns with no terrain tile at all: a pit open to the bottom. */
  pits: number[];
  /** First solid row below the start, where the background hills sit (plan 1g, decision 4). */
  groundRow: number;
  /** Moving platforms (ADR 0017). */
  movers: LevelPlatform[];
  /** Falling platforms (ADR 0017); `travel` is 0. */
  fallers: LevelPlatform[];
  /** Spikes that go up and down (ADR 0017). */
  timedSpikes: LevelTimedSpike[];
  /** Spikes that fall from the ceiling of a passage (ADR 0017). */
  dropSpikes: LevelDropSpike[];
  /** Fireballs over lava pits (plan 1h4b), with the `phase` of their cycle. */
  fireballs: LevelTimedSpike[];
}

/** A `spike-timed` of ADR 0017. */
export interface LevelTimedSpike {
  id: number;
  col: number;
  row: number;
  /** Quarter of the period that shifts the cycle, 0 to 3. */
  phase: number;
}

/** A `spike-drop` of ADR 0017, with the floor of its column. */
export interface LevelDropSpike {
  id: number;
  col: number;
  row: number;
  /** Row of the solid cell it falls on. */
  floorRow: number;
}

/** A platform of ADR 0017, at the left end of its track. */
export interface LevelPlatform {
  id: number;
  col: number;
  row: number;
  /** Width in tiles. */
  length: number;
  /** Cells it travels to the right (0 on a falling platform). */
  travel: number;
}

export interface LevelEnemy {
  /** Id of the spawn in the file: one enemy is defeated once per attempt. */
  id: number;
  type: EnemyType;
  /** Spawn point, centre of a cell. */
  x: number;
  y: number;
  row: number;
  range: PatrolRange;
}

export type ItemType = "coin" | "heart" | "spring";

export interface LevelItem {
  /** Id of the spawn in the file: one coin or heart is collected once per attempt. */
  id: number;
  type: ItemType;
  x: number;
  y: number;
}

const ITEM_TYPES: readonly string[] = ["coin", "heart", "spring"] satisfies ItemType[];

function isItemType(type: string): type is ItemType {
  return ITEM_TYPES.includes(type);
}

function isEnemyType(type: string): type is EnemyType {
  return type === "walker" || type === "flyer" || type === "spiky" || type === "flyer-v";
}

/** First solid row at or below a point; the last row if the column has none. */
function groundBelow(
  terrain: readonly number[],
  width: number,
  point: { x: number; y: number },
): number {
  const { col, row } = cellOf(point);
  for (let r = Math.max(0, row); r < MAP_HEIGHT; r += 1) {
    if (isSolid(terrain[r * width + col] ?? 0)) return r;
  }
  return MAP_HEIGHT - 1;
}

/** The platforms of one type, with their properties checked (ADR 0017). */
function platformsOf(
  objects: readonly z.infer<typeof pointSchema>[],
  type: "mover" | "faller",
  levelNumber: number,
): LevelPlatform[] {
  return objects.flatMap((o) => {
    if (o.type !== type) return [];
    const prop = (name: string): number => {
      const value = o.properties?.find((p) => p.name === name)?.value;
      if (typeof value !== "number") {
        throw new Error(`level ${levelNumber}: "${type}" ${o.id} has no "${name}"`);
      }
      return value;
    };
    const { col, row } = cellOf(o);
    return [
      { id: o.id, col, row, length: prop("length"), travel: type === "mover" ? prop("travel") : 0 },
    ];
  });
}

/** The base, then the theme's expansion if it has one (ADR 0012); anything else is stale. */
function checkTilesets(
  levelNumber: number,
  theme: Theme,
  tilesets: readonly { name: string; firstgid: number }[],
): void {
  const sheet = EXPANSION_SHEETS[theme];
  const [base, second, ...rest] = tilesets;
  const ok =
    base?.firstgid === 1 &&
    rest.length === 0 &&
    (sheet === undefined
      ? second === undefined
      : second?.name === sheet.name && second.firstgid === BASE_TILECOUNT + 1);
  if (!ok) {
    const names = tilesets.map((t) => t.name).join(", ");
    throw new Error(`level ${levelNumber} (${theme}) has unexpected tilesets: ${names}`);
  }
}

/**
 * What the game needs from a generated level, checked at the border: the file comes from
 * the build, but a stale tab may load a file from another version (ADR 0018). Only the shape
 * is checked here; the rules of the content (spawns inside the map...) are the build's.
 */
export function readLevelInfo(json: unknown): LevelInfo {
  const parsed = levelFileSchema.safeParse(json);
  if (!parsed.success) throw new Error("level file does not have the generated format");
  const { width, properties, layers, tilesets } = parsed.data;
  const levelNumber = properties.find((p) => p.name === "levelNumber")?.value;
  if (typeof levelNumber !== "number") throw new Error("level file has no levelNumber");
  const target = properties.find((p) => p.name === "targetTimeSeconds")?.value;
  if (typeof target !== "number") throw new Error("level file has no targetTimeSeconds");
  const tier = properties.find((p) => p.name === "tier")?.value;
  if (typeof tier !== "number") throw new Error("level file has no tier");
  const secret = layers.find((l) => l.name === "spawns")?.objects?.find((o) => o.type === "secret");
  const objects = layers.find((l) => l.name === "spawns")?.objects ?? [];
  const terrain = layers.find((l) => l.name === "terrain")?.data ?? [];
  const point = (type: string): { x: number; y: number } => {
    const found = objects.find((o) => o.type === type);
    if (!found) throw new Error(`level ${levelNumber} has no "${type}" spawn`);
    return { x: found.x, y: found.y };
  };
  const start = point("start");
  const theme = themeOf(tier);
  checkTilesets(levelNumber, theme, tilesets);
  return {
    levelNumber,
    widthInTiles: width,
    targetTimeSeconds: target,
    tilesets: tilesets.map(({ name, firstgid }) => ({ name, firstgid })),
    theme,
    secret: secret ? { id: secret.id, x: secret.x, y: secret.y } : null,
    start,
    flag: point("flag"),
    items: objects.flatMap((o) =>
      isItemType(o.type) ? [{ id: o.id, type: o.type, x: o.x, y: o.y }] : [],
    ),
    spikes: cellsWith(terrain, width, SPIKE_TILES.map(gidOf)),
    lava: cellsWith(terrain, width, [gidOf(LAVA_TILE)]).map((cell) => ({
      ...cell,
      surface: isLavaSurface(terrain, width, cell.col, cell.row),
    })),
    enemies: objects.flatMap((o) => {
      if (!isEnemyType(o.type)) return [];
      const cell = cellOf(o);
      const range = patrolRange(o.type, cell, terrain, width);
      return [{ id: o.id, type: o.type, x: o.x, y: o.y, row: cell.row, range }];
    }),
    pits: pitColumns(terrain, width),
    groundRow: groundBelow(terrain, width, start),
    movers: platformsOf(objects, "mover", levelNumber),
    fallers: platformsOf(objects, "faller", levelNumber),
    timedSpikes: objects.flatMap((o) => {
      if (o.type !== "spike-timed") return [];
      const phase = o.properties?.find((p) => p.name === "phase")?.value ?? 0;
      if (typeof phase !== "number" || !Number.isInteger(phase) || phase < 0 || phase > 3)
        throw new Error(`level ${levelNumber}: bad "phase" on ${o.id}`);
      return [{ id: o.id, ...cellOf(o), phase }];
    }),
    fireballs: objects.flatMap((o) => {
      if (o.type !== "fireball") return [];
      const phase = o.properties?.find((p) => p.name === "phase")?.value ?? 0;
      if (typeof phase !== "number" || !Number.isInteger(phase) || phase < 0 || phase > 3)
        throw new Error(`level ${levelNumber}: bad "phase" on ${o.id}`);
      return [{ id: o.id, ...cellOf(o), phase }];
    }),
    dropSpikes: objects.flatMap((o) => {
      if (o.type !== "spike-drop") return [];
      const { col, row } = cellOf(o);
      const floorRow = dropFloorRow(terrain, width, col, row);
      if (floorRow === null)
        throw new Error(`level ${levelNumber}: "spike-drop" ${o.id} has no floor`);
      return [{ id: o.id, col, row, floorRow }];
    }),
  };
}
