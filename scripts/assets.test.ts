// Copies of third-party assets match assets/kenney/SOURCE.md byte for byte, and the derived
// sprites of assets/own/ match their SOURCE.md and the derivation script (ADR 0008).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LAVA_TOP_PX } from "../src/domain/lava.ts";
import { FIREBALL_BOX, FIREBALL_FRAME_TOP } from "../src/domain/moving.ts";
import { EXPANSION_SHEETS, HAZARD_FRAMES } from "../src/domain/tiles.ts";
import { deriveHazards, HAZARDS_FILE } from "./derive-assets.ts";
import { readPng } from "./png.ts";

const root = path.resolve(import.meta.dirname, "..");
const kenney = path.join(root, "assets", "kenney");
const own = path.join(root, "assets", "own");
const SOURCE = "SOURCE.md";

function listed(dir: string): Map<string, string> {
  const rows = new Map<string, string>();
  const text = readFileSync(path.join(dir, SOURCE), "utf8");
  for (const match of text.matchAll(/^\|\s*([^|]+?)\s*\|\s*([0-9a-f]{64})\s*\|\s*$/gm)) {
    const [, file, hash] = match;
    if (file && hash) rows.set(file, hash);
  }
  return rows;
}

function onDisk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .map((rel) => rel.split(path.sep).join("/"))
    .filter((rel) => rel !== SOURCE)
    .sort();
}

const sha256 = (dir: string, file: string) =>
  createHash("sha256")
    .update(readFileSync(path.join(dir, file)))
    .digest("hex");

for (const [name, dir] of [
  ["assets/kenney", kenney],
  ["assets/own", own],
] as const) {
  describe(`${name} matches its SOURCE.md (ADR 0008)`, () => {
    const rows = listed(dir);

    it("lists files in SOURCE.md", () => {
      expect(rows.size).toBeGreaterThan(0);
    });

    it("has exactly the files listed in SOURCE.md", () => {
      expect(onDisk(dir)).toEqual([...rows.keys()].sort());
    });

    it("matches every SHA-256 in SOURCE.md (missing files fail the test above)", () => {
      const present = new Set(onDisk(dir));
      const mismatched = [...rows]
        .filter(([file]) => present.has(file))
        .filter(([file, hash]) => sha256(dir, file) !== hash)
        .map(([file]) => file);
      expect(mismatched).toEqual([]);
    });
  });
}

describe("assets/own (plan 1h4b)", () => {
  const sheet = readPng(readFileSync(path.join(own, HAZARDS_FILE)));
  const alpha = (frame: number, x: number, y: number): number =>
    sheet.data[(y * sheet.width + frame * 18 + x) * 4 + 3] ?? 0;
  const rows = Array.from({ length: 18 }, (_, i) => i);

  it("has LAVA_TOP_PX on the first full row of the lava surface, at most 9", () => {
    const full = rows.find((y) =>
      rows.every((x) => alpha(HAZARD_FRAMES.lavaSurface, x, y) === 255),
    );
    expect(full).toBe(LAVA_TOP_PX);
    expect(LAVA_TOP_PX).toBeLessThanOrEqual(9);
  });

  it("has the fireball box inside the opaque flame, 1 px in from each side", () => {
    const frame = HAZARD_FRAMES.fireball;
    const opaque = rows.flatMap((y) =>
      rows.filter((x) => alpha(frame, x, y) > 0).map((x) => ({ x, y })),
    );
    const left = Math.min(...opaque.map((p) => p.x));
    const right = Math.max(...opaque.map((p) => p.x)) + 1;
    const top = Math.min(...opaque.map((p) => p.y));
    const bottom = Math.max(...opaque.map((p) => p.y)) + 1;
    expect(top).toBe(FIREBALL_FRAME_TOP);
    expect([left + 1, right - 1 - (left + 1)]).toEqual([FIREBALL_BOX.inset, FIREBALL_BOX.width]);
    expect([FIREBALL_BOX.top, FIREBALL_BOX.height]).toEqual([1, bottom - top - 2]);
  });

  it("has the pixels the derivation script makes from the Kenney sheets", () => {
    const made = deriveHazards(root);
    const saved = readPng(readFileSync(path.join(own, HAZARDS_FILE)));
    expect([saved.width, saved.height]).toEqual([made.width, made.height]);
    expect(Buffer.from(saved.data).equals(Buffer.from(made.data))).toBe(true);
  });
});

describe("assets/kenney (ADR 0008)", () => {
  const rows = listed(kenney);

  it("has the License.txt of every expansion folder listed beside its files", () => {
    const folders = new Set(
      [...rows.keys()].filter((file) => file.includes("/")).map((file) => file.split("/")[0]),
    );
    const expansions = [...folders].filter((folder) => folder?.startsWith("pixel-platformer-"));
    expect(expansions.length).toBeGreaterThan(0);
    for (const folder of expansions) expect(rows.has(`${folder}/License.txt`), folder).toBe(true);
  });

  it("lists every expansion sheet the levels embed", () => {
    for (const sheet of Object.values(EXPANSION_SHEETS)) {
      expect(rows.has(sheet.image), sheet.image).toBe(true);
    }
  });
});
