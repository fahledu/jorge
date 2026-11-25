// What `levels:build` writes and `levels:check` compares (ADR 0012, ADR 0013): every level
// from 1 to 100, manual where `levels/manual/NNN.tmj` exists and generated otherwise, all
// through the reachability validator. Nothing is written here.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { enemiesInArcs } from "../src/domain/arc.ts";
import { flyersOutOfReach } from "../src/domain/enemies.ts";
import { generateLevels, type LibraryChunk } from "../src/domain/generator.ts";
import { lavaShapeErrors } from "../src/domain/lava.ts";
import {
  buildGeneratedLevel,
  buildManualLevel,
  type ExpansionInput,
  LEVEL_COUNT,
  tierOf,
} from "../src/domain/level.ts";
import { fireballPassageErrors, waitingPassageErrors } from "../src/domain/passage.ts";
import { checkReachable } from "../src/domain/reach.ts";
import { checkRouteChunk, checkRoutes, zoneMask } from "../src/domain/routes.ts";
import { applyTheme, THEMES, type Theme, themeOf } from "../src/domain/theme.ts";
import { EXPANSION_SHEETS } from "../src/domain/tiles.ts";
import {
  type FileKind,
  formatTmjError,
  parseTmj,
  TILE_SIZE,
  TILESET_PATH,
  type TmjMap,
} from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";

/** Where the game reads levels from; the embedded image path is relative to it. */
export const GENERATED_DIR = "levels/generated";
const MANUAL_DIR = "levels/manual";
const KENNEY_DIR = "assets/kenney";
const CHUNKS_DIR = "levels/chunks";
const CHUNK_NAME = /^[a-z0-9-]+\.tmj$/;

export interface LevelPlan {
  /** File name in `levels/generated/` → content. */
  outputs: Map<string, string>;
  errors: string[];
}

const toPosix = (p: string): string => p.split(path.sep).join("/");
const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");
const levelFile = (n: number): string => `${String(n).padStart(3, "0")}.json`;

function listTmj(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(".tmj"))
      .sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; // fs errors carry a code
    throw error;
  }
}

const PNG_SIGNATURE = "89504e470d0a1a0a";

/** Width and height from the IHDR chunk of a PNG (no dependency for 8 bytes). */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || Buffer.from(bytes.subarray(0, 8)).toString("hex") !== PNG_SIGNATURE) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** The expansion sheet of each theme, checked against its PNG (ADR 0012); a string is the error. */
function readExpansions(root: string, outDir: string): Map<Theme, ExpansionInput> | string {
  const expansions = new Map<Theme, ExpansionInput>();
  for (const theme of THEMES) {
    const sheet = EXPANSION_SHEETS[theme];
    if (sheet === undefined) continue;
    const file = path.join(root, KENNEY_DIR, sheet.image);
    const label = `${KENNEY_DIR}/${sheet.image}`;
    let bytes: Uint8Array;
    try {
      bytes = readFileSync(file);
    } catch {
      return `${label}: sheet of the ${theme} theme not found (copy it from packs/, ADR 0008)`;
    }
    const size = pngSize(bytes);
    const expected = {
      width: sheet.columns * TILE_SIZE,
      height: Math.ceil(sheet.tilecount / sheet.columns) * TILE_SIZE,
    };
    if (size === null) return `${label}: not a PNG`;
    if (size.width !== expected.width || size.height !== expected.height) {
      return `${label}: ${size.width}×${size.height} px, expected ${expected.width}×${expected.height} (${sheet.columns} columns, ${sheet.tilecount} tiles of ${TILE_SIZE} px)`;
    }
    expansions.set(theme, {
      sheet,
      imagePath: toPosix(path.relative(outDir, file)),
      imagewidth: size.width,
      imageheight: size.height,
    });
  }
  return expansions;
}

const arcMessage = (where: string, found: { id: number; col: number }, chunk = ""): string =>
  `${where}: spawn ${found.id} has its trail over the arc of a gap (column ${found.col}${chunk === "" ? "" : `, ${chunk}`}); move the enemy (ADR 0012)`;

const flyerMessage = (
  where: string,
  found: { id: number; col: number; lastRow: number; groundRow: number | null },
): string =>
  found.groundRow === null
    ? `${where}: "flyer-v" spawn ${found.id} has no ground below (column ${found.col}); move it over ground (ADR 0012)`
    : `${where}: "flyer-v" spawn ${found.id} comes down to row ${found.lastRow}, above row ${found.groundRow - 2} where whoever walks below has the head (column ${found.col}); put the spawn lower (ADR 0012)`;

const passageMessage = (where: string, found: { id: number; col: number }): string =>
  `${where}: "spike-timed" spawn ${found.id} on the floor of the tunnel needs 2 free standing columns each side, with no other spike (column ${found.col}); ADR 0017, waiting passage`;

const lavaMessage = (where: string, found: { col: number; row: number; message: string }): string =>
  `${where}: ${found.message} (column ${found.col}, row ${found.row}); plan 1h4b`;
const fireballMessage = (where: string, found: { id: number; col: number }): string =>
  `${where}: "fireball" spawn ${found.id} needs a lava pit of 3 with it in the middle, 2 standing columns each side, alone and with no platform over it (column ${found.col}); ADR 0017, waiting passage`;

/** Plans every level in memory; stops at the first error (ADR 0012). */
export function planLevels(root: string): LevelPlan {
  const outDir = path.join(root, GENERATED_DIR);
  const plan: LevelPlan = { outputs: new Map(), errors: [] };
  const fail = (...lines: string[]): LevelPlan => {
    plan.errors.push(...lines);
    plan.outputs.clear();
    return plan;
  };

  const tsxPath = path.join(root, TILESET_PATH);
  const tileset = parseTsx(readFileSync(tsxPath, "utf8"));
  const imagePath = toPosix(
    path.relative(outDir, path.resolve(path.dirname(tsxPath), tileset.image)),
  );

  const expansions = readExpansions(root, outDir);
  if (typeof expansions === "string") return fail(expansions);

  /** Reads and checks one .tmj; a string is the error lines. */
  const read = (dir: string, name: string, kind: FileKind) => {
    const file = toPosix(path.relative(root, path.join(root, dir, name)));
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(path.join(root, dir, name), "utf8"));
    } catch (error) {
      return [`${file}: invalid JSON (${error instanceof Error ? error.message : String(error)})`];
    }
    const parsed = parseTmj(json, { kind, file, tileset });
    return parsed.ok ? parsed.map : parsed.errors.map(formatTmjError);
  };

  const manual = new Map<number, TmjMap>();
  for (const name of listTmj(path.join(root, MANUAL_DIR))) {
    const number = /^(\d{3})\.tmj$/.exec(name)?.[1];
    const levelNumber = number === undefined ? 0 : Number(number);
    if (levelNumber < 1 || levelNumber > LEVEL_COUNT) {
      return fail(`${MANUAL_DIR}/${name}: name must be NNN.tmj, from 001 to ${LEVEL_COUNT}`);
    }
    const map = read(MANUAL_DIR, name, "manual");
    if (Array.isArray(map)) return fail(...map);
    manual.set(levelNumber, map);
  }

  const library: LibraryChunk[] = [];
  for (const name of listTmj(path.join(root, CHUNKS_DIR))) {
    if (!CHUNK_NAME.test(name)) {
      return fail(`${CHUNKS_DIR}/${name}: chunk names use only a-z, 0-9 and "-" (ADR 0013)`);
    }
    const map = read(CHUNKS_DIR, name, "chunk");
    if (Array.isArray(map)) return fail(...map);
    const routeErrors = checkRouteChunk(map);
    if (routeErrors.length > 0) {
      return fail(
        ...routeErrors.map(
          (e) =>
            `${CHUNKS_DIR}/${name} (col ${e.col}${e.row === undefined ? "" : `, row ${e.row}`}): ${e.message} (ADR 0016)`,
        ),
      );
    }
    library.push({ name: name.slice(0, -".tmj".length), map });
  }

  // Every chunk, even the ones of a high minTier (a chunk cannot depend on the tier to be
  // fair): ADR 0012. With a zone, once per route.
  const libraryErrors = library.flatMap(({ name, map }) => [
    ...enemiesInArcs({ ...map, zone: zoneMask(map.width, map.routes) }).map((f) =>
      arcMessage(`${CHUNKS_DIR}/${name}.tmj`, f),
    ),
    ...flyersOutOfReach(map).map((f) => flyerMessage(`${CHUNKS_DIR}/${name}.tmj`, f)),
    ...waitingPassageErrors({ ...map, zone: zoneMask(map.width, map.routes) }).map((f) =>
      passageMessage(`${CHUNKS_DIR}/${name}.tmj`, f),
    ),
    ...lavaShapeErrors(map).map((f) => lavaMessage(`${CHUNKS_DIR}/${name}.tmj`, f)),
    ...fireballPassageErrors(map).map((f) => fireballMessage(`${CHUNKS_DIR}/${name}.tmj`, f)),
  ]);
  if (libraryErrors.length > 0) return fail(...libraryErrors);
  const widths = new Map(library.map((c) => [c.name, c.map.width]));
  /** The chunk of a generated level that holds a column. */
  const chunkAt = (chunks: readonly string[], col: number): string | undefined => {
    let start = 0;
    return chunks.find((name) => {
      start += widths.get(name) ?? 0;
      return col < start;
    });
  };

  // All generated levels in one pass, each with the history of the ones before (1h4c).
  const generatedLevels = generateLevels(library, LEVEL_COUNT, new Set(manual.keys()));
  for (let n = 1; n <= LEVEL_COUNT; n += 1) {
    const manualMap = manual.get(n);
    let map: TmjMap;
    let built: string;
    let label: string;
    const expansion = expansions.get(themeOf(tierOf(n)));
    try {
      if (manualMap !== undefined) {
        const manualLabel = `level ${n} (${MANUAL_DIR}/${levelFile(n).replace(".json", ".tmj")})`;
        if (manualMap.spawns.filter((s) => s.type === "secret").length > 1) {
          return fail(`${manualLabel}: a level has at most one "secret" spawn`);
        }
        // The same swap as a generated level of the same tier (plan 1g2, decision 3).
        map = {
          ...manualMap,
          ...applyTheme(manualMap.terrain, manualMap.decor, themeOf(tierOf(n))),
        };
        label = manualLabel;
        const found = enemiesInArcs(map);
        if (found.length > 0) return fail(...found.map((f) => arcMessage(manualLabel, f)));
        const high = flyersOutOfReach(map);
        if (high.length > 0) return fail(...high.map((f) => flyerMessage(manualLabel, f)));
        built = buildManualLevel({
          levelNumber: n,
          source: `manual/${levelFile(n).replace(".json", ".tmj")}`,
          map,
          tileset,
          imagePath,
          sha256,
          expansion,
        }).json;
      } else {
        const generated = generatedLevels.get(n);
        if (generated === undefined) return fail(`level ${n}: not generated`);
        if (!generated.ok) return fail(generated.error);
        map = generated.map;
        label = `level ${n} (chunks ${generated.chunks.join(", ")})`;
        const zone = zoneMask(map.width, map.routes);
        const found = enemiesInArcs({ ...map, zone });
        if (found.length > 0) {
          return fail(
            ...found.map((f) => {
              const chunk = chunkAt(generated.chunks, f.col);
              return arcMessage(label, f, chunk === undefined ? undefined : `chunk ${chunk}`);
            }),
          );
        }
        const start = map.spawns.find((s) => s.type === "start");
        const flag = map.spawns.find((s) => s.type === "flag");
        if (start === undefined || flag === undefined) {
          return fail(`${label}: needs one "start" and one "flag" spawn`);
        }
        const routes = checkRoutes({
          width: map.width,
          terrain: map.terrain,
          start,
          flag,
          zone,
          spawns: map.spawns,
          ...(generated.exitFrom === null ? {} : { exitFrom: generated.exitFrom }),
        });
        if (!routes.ok) {
          const chunk = chunkAt(generated.chunks, routes.col);
          return fail(
            `level ${n}: route test ${routes.test} fails at column ${routes.col} (chunk ${chunk}); ADR 0016`,
          );
        }
        built = buildGeneratedLevel({
          levelNumber: n,
          seed: generated.seed,
          chunks: generated.chunks,
          map,
          tileset,
          imagePath,
          sha256,
          expansion,
        }).json;
      }
    } catch (error) {
      return fail(`level ${n}: ${error instanceof Error ? error.message : String(error)}`);
    }
    const start = map.spawns.find((s) => s.type === "start");
    const flag = map.spawns.find((s) => s.type === "flag");
    if (start === undefined || flag === undefined) {
      return fail(`${label}: needs one "start" and one "flag" spawn`);
    }
    // Lava and fireballs again on the whole level: a join can break them (plan 1h4b).
    const shapes = [
      ...lavaShapeErrors(map).map((f) => lavaMessage(label, f)),
      ...fireballPassageErrors(map).map((f) => fireballMessage(label, f)),
    ];
    if (shapes.length > 0) return fail(...shapes);
    const reach = checkReachable({
      width: map.width,
      terrain: map.terrain,
      start,
      flag,
      spawns: map.spawns,
      zone: zoneMask(map.width, map.routes),
    });
    if (!reach.ok) {
      return fail(`${label}: the flag is not reachable; farthest column ${reach.farthestCol}`);
    }
    plan.outputs.set(levelFile(n), built);
  }
  return plan;
}
