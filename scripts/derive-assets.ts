// `pnpm assets:derive` (plan 1h4b, ADR 0008): the sprites of `assets/own/`, derived from
// the Kenney CC0 sheets by a fixed recipe, so the same sheets always give the same bytes.
// `hazards.png` holds three 18×18 frames: lava surface, lava body and the fireball.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Rgba, readPng, writePng } from "./png.ts";

const TILE = 18;
export const OWN_DIR = "assets/own";
export const HAZARDS_FILE = "hazards.png";

/** Where each frame comes from (`levels/README.md` has the numbered sheets). */
export const SOURCES = {
  base: { file: "assets/kenney/Tilemap/tilemap_packed.png", columns: 20 },
  food: { file: "assets/kenney/pixel-platformer-food/Tilemap/tilemap_packed.png", columns: 16 },
  /** Water surface and water body of the base sheet. */
  lavaSurface: 33,
  lavaBody: 73,
  /** Candle of the food sheet; the flame is its top 11 rows, columns 4 to 13. */
  candle: 80,
  flame: { x: 4, y: 0, width: 10, height: 11 },
  /**
   * The wick inside the flame, its outline and the inside of the flame: the wick takes the
   * inside colour, and the outline on the last row, so the fireball has no stripe.
   */
  wick: { colour: [220, 225, 231], outline: [67, 74, 95], inside: [253, 190, 83] },
} as const;

/** Lava ramp, darkest first: dark red, orange, yellow. */
export const LAVA_RAMP: readonly (readonly [number, number, number])[] = [
  [150, 32, 24],
  [236, 98, 32],
  [255, 205, 70],
];

function crop(sheet: Rgba, x: number, y: number, width: number, height: number): Rgba {
  const data = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    const from = ((y + row) * sheet.width + x) * 4;
    data.set(sheet.data.subarray(from, from + width * 4), row * width * 4);
  }
  return { width, height, data };
}

function tileOf(sheet: Rgba, columns: number, id: number): Rgba {
  return crop(sheet, (id % columns) * TILE, Math.floor(id / columns) * TILE, TILE, TILE);
}

const luminance = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Recolours the opaque pixels of the images together: their distinct colours, darkest
 * first, take the ramp in order (the last ones share its brightest colour); alpha is kept.
 */
function recolour(images: readonly Rgba[], ramp: typeof LAVA_RAMP): Rgba[] {
  const keys = new Set<number>();
  for (const { data } of images) {
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) > 0)
        keys.add(((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
    }
  }
  const order = [...keys].sort(
    (a, b) =>
      luminance(a >> 16, (a >> 8) & 255, a & 255) - luminance(b >> 16, (b >> 8) & 255, b & 255) ||
      a - b,
  );
  const colour = new Map(order.map((key, i) => [key, ramp[Math.min(i, ramp.length - 1)]]));
  return images.map(({ width, height, data }) => {
    const out = new Uint8Array(data);
    for (let i = 0; i < out.length; i += 4) {
      if ((out[i + 3] ?? 0) === 0) continue;
      const key = ((out[i] ?? 0) << 16) | ((out[i + 1] ?? 0) << 8) | (out[i + 2] ?? 0);
      const [r, g, b] = colour.get(key) ?? [0, 0, 0];
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
    }
    return { width, height, data: out };
  });
}

/** Paints the wick out of the flame: inside colour, outline colour on its last row. */
function withoutWick(flame: Rgba): Rgba {
  const { colour, outline, inside } = SOURCES.wick;
  const data = new Uint8Array(flame.data);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== colour[0] || data[i + 1] !== colour[1] || data[i + 2] !== colour[2]) continue;
    const lastRow = Math.floor(i / 4 / flame.width) === flame.height - 1;
    data.set(lastRow ? outline : inside, i);
  }
  return { ...flame, data };
}

/**
 * Yellow core of the fireball: an inside pixel whose 4 neighbours are all inside too takes
 * the brightest colour of the ramp, leaving a ring of 1 px of the inside colour.
 */
function withCore(flame: Rgba, inside: readonly number[], core: readonly number[]): Rgba {
  const { width, height } = flame;
  const isInside = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const i = (y * width + x) * 4;
    return (
      flame.data[i] === inside[0] &&
      flame.data[i + 1] === inside[1] &&
      flame.data[i + 2] === inside[2]
    );
  };
  const data = new Uint8Array(flame.data);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const all = [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].every(([dx, dy]) => isInside(x + (dx as number), y + (dy as number)));
      if (all) data.set(core, (y * width + x) * 4);
    }
  }
  return { ...flame, data };
}

/** Puts `image` in the middle of a transparent 18×18 frame. */
function centred(image: Rgba): Rgba {
  const data = new Uint8Array(TILE * TILE * 4);
  const left = Math.floor((TILE - image.width) / 2);
  const top = Math.floor((TILE - image.height) / 2);
  for (let row = 0; row < image.height; row += 1) {
    const from = row * image.width * 4;
    data.set(image.data.subarray(from, from + image.width * 4), ((top + row) * TILE + left) * 4);
  }
  return { width: TILE, height: TILE, data };
}

/** The three frames side by side, from the sheets under `root`. */
export function deriveHazards(root: string): Rgba {
  const base = readPng(readFileSync(path.join(root, SOURCES.base.file)));
  const food = readPng(readFileSync(path.join(root, SOURCES.food.file)));
  const [surface, body] = recolour(
    [
      tileOf(base, SOURCES.base.columns, SOURCES.lavaSurface),
      tileOf(base, SOURCES.base.columns, SOURCES.lavaBody),
    ],
    LAVA_RAMP,
  ) as [Rgba, Rgba];
  const candle = tileOf(food, SOURCES.food.columns, SOURCES.candle);
  const { x, y, width, height } = SOURCES.flame;
  const [plain] = recolour([withoutWick(crop(candle, x, y, width, height))], LAVA_RAMP) as [Rgba];
  const flame = withCore(
    plain,
    LAVA_RAMP[1] as readonly number[],
    LAVA_RAMP[2] as readonly number[],
  );
  const frames = [surface, body, centred(flame)];
  const data = new Uint8Array(TILE * 3 * TILE * 4);
  frames.forEach((frame, f) => {
    for (let row = 0; row < TILE; row += 1) {
      const from = row * TILE * 4;
      data.set(frame.data.subarray(from, from + TILE * 4), (row * TILE * 3 + f * TILE) * 4);
    }
  });
  return { width: TILE * 3, height: TILE, data };
}

export const sha256 = (bytes: Uint8Array): string =>
  createHash("sha256").update(bytes).digest("hex");

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, "..");
  const png = writePng(deriveHazards(root));
  writeFileSync(path.join(root, OWN_DIR, HAZARDS_FILE), png);
  process.stdout.write(`assets:derive: ${OWN_DIR}/${HAZARDS_FILE} ${sha256(png)}
`);
}
