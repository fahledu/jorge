// Ids with a role in the game (ADR 0008), local ids of each sheet (GID = id + 1 in levels).
import type { EnemyType } from "./enemies.ts";
import type { Theme } from "./theme.ts";

/** Frames of the player in `tilemap-characters_packed.png` (24×24). */
export const PLAYER_FRAMES = { idle: 0, walk: 1 } as const;
/** Direction the character looks in the sheet; the sprite is mirrored for the other. */
export const PLAYER_FACES_RIGHT = false;

/**
 * Frames of the enemies in `tilemap-characters_packed.png` by theme and type (plan 1g2,
 * decision 2). The pack has no colour variants, so all themes use the same drawings; the
 * table stays per theme so a variant only changes here.
 */
const ENEMY_DRAWINGS = {
  walker: [18, 19],
  flyer: [24, 25],
  spiky: [15, 16],
  "flyer-v": [11, 12],
} as const satisfies Record<EnemyType, readonly number[]>;
export const ENEMY_FRAMES = {
  meadow: ENEMY_DRAWINGS,
  forest: ENEMY_DRAWINGS,
  farm: ENEMY_DRAWINGS,
  desert: ENEMY_DRAWINGS,
  cave: ENEMY_DRAWINGS,
  factory: ENEMY_DRAWINGS,
  temple: ENEMY_DRAWINGS,
  snow: ENEMY_DRAWINGS,
  candy: ENEMY_DRAWINGS,
  castle: ENEMY_DRAWINGS,
} as const satisfies Record<Theme, Record<EnemyType, readonly number[]>>;
/** The enemies' drawings are symmetric; mirrored like the player when going right. */
export const ENEMY_FACES_RIGHT = false;

/** The flag in `tilemap_packed.png` (18×18): cloth (2 frames) on top of the pole. */
export const FLAG_TILES = { cloth: [111, 112], pole: 131 } as const;

/** Spikes in the terrain layer of `tilemap_packed.png`: they hurt and are not solid. */
export const SPIKE_TILES = [68] as const;
export const COIN_TILE = 151;
/**
 * Lava (plan 1h4b, ADR 0012): the water surface of the base sheet marks it in the level
 * files; the game draws it from `assets/own/hazards.png` (`HAZARD_FRAMES`).
 */
export const LAVA_TILE = 33;
/** Frames of `assets/own/hazards.png` (18×18), the same in every theme (ADR 0015). */
export const HAZARD_FRAMES = { lavaSurface: 0, lavaBody: 1, fireball: 2 } as const;
/** The secret item of the challenge mode: the gem (GID 68), drawn where its spawn is. */
export const SECRET_TILE = 67;
/** Hearts of the HUD. */
export const HEART_TILES = { full: 44, empty: 46 } as const;
/**
 * First of the HUD digits 0–9 in the last row of the sheet (ADR 0009): the smaller of the
 * two series, glyph 10×12 px with its outline at x 4–13 of the tile (plan 1f, decision 4).
 */
export const DIGIT_TILES = 160;
/** The spring: extended at rest, compressed for a moment when it launches. */
export const SPRING_TILES = { extended: 108, compressed: 107 } as const;
/** White wings behind the player when it dies (plan 1d, decision 14). */
export const WINGS_TILE = 144;
/**
 * Platforms of ADR 0017, the same in every theme: left end, middle, right end (with 2 tiles,
 * only the ends; with 1, the middle). Moving platform = the plank (GIDs 49–51), falling
 * platform = the cloud (GIDs 154–156); both drawings start at the top of the cell.
 */
export const PLATFORM_TILES = {
  mover: [48, 49, 50],
  faller: [153, 154, 155],
} as const;

/** Tile of each cell of a platform `length` tiles wide, left to right. */
export function platformFrames(tiles: readonly [number, number, number], length: number): number[] {
  return Array.from({ length }, (_, i) =>
    length === 1 ? tiles[1] : i === 0 ? tiles[0] : i === length - 1 ? tiles[2] : tiles[1],
  );
}

/** GID of a local id in the level files and in Phaser's tile index. */
export function gidOf(localId: number): number {
  return localId + 1;
}

/**
 * Tiles with edge variants, as GIDs: alone, left edge, middle, right edge (palette in
 * `levels/README.md`). The generator redraws them at the chunk joins (ADR 0013).
 */
export const EDGE_FAMILIES: readonly (readonly [number, number, number, number])[] = [
  [21, 22, 23, 24], // grass on top of the ground
  [121, 122, 123, 124], // dirt below the grass
  [1, 2, 3, 4], // one-row platform
];

/**
 * Theme tables (ADR 0015, plan 1g2, decision 1): GID of the base palette (`levels/README.md`,
 * the meadow) → GID of the theme; 0 = the decoration does not exist in that theme. Spike,
 * spring, coin, heart, flag and gem are not in the tables: they look the same everywhere.
 */
const themeTable = (rows: readonly (readonly [number, number])[]): ReadonlyMap<number, number> =>
  new Map(rows);

/** One-row platform, top of the ground and dirt, each with its 4 variants. */
function terrainRows(platform: number, top: number): [number, number][] {
  return [0, 1, 2, 3].flatMap((i): [number, number][] => [
    [1 + i, platform + i],
    [21 + i, top + i],
    [121 + i, 121 + i],
  ]);
}

/** Spike, signpost and lava: the same in every theme. */
const SHARED_ROWS: [number, number][] = [
  [69, 69],
  [86, 86],
  [34, 34],
];

/** Sprout, tall plant, pine and mushroom → what the theme draws in their place. */
function decorRows(
  sprout: number,
  tall: number,
  pine: number,
  mushroom: number,
): [number, number][] {
  return [
    [125, sprout],
    [126, tall],
    [127, pine],
    [129, mushroom],
  ];
}

/** Tiles in `tilemap_packed.png`; an expansion sheet starts right after (ADR 0012). */
export const BASE_TILECOUNT = 180;

/**
 * Sheet of an expansion theme (ADR 0012, "Fase com tileset de expansão"): the packs bring no
 * .tsx, so the attributes live here (from each pack's `Tilesheet.txt`: 18 × 18, no margin
 * or spacing in the `_packed` sheet) and the build checks them against the PNG.
 */
export interface ExpansionSheet {
  /** Name of the tileset embedded in the level; the scene binds it to the texture. */
  name: string;
  /** Relative to `assets/kenney/`. */
  image: string;
  columns: number;
  tilecount: number;
}

export const EXPANSION_SHEETS: Partial<Record<Theme, ExpansionSheet>> = {
  farm: {
    name: "farm",
    image: "pixel-platformer-farm/Tilemap/tilemap_packed.png",
    columns: 16,
    tilecount: 112,
  },
  factory: {
    name: "industrial",
    image: "pixel-platformer-industrial/Tilemap/tilemap_packed.png",
    columns: 16,
    tilecount: 112,
  },
  temple: {
    name: "marble",
    image: "pixel-platformer-blocks/Tilemap/marble_packed.png",
    columns: 9,
    tilecount: 81,
  },
  candy: {
    name: "food",
    image: "pixel-platformer-food/Tilemap/tilemap_packed.png",
    columns: 16,
    tilecount: 112,
  },
  castle: {
    name: "rock",
    image: "pixel-platformer-blocks/Tilemap/rock_packed.png",
    columns: 9,
    tilecount: 81,
  },
};

/** GID, in a level, of a local id of the expansion sheet (`firstgid` 181). */
export function expansionGid(localId: number): number {
  return BASE_TILECOUNT + 1 + localId;
}

type Variants = readonly [alone: number, left: number, middle: number, right: number];

/** Terrain of an expansion: local ids of the 4 variants of each family (plan 1g3, task 1). */
function expansionTerrainRows(
  platform: Variants,
  top: Variants,
  dirt: Variants,
): [number, number][] {
  return [0, 1, 2, 3].flatMap((i): [number, number][] => [
    [1 + i, expansionGid(platform[i] ?? 0)],
    [21 + i, expansionGid(top[i] ?? 0)],
    [121 + i, expansionGid(dirt[i] ?? 0)],
  ]);
}

/** Local id of an expansion decoration, or 0 when the theme has none in that place. */
const decor = (localId: number | null): number => (localId === null ? 0 : expansionGid(localId));

/** The block of the blocks pack: no edge variants, so alone repeats the middle (plan 1g3). */
const blockRow = (left: number): Variants => [left + 1, left, left + 1, left + 2];

/** All ten themes (ADR 0015); local ids of the expansions approved on the numbered sheets. */
export const THEME_TILES: Record<Theme, ReadonlyMap<number, number>> = {
  meadow: themeTable([...terrainRows(1, 21), ...decorRows(125, 126, 127, 129), ...SHARED_ROWS]),
  forest: themeTable([...terrainRows(1, 21), ...decorRows(129, 127, 127, 129), ...SHARED_ROWS]),
  farm: themeTable([
    ...expansionTerrainRows([0, 1, 2, 3], [16, 17, 18, 19], [32, 33, 34, 35]),
    ...decorRows(decor(56), decor(20), decor(73), decor(4)), // sprout, sunflower, crop, pumpkin
    ...SHARED_ROWS,
  ]),
  desert: themeTable([...terrainRows(41, 61), ...decorRows(128, 128, 0, 0), ...SHARED_ROWS]),
  cave: themeTable([...terrainRows(141, 121), ...decorRows(0, 0, 0, 129), ...SHARED_ROWS]),
  factory: themeTable([
    ...expansionTerrainRows([0, 1, 2, 3], [16, 17, 18, 19], [32, 33, 34, 35]),
    ...decorRows(decor(null), decor(42), decor(74), decor(64)), // warning sign, lamp, beacon
    ...SHARED_ROWS,
  ]),
  temple: themeTable([
    ...expansionTerrainRows([3, 3, 3, 3], blockRow(27), blockRow(36)), // plain marble
    ...decorRows(0, 0, 0, 0),
    ...SHARED_ROWS,
  ]),
  snow: themeTable([...terrainRows(81, 101), ...decorRows(0, 127, 127, 146), ...SHARED_ROWS]),
  candy: themeTable([
    ...expansionTerrainRows([4, 5, 6, 7], [20, 21, 22, 23], [36, 37, 38, 39]), // pink cake
    ...decorRows(decor(80), decor(81), decor(null), decor(null)), // candles
    ...SHARED_ROWS,
  ]),
  castle: themeTable([
    ...expansionTerrainRows([3, 3, 3, 3], blockRow(57), blockRow(66)), // textured rock
    ...decorRows(0, 0, 0, 0),
    ...SHARED_ROWS,
  ]),
};

/** GIDs a chunk or a manual level may draw: the meadow's (ADR 0012, plan 1g2). */
export const BASE_PALETTE: ReadonlySet<number> = new Set(THEME_TILES.meadow.keys());
