// `pnpm levels:preview <file.tmj | NNN.json>` and `pnpm levels:preview --sheet [tiles |
// characters | backgrounds | farm | industrial | food | marble | rock]`: PNG previews
// in .preview/, so an agent can see what it wrote (ADR 0012). Draws in Playwright's
// Chromium on a 2D canvas, without a server and without a PNG library.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { FIREBALL_FRAME_TOP, FIREBALL_RISE_PX } from "../src/domain/moving.ts";
import { entryPointsOf, zoneMask } from "../src/domain/routes.ts";
import {
  gidOf,
  HAZARD_FRAMES,
  LAVA_TILE,
  PLATFORM_TILES,
  platformFrames,
  SPIKE_TILES,
} from "../src/domain/tiles.ts";
import {
  MAP_HEIGHT,
  parseTmj,
  type RouteRect,
  type Spawn,
  type SpawnType,
  TILE_SIZE,
  TILESET_PATH,
} from "../src/domain/tmj.ts";
import { parseTsx } from "../src/domain/tsx.ts";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, ".preview");
const MAP_ZOOM = 2;
const SHEET_ZOOM = 3;

/** Marker letter and color of each spawn type in the preview. */
/** GIDs of the platforms by length (1 to 3), to draw them in the browser (ADR 0017). */
const PLATFORM_GIDS = {
  mover: [0, 1, 2, 3].map((n) => platformFrames(PLATFORM_TILES.mover, n).map(gidOf)),
  faller: [0, 1, 2, 3].map((n) => platformFrames(PLATFORM_TILES.faller, n).map(gidOf)),
};

const MARKERS: Record<SpawnType, { letter: string; color: string }> = {
  start: { letter: "S", color: "#2e7d32" },
  flag: { letter: "F", color: "#c62828" },
  walker: { letter: "W", color: "#6a1b9a" },
  flyer: { letter: "V", color: "#ad1457" },
  spiky: { letter: "K", color: "#4e342e" },
  "flyer-v": { letter: "U", color: "#283593" },
  coin: { letter: "C", color: "#f9a825" },
  heart: { letter: "H", color: "#d81b60" },
  spring: { letter: "M", color: "#00838f" },
  secret: { letter: "G", color: "#0277bd" },
  mover: { letter: "P", color: "#5d4037" },
  faller: { letter: "Q", color: "#546e7a" },
  "spike-timed": { letter: "T", color: "#e65100" },
  "spike-drop": { letter: "D", color: "#bf360c" },
  fireball: { letter: "B", color: "#ff6f00" },
};

interface PreviewMap {
  width: number;
  terrain: number[];
  decor: number[];
  /** `length` and `travel` only on the platforms of ADR 0017. */
  spawns: { type: SpawnType; x: number; y: number; length?: number; travel?: number }[];
  /** Second tileset of an expansion theme (ADR 0012): GIDs from `firstgid` on. */
  expansion?: { url: string; columns: number; firstgid: number };
  /** Cells of the zone of the alternative route (1), drawn tinted (ADR 0016). */
  zone: number[];
  /** Columns of the points of entry, marked `E` on top. */
  entries: number[];
}

/** Zone and points of entry of a map, for the preview. */
function routeMarks(
  width: number,
  terrain: number[],
  routes: readonly RouteRect[],
  spawns: PreviewMap["spawns"],
) {
  const zone = zoneMask(width, routes);
  const flag = spawns.find((s) => s.type === "flag");
  const flagCol = flag === undefined ? -1 : Math.floor(flag.x / TILE_SIZE);
  // The platforms enter the validator's terrain (ADR 0017).
  const asSpawns: Spawn[] = spawns.map((s, i) => ({
    ...s,
    id: i + 1,
    col: Math.floor(s.x / TILE_SIZE),
    row: Math.floor(s.y / TILE_SIZE),
  }));
  const entries = routes.length === 0 ? [] : entryPointsOf(width, terrain, zone, flagCol, asSpawns);
  return {
    zone: [...zone],
    entries: entries.flatMap((e) =>
      Array.from({ length: e.last - e.first + 1 }, (_, i) => e.first + i),
    ),
  };
}

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function skyColor(): string {
  const css = readFileSync(path.join(root, "src/ui/tokens.css"), "utf8");
  return /--color-sky:\s*([^;]+);/.exec(css)?.[1]?.trim() ?? "#5aa9e6";
}

const tsxPath = path.join(root, TILESET_PATH);
const tileset = parseTsx(readFileSync(tsxPath, "utf8"));
const pngUrl = (file: string): string =>
  `data:image/png;base64,${readFileSync(file).toString("base64")}`;
const sheetUrl = pngUrl(path.resolve(path.dirname(tsxPath), tileset.image));

/** A numbered sheet: any image of the pack cut in square cells. */
interface Sheet {
  name: string;
  url: string;
  columns: number;
  tilecount: number;
  tile: number;
  /** GID of local id 0 in a level: 1 for the base pack, 181 for an expansion (ADR 0012). */
  firstgid: number;
}

/** Expansion sheets: no .tsx in the packs; 18 px cells, no margin or spacing (Tilesheet.txt). */
const expansionSheet = (name: string, image: string, columns: number, tilecount: number) => ({
  name: `expansion-${name}`,
  url: pngUrl(path.join(root, "assets/kenney", image)),
  columns,
  tilecount,
  tile: TILE_SIZE,
  firstgid: 181,
});

const kenneyTilemap = (file: string): string => path.join(root, "assets/kenney/Tilemap", file);
const SHEETS: Record<string, () => Sheet> = {
  tiles: () => ({
    name: "tileset-tiles",
    url: sheetUrl,
    columns: tileset.columns,
    tilecount: tileset.tilecount,
    tile: TILE_SIZE,
    firstgid: 1,
  }),
  characters: () => {
    const tsx = path.join(root, "assets/kenney/Tiled/tileset-characters.tsx");
    const chars = parseTsx(readFileSync(tsx, "utf8"));
    return {
      name: "characters",
      url: pngUrl(path.resolve(path.dirname(tsx), chars.image)),
      columns: chars.columns,
      tilecount: chars.tilecount,
      tile: 24,
      firstgid: 1,
    };
  },
  // No .tsx for the backgrounds: 192×72 packed, 24 px cells, 8 × 3.
  backgrounds: () => ({
    name: "backgrounds",
    url: pngUrl(kenneyTilemap("tilemap-backgrounds_packed.png")),
    columns: 8,
    tilecount: 24,
    tile: 24,
    firstgid: 1,
  }),
  farm: () => expansionSheet("farm", "pixel-platformer-farm/Tilemap/tilemap_packed.png", 16, 112),
  industrial: () =>
    expansionSheet("industrial", "pixel-platformer-industrial/Tilemap/tilemap_packed.png", 16, 112),
  food: () => expansionSheet("food", "pixel-platformer-food/Tilemap/tilemap_packed.png", 16, 112),
  marble: () =>
    expansionSheet("marble", "pixel-platformer-blocks/Tilemap/marble_packed.png", 9, 81),
  rock: () => expansionSheet("rock", "pixel-platformer-blocks/Tilemap/rock_packed.png", 9, 81),
};

function readMap(file: string): PreviewMap {
  const full = path.resolve(file);
  const json: unknown = JSON.parse(readFileSync(full, "utf8"));
  if (full.endsWith(".json")) {
    // Generated level: already validated by the build; read its layers as they are.
    const level = json as {
      width: number;
      layers: {
        name: string;
        data?: number[];
        objects?: (PreviewMap["spawns"][number] & {
          id: number;
          width: number;
          height: number;
          properties?: { name: string; value: number }[];
        })[];
      }[];
      tilesets: { image: string; columns: number; firstgid: number }[];
    };
    const layer = (name: string) => level.layers.find((l) => l.name === name);
    const second = level.tilesets[1];
    const terrain = layer("terrain")?.data ?? [];
    const routes = (layer("routes")?.objects ?? []).map((o) => ({
      id: o.id,
      col: o.x / TILE_SIZE,
      row: o.y / TILE_SIZE,
      width: o.width / TILE_SIZE,
      height: o.height / TILE_SIZE,
    }));
    const spawns: PreviewMap["spawns"] = (layer("spawns")?.objects ?? []).map((o) => {
      const prop = (name: string) => o.properties?.find((p) => p.name === name)?.value;
      const length = prop("length");
      const travel = prop("travel");
      return {
        type: o.type,
        x: o.x,
        y: o.y,
        ...(length === undefined ? {} : { length }),
        ...(travel === undefined ? {} : { travel }),
      };
    });
    return {
      width: level.width,
      ...routeMarks(level.width, terrain, routes, spawns),
      terrain,
      decor: layer("decor")?.data ?? [],
      spawns,
      ...(second && {
        expansion: {
          url: pngUrl(path.resolve(path.dirname(full), second.image)),
          columns: second.columns,
          firstgid: second.firstgid,
        },
      }),
    };
  }
  const rel = path.relative(root, full).split(path.sep).join("/");
  const kind = rel.startsWith("levels/chunks/") ? "chunk" : "manual";
  const parsed = parseTmj(json, { kind, file: rel, tileset });
  if (!parsed.ok) {
    fail(parsed.errors.map((e) => `${e.file} [${e.layer ?? "-"}] ${e.message}`).join("\n"));
  }
  const { map } = parsed;
  return { ...map, ...routeMarks(map.width, map.terrain, map.routes, map.spawns) };
}

async function render(
  task: { kind: "sheet"; sheet: Sheet } | { kind: "map"; map: PreviewMap },
): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const dataUrl = await page.evaluate(
      async ({
        task,
        sheetUrl,
        sky,
        columns,
        tile,
        height,
        markers,
        platformGids,
        spikeGid,
        lava,
        zoom,
      }) => {
        const image = new Image();
        image.src = sheetUrl;
        await image.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2D context");
        const hazards = new Image();
        hazards.src = lava.url;
        await hazards.decode();
        const drawHazard = (
          frame: number,
          x: number,
          y: number,
          size: number,
          flip = false,
        ): void => {
          ctx.save();
          if (flip) {
            ctx.translate(0, 2 * y + size);
            ctx.scale(1, -1);
          }
          ctx.drawImage(hazards, frame * tile, 0, tile, tile, x, y, size, size);
          ctx.restore();
        };
        const expansion = task.kind === "map" ? task.map.expansion : undefined;
        const expansionImage = new Image();
        if (expansion) {
          expansionImage.src = expansion.url;
          await expansionImage.decode();
        }
        const drawTile = (gid: number, x: number, y: number, size: number): void => {
          if (gid === 0) return;
          const second = expansion !== undefined && gid >= expansion.firstgid;
          const id = gid - (second ? expansion.firstgid : 1);
          const cols = second ? expansion.columns : columns;
          const sx = (id % cols) * tile;
          const sy = Math.floor(id / cols) * tile;
          ctx.drawImage(second ? expansionImage : image, sx, sy, tile, tile, x, y, size, size);
        };

        if (task.kind === "sheet") {
          const { sheet } = task;
          const sheetImage = new Image();
          sheetImage.src = sheet.url;
          await sheetImage.decode();
          const size = sheet.tile * zoom.sheet;
          const { columns, tilecount } = sheet;
          const rows = Math.ceil(tilecount / columns);
          canvas.width = columns * size;
          canvas.height = rows * size;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.font = "bold 10px monospace";
          for (let id = 0; id < tilecount; id++) {
            const x = (id % columns) * size;
            const y = Math.floor(id / columns) * size;
            const sx = (id % columns) * sheet.tile;
            const sy = Math.floor(id / columns) * sheet.tile;
            ctx.drawImage(sheetImage, sx, sy, sheet.tile, sheet.tile, x, y, size, size);
            ctx.strokeStyle = "rgba(0,0,0,0.35)";
            ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
            const label = `${id}/${id + sheet.firstgid}`; // local id / GID
            ctx.fillStyle = "rgba(0,0,0,0.7)";
            ctx.fillRect(x + 1, y + 1, ctx.measureText(label).width + 4, 12);
            ctx.fillStyle = "#fff";
            ctx.fillText(label, x + 3, y + 10);
          }
        } else {
          const { map } = task;
          const size = tile * zoom.map;
          const ruler = 14;
          canvas.width = map.width * size;
          canvas.height = height * size + ruler;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, canvas.width, height * size);
          for (const data of [map.decor, map.terrain]) {
            data.forEach((gid, i) => {
              const x = (i % map.width) * size;
              const y = Math.floor(i / map.width) * size;
              if (data === map.terrain && gid === lava.gid) {
                // Lava (plan 1h4b): the surface frame under a cell that is not lava.
                const surface = (map.terrain[i - map.width] ?? 0) !== lava.gid;
                drawHazard(surface ? lava.frames.lavaSurface : lava.frames.lavaBody, x, y, size);
              } else drawTile(gid, x, y, size);
            });
          }
          // Zone of the alternative route: a tint, its outline, and `E` over the entries.
          ctx.fillStyle = "rgba(255, 64, 160, 0.28)";
          ctx.strokeStyle = "rgba(160, 0, 90, 0.9)";
          ctx.lineWidth = 2;
          const inZone = (c: number, r: number): boolean =>
            c >= 0 && c < map.width && r >= 0 && r < height && map.zone[r * map.width + c] === 1;
          for (let r = 0; r < height; r += 1) {
            for (let c = 0; c < map.width; c += 1) {
              if (!inZone(c, r)) continue;
              const x = c * size;
              const y = r * size;
              ctx.fillRect(x, y, size, size);
              const line = (x1: number, y1: number, x2: number, y2: number): void => {
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
              };
              if (!inZone(c, r - 1)) line(x, y + 1, x + size, y + 1);
              if (!inZone(c, r + 1)) line(x, y + size - 1, x + size, y + size - 1);
              if (!inZone(c - 1, r)) line(x + 1, y, x + 1, y + size);
              if (!inZone(c + 1, r)) line(x + size - 1, y, x + size - 1, y + size);
            }
          }
          ctx.font = "bold 14px monospace";
          for (const col of map.entries) {
            ctx.fillStyle = "rgba(160, 0, 90, 0.95)";
            ctx.fillRect(col * size, 0, size, size);
            ctx.fillStyle = "#fff";
            ctx.fillText("E", col * size + 13, 24);
          }
          // Column ruler every 5 tiles, under the map.
          ctx.fillStyle = "#222";
          ctx.fillRect(0, height * size, canvas.width, ruler);
          ctx.font = "bold 11px monospace";
          for (let col = 0; col < map.width; col += 5) {
            ctx.fillStyle = "rgba(255,255,255,0.25)";
            ctx.fillRect(col * size, 0, 1, height * size);
            ctx.fillStyle = "#fff";
            ctx.fillText(String(col), col * size + 2, height * size + 11);
          }
          // Platforms of ADR 0017: the drawing at the left end; the track of a mover outlined.
          for (const spawn of map.spawns) {
            if (spawn.length === undefined) continue;
            const col = Math.floor(spawn.x / tile);
            const row = Math.floor(spawn.y / tile);
            const gids = spawn.type === "mover" ? platformGids.mover : platformGids.faller;
            gids[spawn.length]?.forEach((gid, i) => {
              drawTile(gid, (col + i) * size, row * size, size);
            });
            if (spawn.travel !== undefined) {
              ctx.strokeStyle = "rgba(93, 64, 55, 0.95)";
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 4]);
              const span = spawn.length + spawn.travel;
              ctx.strokeRect(col * size + 1, row * size + 1, span * size - 2, size - 2);
              ctx.setLineDash([]);
            }
          }
          // Spikes of ADR 0017: the spike tile, upside down for a `spike-drop`, with the column
          // of its fall outlined down to the floor.
          for (const spawn of map.spawns) {
            if (spawn.type !== "spike-timed" && spawn.type !== "spike-drop") continue;
            const col = Math.floor(spawn.x / tile);
            const row = Math.floor(spawn.y / tile);
            if (spawn.type === "spike-timed") {
              drawTile(spikeGid, col * size, row * size, size);
              continue;
            }
            ctx.save();
            ctx.translate(0, (2 * row + 1) * size);
            ctx.scale(1, -1);
            drawTile(spikeGid, col * size, row * size, size);
            ctx.restore();
            let floor = row + 1;
            while (floor < height && (map.terrain[floor * map.width + col] ?? 0) === 0) floor += 1;
            ctx.strokeStyle = "rgba(191, 54, 12, 0.95)";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(
              col * size + 1,
              (row + 1) * size + 1,
              size - 2,
              (floor - row - 1) * size - 2,
            );
            ctx.setLineDash([]);
          }
          // Fireballs (plan 1h4b): at the top of their jump, with the column of it outlined.
          for (const spawn of map.spawns) {
            if (spawn.type !== "fireball") continue;
            const col = Math.floor(spawn.x / tile);
            const row = Math.floor(spawn.y / tile);
            const surface = (row + 1) * size;
            const top = surface - (lava.rise + lava.frameTop) * zoom.map;
            drawHazard(lava.frames.fireball, col * size, top, size);
            ctx.strokeStyle = "rgba(255, 111, 0, 0.95)";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(col * size + 1, top + 1, size - 2, surface - top - 2);
            ctx.setLineDash([]);
          }
          ctx.font = "bold 12px monospace";
          for (const spawn of map.spawns) {
            const marker = markers[spawn.type];
            const x = spawn.x * zoom.map;
            const y = spawn.y * zoom.map;
            ctx.fillStyle = marker.color;
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fff";
            ctx.fillText(marker.letter, x - 4, y + 4);
          }
        }
        return canvas.toDataURL("image/png");
      },
      {
        task,
        sheetUrl,
        sky: skyColor(),
        columns: tileset.columns,
        tile: TILE_SIZE,
        height: MAP_HEIGHT,
        markers: MARKERS,
        platformGids: PLATFORM_GIDS,
        spikeGid: gidOf(SPIKE_TILES[0]),
        lava: {
          url: pngUrl(path.join(root, "assets/own/hazards.png")),
          gid: gidOf(LAVA_TILE),
          frames: HAZARD_FRAMES,
          rise: FIREBALL_RISE_PX,
          frameTop: FIREBALL_FRAME_TOP,
        },
        zoom: { map: MAP_ZOOM, sheet: SHEET_ZOOM },
      },
    );
    return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  } finally {
    await browser.close();
  }
}

const usage =
  "usage: pnpm levels:preview <file.tmj | NNN.json> | --sheet [tiles | characters | backgrounds | farm | industrial | food | marble | rock]";
const arg = process.argv[2];
if (!arg) fail(usage);
mkdirSync(outDir, { recursive: true });
const isSheet = arg === "--sheet";
const makeSheet = isSheet ? SHEETS[process.argv[3] ?? "tiles"] : undefined;
if (isSheet && !makeSheet) fail(usage);
const sheet = makeSheet?.();
const png = await render(sheet ? { kind: "sheet", sheet } : { kind: "map", map: readMap(arg) });
const name = sheet ? sheet.name : path.basename(arg).replace(/\.(tmj|json)$/, "");
const target = path.join(outDir, `${name}.png`);
writeFileSync(target, png);
process.stdout.write(`levels:preview: ${path.relative(root, target)}\n`);
