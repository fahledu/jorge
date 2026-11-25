// `pnpm levels:ascii <file.tmj>` writes the drawing of a chunk (or manual level) to
// `.preview/<name>.txt`; `pnpm levels:draw <file.txt>` writes the `.tmj` of a drawing to
// `levels/chunks/<name>.tmj` (`levels/manual/<name>.tmj` if the drawing has no chunk header).
// The `.tmj` stays the only source: the text lives in `.preview/` (outside git) and is made
// again from the `.tmj` before each edit (ADR 0012, "Autoria").
//
// Format of the text: a header (`name`, and for a chunk `difficulty`, `entryRow`, `exitRow`,
// `tags`), then the sections `terrain`, `decor` and `spawns`, each a grid of 15 lines, then
// `minTier` with one `col,row=N` per line, then `platforms` with one `col,row length=N` (and
// ` travel=N` on a `mover`) per platform (ADR 0017), then `phase` with one `col,row=N` per
// `spike-timed` or `fireball` whose phase is set (ADR 0017). Terrain: `#` ground, `=` platform,
// `~` lava (plan 1h4b), `^` spike,
// `.` empty. A route chunk adds `routeKind` to the header and a `routes` grid (`z` zone, `.`
// outside; ADR 0016), turned into rectangles by a fixed rule (runs of `z` per row, merged
// with the row below when equal). The edge variants of ground and platform are not drawn:
// the rule is the one of the joins between chunks (ADR 0013, `levels/README.md`).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EDGE_FAMILIES } from "../src/domain/tiles.ts";
import {
  type ChunkProperties,
  formatTmjError,
  MAP_HEIGHT,
  parseTmj,
  ROUTE_KINDS,
  type RouteKind,
  type RouteRect,
  type Spawn,
  type SpawnType,
  TILE_SIZE,
  TILESET_PATH,
  type TmjMap,
} from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";

/** Spawn letters of the preview (`levels/README.md`). */
const SPAWN_LETTERS: Record<SpawnType, string> = {
  start: "S",
  flag: "F",
  walker: "W",
  flyer: "V",
  spiky: "K",
  "flyer-v": "U",
  coin: "C",
  heart: "H",
  spring: "M",
  secret: "G",
  mover: "P",
  faller: "Q",
  "spike-timed": "T",
  fireball: "B",
  "spike-drop": "D",
};
const LETTER_SPAWNS = new Map(
  (Object.entries(SPAWN_LETTERS) as [SpawnType, string][]).map(([type, letter]) => [letter, type]),
);

/** Decoration of the base palette: GID → character. */
const DECOR_CHARS = new Map<number, string>([
  [125, "s"], // sprout
  [126, "t"], // tall plant
  [127, "p"], // pine
  [129, "m"], // mushroom
  [86, ">"], // signpost
]);
const CHAR_DECOR = new Map([...DECOR_CHARS].map(([gid, char]) => [char, gid]));

const SPIKE_GID = 69;
/** Lava: the water surface GID of the base palette (plan 1h4b). */
const LAVA_GID = 34;
const GRASS = EDGE_FAMILIES[0] as readonly number[];
const DIRT = EDGE_FAMILIES[1] as readonly number[];
const PLATFORM = EDGE_FAMILIES[2] as readonly number[];

/** An error in the text, with the line and column (from 1) to fix. */
export class AsciiError extends Error {
  readonly line: number;
  readonly column: number;
  constructor(message: string, line: number, column: number) {
    super(`line ${line}, column ${column}: ${message}`);
    this.line = line;
    this.column = column;
  }
}

/** Where the drawing is and the `.tmj` text it makes. */
export interface Drawing {
  name: string;
  kind: "chunk" | "manual";
  tmj: string;
}

/** The drawing of a parsed map; throws if a tile or spawn has no character. */
export function toAscii(map: TmjMap, name: string): string {
  const { width } = map;
  const lines: string[] = [`name: ${name}`];
  if (map.chunk !== null) {
    lines.push(
      `difficulty: ${map.chunk.difficulty}`,
      `entryRow: ${map.chunk.entryRow}`,
      `exitRow: ${map.chunk.exitRow}`,
      `tags: ${map.chunk.tags.join(", ")}`,
    );
    if (map.chunk.routeKind !== null) lines.push(`routeKind: ${map.chunk.routeKind}`);
  }
  const grid = (title: string, char: (col: number, row: number) => string): void => {
    lines.push("", title);
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      let text = "";
      for (let col = 0; col < width; col += 1) text += char(col, row);
      lines.push(text);
    }
  };
  grid("terrain", (col, row) => {
    const gid = map.terrain[row * width + col] ?? 0;
    if (gid === 0) return ".";
    if (gid === SPIKE_GID) return "^";
    if (gid === LAVA_GID) return "~";
    if (GRASS.includes(gid) || DIRT.includes(gid)) return "#";
    if (PLATFORM.includes(gid)) return "=";
    throw new Error(`terrain (col ${col}, row ${row}): GID ${gid} is not in the base palette`);
  });
  grid("decor", (col, row) => {
    const gid = map.decor[row * width + col] ?? 0;
    if (gid === 0) return ".";
    const char = DECOR_CHARS.get(gid);
    if (char === undefined)
      throw new Error(`decor (col ${col}, row ${row}): GID ${gid} has no character`);
    return char;
  });
  const cells = new Map<string, Spawn>();
  for (const spawn of map.spawns) {
    const key = `${spawn.col},${spawn.row}`;
    if (cells.has(key))
      throw new Error(`spawns (col ${spawn.col}, row ${spawn.row}): two spawns in one cell`);
    if (
      spawn.x !== spawn.col * TILE_SIZE + TILE_SIZE / 2 ||
      spawn.y !== spawn.row * TILE_SIZE + TILE_SIZE / 2
    ) {
      throw new Error(`spawns (col ${spawn.col}, row ${spawn.row}): not at the centre of its cell`);
    }
    cells.set(key, spawn);
  }
  grid("spawns", (col, row) => {
    const spawn = cells.get(`${col},${row}`);
    return spawn === undefined ? "." : SPAWN_LETTERS[spawn.type];
  });
  if (map.routes.length > 0) {
    const zone = new Set<string>();
    for (const r of map.routes) {
      for (let row = r.row; row < r.row + r.height; row += 1) {
        for (let col = r.col; col < r.col + r.width; col += 1) zone.add(`${col},${row}`);
      }
    }
    grid("routes", (col, row) => (zone.has(`${col},${row}`) ? "z" : "."));
  }
  lines.push("", "minTier");
  const tiers = [...cells.values()]
    .filter((s) => s.minTier !== undefined)
    .sort((a, b) => a.row - b.row || a.col - b.col);
  for (const s of tiers) lines.push(`${s.col},${s.row}=${s.minTier}`);
  const platforms = [...cells.values()]
    .filter((s) => s.length !== undefined)
    .sort((a, b) => a.row - b.row || a.col - b.col);
  if (platforms.length > 0) {
    lines.push("", "platforms");
    for (const s of platforms) {
      const travel = s.travel === undefined ? "" : ` travel=${s.travel}`;
      lines.push(`${s.col},${s.row} length=${s.length}${travel}`);
    }
  }
  const phased = [...cells.values()]
    .filter((s) => s.phase !== undefined)
    .sort((a, b) => a.row - b.row || a.col - b.col);
  if (phased.length > 0) {
    lines.push("", "phase");
    for (const s of phased) lines.push(`${s.col},${s.row}=${s.phase}`);
  }
  return `${lines.join("\n")}\n`;
}

interface Section {
  /** Line number (from 1) of the first line after the title. */
  first: number;
  lines: string[];
}

/** The `.tmj` of a drawing; throws `AsciiError` for a character or line that does not fit. */
export function fromAscii(text: string): Drawing {
  const all = text.replace(/\r\n/g, "\n").split("\n");
  const header = new Map<string, { value: string; line: number }>();
  const sections = new Map<string, Section>();
  let current: Section | null = null;
  all.forEach((raw, index) => {
    const line = index + 1;
    if (raw.trim() === "") {
      current = null;
      return;
    }
    if (current !== null) {
      current.lines.push(raw);
      return;
    }
    if (
      ["terrain", "decor", "spawns", "routes", "minTier", "platforms", "phase"].includes(raw.trim())
    ) {
      current = { first: line + 1, lines: [] };
      sections.set(raw.trim(), current);
      return;
    }
    const colon = raw.indexOf(":");
    if (colon < 0) throw new AsciiError(`expected "key: value" or a section title`, line, 1);
    const key = raw.slice(0, colon).trim();
    if (!["name", "difficulty", "entryRow", "exitRow", "tags", "routeKind"].includes(key)) {
      throw new AsciiError(`unknown header "${key}"`, line, 1);
    }
    header.set(key, { value: raw.slice(colon + 1).trim(), line });
  });

  const name = header.get("name")?.value ?? "";
  if (name === "") throw new AsciiError('missing "name"', 1, 1);
  const chunkKeys = ["difficulty", "entryRow", "exitRow", "tags"];
  const isChunk = chunkKeys.some((key) => header.has(key));
  const intHeader = (key: string): number => {
    const entry = header.get(key);
    if (entry === undefined) throw new AsciiError(`missing "${key}"`, 1, 1);
    if (!/^\d+$/.test(entry.value))
      throw new AsciiError(`"${key}" must be an integer`, entry.line, key.length + 3);
    return Number(entry.value);
  };
  let chunk: ChunkProperties | null = null;
  const kindEntry = header.get("routeKind");
  let routeKind: RouteKind | null = null;
  if (kindEntry !== undefined) {
    const kinds: readonly string[] = ROUTE_KINDS;
    if (!kinds.includes(kindEntry.value)) {
      throw new AsciiError(`"routeKind" must be ${ROUTE_KINDS.join(" or ")}`, kindEntry.line, 12);
    }
    routeKind = kindEntry.value as RouteKind; // checked just above
  }
  if (isChunk) {
    chunk = {
      difficulty: intHeader("difficulty"),
      entryRow: intHeader("entryRow"),
      exitRow: intHeader("exitRow"),
      tags: (header.get("tags")?.value ?? "")
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t !== ""),
      routeKind,
    };
  }

  const grids = new Map<string, string[]>();
  let width = 0;
  const titles = ["terrain", "decor", "spawns", ...(sections.has("routes") ? ["routes"] : [])];
  for (const title of titles) {
    const section = sections.get(title);
    if (section === undefined) throw new AsciiError(`missing section "${title}"`, all.length, 1);
    if (section.lines.length !== MAP_HEIGHT) {
      throw new AsciiError(
        `section "${title}" has ${section.lines.length} lines, expected ${MAP_HEIGHT}`,
        section.first,
        1,
      );
    }
    section.lines.forEach((row, index) => {
      if (width === 0) width = row.length;
      if (row.length !== width) {
        throw new AsciiError(
          `line is ${row.length} wide, expected ${width}`,
          section.first + index,
          1,
        );
      }
    });
    grids.set(title, section.lines);
  }
  const cellAt = (title: string, col: number, row: number): string =>
    (grids.get(title) as string[])[row]?.[col] ?? "."; // the sections were checked above
  const lineOf = (title: string, row: number): number =>
    (sections.get(title) as Section).first + row;

  // Terrain: the edge variants by the rule of the joins.
  const solidAt = (col: number, row: number): boolean => {
    if (col < 0 || col >= width) return true; // the edge of the map counts as ground
    const char = cellAt("terrain", col, row);
    return char === "#" || char === "=";
  };
  const terrain = new Array<number>(width * MAP_HEIGHT).fill(0);
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const char = cellAt("terrain", col, row);
      const at = row * width + col;
      if (char === ".") continue;
      if (char === "^" || char === "~") {
        terrain[at] = char === "^" ? SPIKE_GID : LAVA_GID;
        continue;
      }
      if (char !== "#" && char !== "=") {
        throw new AsciiError(
          `unknown terrain character "${char}"`,
          lineOf("terrain", row),
          col + 1,
        );
      }
      const left = solidAt(col - 1, row);
      const right = solidAt(col + 1, row);
      const variant = !left && !right ? 0 : !left ? 1 : !right ? 3 : 2;
      // Under ground or lava (plan 1h4b), dirt; under air, grass.
      const covered = row > 0 && (solidAt(col, row - 1) || cellAt("terrain", col, row - 1) === "~");
      const family = char === "=" ? PLATFORM : covered ? DIRT : GRASS;
      terrain[at] = family[variant] as number; // variant 0 to 3
    }
  }
  const decor = new Array<number>(width * MAP_HEIGHT).fill(0);
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const char = cellAt("decor", col, row);
      if (char === ".") continue;
      const gid = CHAR_DECOR.get(char);
      if (gid === undefined) {
        throw new AsciiError(`unknown decor character "${char}"`, lineOf("decor", row), col + 1);
      }
      decor[row * width + col] = gid;
    }
  }

  // minTier: `col,row=N`, each on a cell with a spawn.
  const tiers = new Map<string, number>();
  const tierSection = sections.get("minTier");
  tierSection?.lines.forEach((raw, index) => {
    const line = tierSection.first + index;
    const match = /^(\d+),(\d+)=(\d+)$/.exec(raw.trim());
    if (match === null) throw new AsciiError(`expected "col,row=N", got "${raw}"`, line, 1);
    const [col, row] = [Number(match[1]), Number(match[2])];
    if (cellAt("spawns", col, row) === ".") {
      throw new AsciiError(`minTier on a cell with no spawn (col ${col}, row ${row})`, line, 1);
    }
    tiers.set(`${col},${row}`, Number(match[3]));
  });

  // platforms: `col,row length=N` and, on a mover, ` travel=N` (ADR 0017).
  const platformProps = new Map<string, { name: string; type: string; value: number }[]>();
  const platformSection = sections.get("platforms");
  platformSection?.lines.forEach((raw, index) => {
    const line = platformSection.first + index;
    const match = /^(\d+),(\d+) length=(\d+)(?: travel=(\d+))?$/.exec(raw.trim());
    if (match === null) {
      throw new AsciiError(`expected "col,row length=N [travel=N]", got "${raw}"`, line, 1);
    }
    const [col, row] = [Number(match[1]), Number(match[2])];
    if (cellAt("spawns", col, row) === ".") {
      throw new AsciiError(`platform on a cell with no spawn (col ${col}, row ${row})`, line, 1);
    }
    const props = [{ name: "length", type: "int", value: Number(match[3]) }];
    if (match[4] !== undefined)
      props.push({ name: "travel", type: "int", value: Number(match[4]) });
    platformProps.set(`${col},${row}`, props);
  });

  // phase: `col,row=N`, each on a cell with a spawn (ADR 0017).
  const phases = new Map<string, number>();
  const phaseSection = sections.get("phase");
  phaseSection?.lines.forEach((raw, index) => {
    const line = phaseSection.first + index;
    const match = /^(\d+),(\d+)=(\d+)$/.exec(raw.trim());
    if (match === null) throw new AsciiError(`expected "col,row=N", got "${raw}"`, line, 1);
    const [col, row] = [Number(match[1]), Number(match[2])];
    if (cellAt("spawns", col, row) === ".") {
      throw new AsciiError(`phase on a cell with no spawn (col ${col}, row ${row})`, line, 1);
    }
    phases.set(`${col},${row}`, Number(match[3]));
  });

  const objects: Record<string, unknown>[] = [];
  for (let row = 0; row < MAP_HEIGHT; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const char = cellAt("spawns", col, row);
      if (char === ".") continue;
      const type = LETTER_SPAWNS.get(char);
      if (type === undefined) {
        throw new AsciiError(`unknown spawn letter "${char}"`, lineOf("spawns", row), col + 1);
      }
      const tier = tiers.get(`${col},${row}`);
      const properties = [
        ...(tier === undefined ? [] : [{ name: "minTier", type: "int", value: tier }]),
        ...(platformProps.get(`${col},${row}`) ?? []),
        ...(phases.has(`${col},${row}`)
          ? [{ name: "phase", type: "int", value: phases.get(`${col},${row}`) }]
          : []),
      ];
      objects.push({
        height: 0,
        id: objects.length + 1,
        name: "",
        point: true,
        ...(properties.length === 0 ? {} : { properties }),
        rotation: 0,
        type,
        visible: true,
        width: 0,
        x: col * TILE_SIZE + TILE_SIZE / 2,
        y: row * TILE_SIZE + TILE_SIZE / 2,
      });
    }
  }

  // Routes: runs of `z` per row; a run equal to one of the row above extends its rectangle.
  const rects: RouteRect[] = [];
  if (grids.has("routes")) {
    let open: RouteRect[] = [];
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      const next: RouteRect[] = [];
      let col = 0;
      while (col < width) {
        const char = cellAt("routes", col, row);
        if (char !== "z") {
          if (char !== ".") {
            throw new AsciiError(
              `unknown routes character "${char}"`,
              lineOf("routes", row),
              col + 1,
            );
          }
          col += 1;
          continue;
        }
        const first = col;
        while (col < width && cellAt("routes", col, row) === "z") col += 1;
        const runWidth = col - first;
        const above = open.find((r) => r.col === first && r.width === runWidth);
        if (above !== undefined) {
          above.height += 1;
          next.push(above);
        } else {
          const rect = { id: 0, col: first, row, width: runWidth, height: 1 };
          rects.push(rect);
          next.push(rect);
        }
      }
      open = next;
    }
  }
  rects.forEach((r, index) => {
    r.id = objects.length + index + 1;
  });

  const tileLayer = (id: number, layerName: string, data: number[]) => ({
    data: PLACEHOLDER,
    height: MAP_HEIGHT,
    id,
    name: layerName,
    opacity: 1,
    type: "tilelayer",
    visible: true,
    width,
    x: 0,
    y: 0,
    rows: data,
  });
  const map = {
    compressionlevel: -1,
    height: MAP_HEIGHT,
    infinite: false,
    layers: [
      tileLayer(1, "terrain", terrain),
      tileLayer(2, "decor", decor),
      {
        draworder: "topdown",
        id: 3,
        name: "spawns",
        objects,
        opacity: 1,
        type: "objectgroup",
        visible: true,
        x: 0,
        y: 0,
      },
      ...(rects.length === 0
        ? []
        : [
            {
              draworder: "topdown",
              id: 4,
              name: "routes",
              objects: rects.map((r) => ({
                height: r.height * TILE_SIZE,
                id: r.id,
                name: "",
                rotation: 0,
                type: "route",
                visible: true,
                width: r.width * TILE_SIZE,
                x: r.col * TILE_SIZE,
                y: r.row * TILE_SIZE,
              })),
              opacity: 1,
              type: "objectgroup",
              visible: true,
              x: 0,
              y: 0,
            },
          ]),
    ],
    nextlayerid: rects.length === 0 ? 4 : 5,
    nextobjectid: objects.length + rects.length + 1,
    orientation: "orthogonal",
    ...(chunk === null
      ? {}
      : {
          properties: [
            { name: "difficulty", type: "int", value: chunk.difficulty },
            { name: "entryRow", type: "int", value: chunk.entryRow },
            { name: "exitRow", type: "int", value: chunk.exitRow },
            ...(chunk.routeKind === null
              ? []
              : [{ name: "routeKind", type: "string", value: chunk.routeKind }]),
            ...(chunk.tags.length === 0
              ? []
              : [{ name: "tags", type: "string", value: chunk.tags.join(", ") }]),
          ],
        }),
    renderorder: "right-down",
    tiledversion: "1.10.2",
    tileheight: TILE_SIZE,
    tilesets: [{ firstgid: 1, source: "../../assets/kenney/Tiled/tileset-tiles.tsx" }],
    tilewidth: TILE_SIZE,
    type: "map",
    version: "1.10",
    width,
  };
  return { name, kind: isChunk ? "chunk" : "manual", tmj: serialize(map) };
}

const PLACEHOLDER = "@@data@@";

/**
 * Tiled's own layout: 2 spaces, keys in order, and `data` with one map row per line (the
 * rows are carried in `rows` of the layer and leave as the `data` text).
 */
function serialize(map: unknown): string {
  const text = JSON.stringify(
    map,
    (key, value: unknown) => (key === "rows" ? undefined : value),
    2,
  );
  const layers = (map as { layers: { rows?: number[]; width: number }[] }).layers;
  let out = text;
  for (const layer of layers) {
    if (layer.rows === undefined) continue;
    const rows: string[] = [];
    for (let row = 0; row < MAP_HEIGHT; row += 1) {
      rows.push(
        `        ${layer.rows.slice(row * layer.width, (row + 1) * layer.width).join(",")}`,
      );
    }
    out = out.replace(`"data": "${PLACEHOLDER}"`, `"data": [\n${rows.join(",\n")}\n      ]`);
  }
  return `${out}\n`;
}

// ---- commands ----------------------------------------------------------------------------

const root = path.resolve(import.meta.dirname, "..");

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function readTileset() {
  return parseTsx(readFileSync(path.join(root, TILESET_PATH), "utf8"));
}

function runAscii(file: string): void {
  const rel = path.relative(root, path.resolve(file)).split(path.sep).join("/");
  const kind = rel.startsWith("levels/manual/") ? "manual" : "chunk";
  const parsed = parseTmj(JSON.parse(readFileSync(path.resolve(file), "utf8")), {
    kind,
    file: rel,
    tileset: readTileset(),
  });
  if (!parsed.ok) fail(parsed.errors.map(formatTmjError).join("\n"));
  const name = path.basename(file, ".tmj");
  const out = path.join(root, ".preview", `${name}.txt`);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, toAscii(parsed.map, name));
  process.stdout.write(`${path.relative(root, out)}\n`);
}

function runDraw(file: string): void {
  let drawing: Drawing;
  try {
    drawing = fromAscii(readFileSync(path.resolve(file), "utf8"));
  } catch (error) {
    if (error instanceof AsciiError) fail(`${file}: ${error.message}`);
    throw error;
  }
  if (!/^[a-z0-9-]+$/.test(drawing.name)) {
    fail(`${file}: name "${drawing.name}" must use only a-z, 0-9 and "-"`);
  }
  const dir = drawing.kind === "chunk" ? "levels/chunks" : "levels/manual";
  const rel = `${dir}/${drawing.name}.tmj`;
  // Only a file the build accepts reaches the repository.
  const parsed = parseTmj(JSON.parse(drawing.tmj), {
    kind: drawing.kind,
    file: rel,
    tileset: readTileset(),
  });
  if (!parsed.ok) fail(parsed.errors.map(formatTmjError).join("\n"));
  writeFileSync(path.join(root, rel), drawing.tmj);
  process.stdout.write(`${rel}\n`);
}

if (import.meta.main) {
  const [command, file] = process.argv.slice(2);
  if ((command !== "ascii" && command !== "draw") || file === undefined) {
    fail("usage: node scripts/chunk-ascii.ts ascii <file.tmj> | draw <file.txt>");
  }
  if (command === "ascii") runAscii(file);
  else runDraw(file);
}
