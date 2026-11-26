import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { EXPANSION_SHEETS } from "../src/domain/tiles.ts";
import { buildLevels } from "./build-levels.ts";

const repo = path.resolve(import.meta.dirname, "..");
const TSX = "assets/kenney/Tiled/tileset-tiles.tsx";
const roots: string[] = [];

const sheetFiles = Object.values(EXPANSION_SHEETS).map((sheet) => `assets/kenney/${sheet.image}`);

/**
 * A throwaway repository root with the tileset, the expansion sheets, the real chunks and
 * the given manual levels.
 */
function makeRoot(manual: Record<string, string> = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), "jorge-levels-"));
  roots.push(root);
  mkdirSync(path.join(root, path.dirname(TSX)), { recursive: true });
  cpSync(path.join(repo, TSX), path.join(root, TSX));
  for (const file of sheetFiles) {
    mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    cpSync(path.join(repo, file), path.join(root, file));
  }
  cpSync(path.join(repo, "levels/chunks"), path.join(root, "levels/chunks"), { recursive: true });
  mkdirSync(path.join(root, "levels/manual"), { recursive: true });
  for (const [name, text] of Object.entries(manual)) {
    writeFileSync(path.join(root, "levels/manual", name), text);
  }
  return root;
}

const names = Array.from({ length: 100 }, (_, i) => `${String(i + 1).padStart(3, "0")}.json`);
const realSource = (): string => readFileSync(path.join(repo, "levels/manual/001.tmj"), "utf8");
const output = (root: string, name = "001.json"): string =>
  readFileSync(path.join(root, "levels/generated", name), "utf8");

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

// Each case builds the 100 levels at least once: past the 5 s default under coverage.
describe("buildLevels", { timeout: 30_000 }, () => {
  it("builds the 100 levels byte for byte the same twice", () => {
    const root = makeRoot({ "001.tmj": realSource() });
    const first = buildLevels({ root });
    expect(first.errors).toEqual([]);
    expect(first.written).toEqual(names);
    const before = names.map((name) => output(root, name));
    expect(buildLevels({ root })).toEqual({ written: [], removed: [], errors: [] });
    expect(names.map((name) => output(root, name))).toEqual(before);
  });

  it("matches the versioned levels/generated/", () => {
    const root = makeRoot({ "001.tmj": realSource() });
    buildLevels({ root });
    for (const name of names) {
      expect(output(root, name)).toBe(
        readFileSync(path.join(repo, "levels/generated", name), "utf8"),
      );
    }
  });

  it("changes only the levels that use a chunk when one of its tiles changes", () => {
    const root = makeRoot({ "001.tmj": realSource() });
    buildLevels({ root });
    const chunksOf = (name: string): string[] =>
      String(
        JSON.parse(output(root, name)).properties.find((p: { name: string }) => p.name === "chunks")
          ?.value ?? "",
      ).split(",");
    const usesGaps = names.filter((name) => chunksOf(name).includes("gaps"));
    const file = path.join(root, "levels/chunks/gaps.tmj");
    const json = JSON.parse(readFileSync(file, "utf8"));
    json.layers[1].data[0] = 86; // a signpost in the sky of the decor layer (same in every theme)
    writeFileSync(file, JSON.stringify(json));
    const { written } = buildLevels({ root });
    expect(usesGaps.length).toBeGreaterThan(1);
    expect(written).toEqual(usesGaps);
  });

  it("fails on a manual level whose flag cannot be reached", () => {
    const json = JSON.parse(realSource());
    json.layers[0].data = json.layers[0].data.map((gid: number, index: number) =>
      index % json.width === 60 ? 0 : gid,
    );
    for (let col = 61; col <= 64; col += 1) {
      for (let row = 0; row < 15; row += 1) json.layers[0].data[row * json.width + col] = 0;
    }
    const root = makeRoot({ "001.tmj": realSource(), "007.tmj": JSON.stringify(json) });
    expect(buildLevels({ root }).errors).toEqual([
      expect.stringMatching(
        /^level 7 \(levels\/manual\/007.tmj\): the flag is not reachable; farthest column \d+$/,
      ),
    ]);
  });

  it("rejects a chunk name outside a-z, 0-9 and -", () => {
    const root = makeRoot();
    cpSync(path.join(root, "levels/chunks/hop.tmj"), path.join(root, "levels/chunks/Hop_2.tmj"));
    expect(buildLevels({ root }).errors).toEqual([
      'levels/chunks/Hop_2.tmj: chunk names use only a-z, 0-9 and "-" (ADR 0013)',
    ]);
  });

  it("gives the same output for the source reformatted as Tiled saves it", () => {
    const original = makeRoot({ "001.tmj": realSource() });
    const reformatted = makeRoot({ "001.tmj": `${JSON.stringify(JSON.parse(realSource()))}\r\n` });
    buildLevels({ root: original });
    buildLevels({ root: reformatted });
    expect(output(reformatted)).toBe(output(original));
  });

  it("removes outputs that are not a level and rewrites a stale one", () => {
    const root = makeRoot({ "001.tmj": realSource() });
    buildLevels({ root });
    writeFileSync(path.join(root, "levels/generated/101.json"), "{}");
    writeFileSync(path.join(root, "levels/generated/007.json"), "{}");
    expect(buildLevels({ root })).toEqual({
      written: ["007.json"],
      removed: ["101.json"],
      errors: [],
    });
  });

  it("works without a manual folder", () => {
    const root = makeRoot();
    rmSync(path.join(root, "levels/manual"), { recursive: true });
    expect(buildLevels({ root }).errors).toEqual([]);
  });

  it("reports an invalid tile with the file and the cell", () => {
    const json = JSON.parse(realSource());
    json.layers[0].data[3] = 181;
    const root = makeRoot({ "001.tmj": JSON.stringify(json) });
    expect(buildLevels({ root }).errors).toEqual([
      "levels/manual/001.tmj [terrain] (col 3, row 0): GID 181 is outside the tileset (1 to 180)",
    ]);
  });

  it("reports invalid JSON", () => {
    const root = makeRoot({ "001.tmj": "{" });
    expect(buildLevels({ root }).errors[0]).toMatch(/^levels\/manual\/001.tmj: invalid JSON/);
  });

  it.each(["1.tmj", "abc.tmj", "000.tmj", "101.tmj"])("rejects the file name %s", (name) => {
    const root = makeRoot({ [name]: realSource() });
    expect(buildLevels({ root }).errors[0]).toMatch(/name must be NNN.tmj, from 001 to 100/);
  });

  describe("themes and new enemies (plan 1g2)", () => {
    // The versioned files equal a fresh build (checked above), so they are read as they are.
    const level = (n: number) =>
      JSON.parse(
        readFileSync(
          path.join(repo, `levels/generated/${String(n).padStart(3, "0")}.json`),
          "utf8",
        ),
      );
    const gids = (n: number, layer: string): number[] =>
      level(n).layers.find((l: { name: string }) => l.name === layer).data;
    const types = (n: number): string[] =>
      level(n).layers[2].objects.map((o: { type: string }) => o.type);

    it("keeps level 1 as the versioned file", () => {
      const fresh = makeRoot({ "001.tmj": realSource() });
      buildLevels({ root: fresh });
      expect(output(fresh)).toBe(
        readFileSync(path.join(repo, "levels/generated/001.json"), "utf8"),
      );
      expect(level(1).properties).toContainEqual({ name: "tier", type: "int", value: 1 });
    });

    it("draws the desert, the cave and the snow without grass", () => {
      for (const n of [31, 41, 71]) {
        const terrain = gids(n, "terrain");
        expect(terrain.some((g) => g >= 21 && g <= 24)).toBe(false);
        expect(terrain.some((g) => g >= 41)).toBe(true);
      }
    });

    it("level 11 has the meadow's collision and no sprout; 30 has no sand or snow", () => {
      expect(gids(11, "decor")).not.toContain(125);
      const solid = (n: number) => gids(n, "terrain").map((g) => (g === 0 ? 0 : 1));
      expect(solid(11).length).toBeGreaterThan(0);
      expect(gids(30, "terrain").some((g) => (g >= 41 && g <= 44) || (g >= 61 && g <= 64))).toBe(
        false,
      );
    });

    it("the spike is the same GID in levels 1 and 95", () => {
      expect(gids(1, "terrain")).toContain(69);
      expect(gids(95, "terrain")).toContain(69);
    });

    it("has at most one secret item, no spiky before 31 and no vertical flyer before 41", () => {
      for (let n = 1; n <= 100; n += 1) {
        const list = types(n);
        expect(list.filter((t) => t === "secret").length).toBeLessThanOrEqual(1);
        if (n < 31) expect(list).not.toContain("spiky");
        if (n < 41) expect(list).not.toContain("flyer-v");
      }
      const all = Array.from({ length: 100 }, (_, i) => types(i + 1)).flat();
      expect(all).toContain("spiky");
      expect(all).toContain("flyer-v");
      expect(all).toContain("secret");
    });

    it("rejects a manual level with two secret items", () => {
      const json = JSON.parse(realSource());
      const objects = json.layers[2].objects;
      const next = json.nextobjectid;
      for (const [i, x] of [100, 120].entries()) {
        objects.push({
          height: 0,
          id: next + i,
          name: "",
          point: true,
          rotation: 0,
          type: "secret",
          visible: true,
          width: 0,
          x,
          y: 171,
        });
      }
      json.nextobjectid = next + 2;
      const bad = makeRoot({ "001.tmj": JSON.stringify(json) });
      expect(buildLevels({ root: bad }).errors).toEqual([
        'level 1 (levels/manual/001.tmj): a level has at most one "secret" spawn',
      ]);
    });

    it("applies the theme of its tier to a manual level", () => {
      const manual = makeRoot({ "001.tmj": realSource(), "031.tmj": realSource() });
      expect(buildLevels({ root: manual }).errors).toEqual([]);
      const terrain = JSON.parse(output(manual, "031.json")).layers[0].data as number[];
      expect(terrain.some((g) => g >= 61 && g <= 64)).toBe(true);
      expect(terrain.some((g) => g >= 21 && g <= 24)).toBe(false);
    });
  });

  describe("expansion themes (plan 1g3)", () => {
    const level = (n: number) =>
      JSON.parse(
        readFileSync(
          path.join(repo, `levels/generated/${String(n).padStart(3, "0")}.json`),
          "utf8",
        ),
      );
    const gids = (n: number, layer: string): number[] =>
      level(n).layers.find((l: { name: string }) => l.name === layer).data;
    const hash = (n: number): string =>
      level(n).properties.find((p: { name: string }) => p.name === "contentHash").value;

    // Only the manual level is fixed here: the generated ones change with the library; the
    // played levels (10, 50, 100) are fixed after the last curve round (plan 1h, decision 6).
    it("keeps level 1 as it was before 1g3", () => {
      expect(hash(1)).toBe("75fcce77239d9109");
      expect(level(31).tilesets).toHaveLength(1);
    });

    it("draws the expansion levels from their sheet, with no grass", () => {
      for (const [n, name] of [
        [21, "farm"],
        [51, "industrial"],
        [61, "marble"],
        [81, "food"],
        [91, "rock"],
      ] as const) {
        const terrain = gids(n, "terrain");
        expect(
          terrain.some((g) => g >= 181),
          `level ${n}`,
        ).toBe(true);
        expect(
          terrain.some((g) => g >= 21 && g <= 24),
          `level ${n}`,
        ).toBe(false);
        expect(level(n).tilesets.map((t: { name: string }) => t.name)).toEqual([
          "tileset-tiles",
          name,
        ]);
      }
    });

    it("fails on a sheet with the wrong size or missing, naming the file", () => {
      const wrong = makeRoot({ "001.tmj": realSource() });
      const farm = path.join(
        wrong,
        "assets/kenney/pixel-platformer-farm/Tilemap/tilemap_packed.png",
      );
      const bytes = readFileSync(farm);
      bytes.writeUInt32BE(289, 16); // IHDR width
      writeFileSync(farm, bytes);
      expect(buildLevels({ root: wrong }).errors).toEqual([
        "assets/kenney/pixel-platformer-farm/Tilemap/tilemap_packed.png: 289×126 px, expected 288×126 (16 columns, 112 tiles of 18 px)",
      ]);
      const missing = makeRoot({ "001.tmj": realSource() });
      rmSync(path.join(missing, "assets/kenney/pixel-platformer-blocks/Tilemap/rock_packed.png"));
      expect(buildLevels({ root: missing }).errors[0]).toMatch(
        /^assets\/kenney\/pixel-platformer-blocks\/Tilemap\/rock_packed.png: sheet of the castle theme not found/,
      );
    });

    it("gives a manual level of an expansion tier the second tileset", () => {
      const manual = makeRoot({ "001.tmj": realSource(), "021.tmj": realSource() });
      expect(buildLevels({ root: manual }).errors).toEqual([]);
      const file = JSON.parse(output(manual, "021.json"));
      expect(file.tilesets.map((t: { firstgid: number }) => t.firstgid)).toEqual([1, 181]);
      expect((file.layers[0].data as number[]).some((g) => g >= 181)).toBe(true);
    });
  });
  describe("enemy on the arc of a gap (ADR 0012)", () => {
    type Json = ReturnType<typeof JSON.parse>;
    /** A chunk from the real start chunk: `ground(col)` is the first solid row of a column. */
    function writeChunk(
      root: string,
      name: string,
      tags: string,
      ground: (col: number) => number | null,
      flyer?: { col: number; row: number },
    ): void {
      const json: Json = JSON.parse(
        readFileSync(path.join(repo, "levels/chunks/start.tmj"), "utf8"),
      );
      const terrain: number[] = [];
      for (let row = 0; row < 15; row += 1) {
        for (let col = 0; col < 16; col += 1) {
          const top = ground(col);
          terrain.push(top === null || row < top ? 0 : row === top ? 23 : 123);
        }
      }
      json.layers[0].data = terrain;
      const point = (id: number, type: string, col: number, row: number) => ({
        height: 0,
        id,
        name: "",
        point: true,
        rotation: 0,
        type,
        visible: true,
        width: 0,
        x: col * 18 + 9,
        y: row * 18 + 9,
      });
      // Every middle chunk has one heart (ADR 0013).
      json.layers[2].objects = [
        ...(flyer ? [point(1, "flyer", flyer.col, flyer.row)] : []),
        ...(tags === "" ? [point(2, "heart", 2, 11)] : []),
      ];
      json.nextobjectid = 3;
      json.properties = json.properties.map((p: { name: string }) =>
        p.name === "tags" ? { ...p, value: tags } : p,
      );
      writeFileSync(path.join(root, "levels/chunks", `${name}.tmj`), JSON.stringify(json));
    }

    it("fails a flyer whose trail reaches a gap that only exists where two chunks join", () => {
      const root = makeRoot({ "001.tmj": realSource() });
      for (const name of readdirSync(path.join(root, "levels/chunks"))) {
        // The start and the route chunks stay: every generated level has a route (ADR 0016).
        if (name !== "start.tmj" && name !== "finish.tmj" && !/^(high|tunnel|finish)-/.test(name))
          rmSync(path.join(root, "levels/chunks", name));
      }
      // Alone: a gap at the right edge under a high ground, and a gap at the left edge with a
      // flyer 1 row above its arc. Joined, the arc of the single 3-wide gap starts at row 0.
      const stairs = (col: number) => (col >= 14 ? null : col < 6 ? 12 : col < 9 ? 9 : 6);
      for (const i of ["", "2", "3", "4"]) {
        writeChunk(root, `a-stairs${i}`, "", stairs);
        writeChunk(root, `b-flyer${i}`, "", (col) => (col === 0 ? null : 12), { col: 3, row: 5 });
      }
      // Flat fillers: a level uses a chunk twice at most and starts unlike the others of its
      // block (ADR 0013, revision 1h4d), which two chunks alone cannot do; the short-library count asks for 18.
      for (let i = 0; i < 12; i += 1) writeChunk(root, `c-flat-${i}`, "", () => 12);
      // The tiers whose window the chunks do not reach only report the short library.
      const errors = buildLevels({ root }).errors.filter((e) => !e.startsWith("tier "));
      // With 20 middle chunks a level holds several of the flyer; each active one is reported.
      expect(errors.length).toBeGreaterThanOrEqual(1);
      for (const error of errors) {
        expect(error).toMatch(
          /^level \d+ \(chunks .*\): spawn \d+ has its trail over the arc of a gap \(column \d+, chunk b-flyer\d?\)/,
        );
      }
    });
  });
});
