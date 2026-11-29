import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeMap, TILESET } from "./fixtures/maps.ts";
import {
  buildGeneratedLevel,
  buildManualLevel,
  type ExpansionInput,
  type ManualLevelInput,
  readLevelInfo,
  targetTimeSeconds,
  tierOf,
} from "./level.ts";
import { themeOf } from "./theme.ts";
import { EXPANSION_SHEETS } from "./tiles.ts";
import { parseTmj, type TmjMap } from "./tmj.ts";

const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");
const IMAGE = "../../assets/kenney/Tilemap/tilemap_packed.png";

function mapOf(json: unknown): TmjMap {
  const result = parseTmj(json, {
    kind: "manual",
    file: "levels/manual/001.tmj",
    tileset: TILESET,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.map;
}

function input(map: TmjMap, levelNumber = 1): ManualLevelInput {
  return { levelNumber, source: "manual/001.tmj", map, tileset: TILESET, imagePath: IMAGE, sha256 };
}

/** The expansion input of a level's theme, as the build passes it (sizes of the real sheets). */
function expansionOf(levelNumber: number): ExpansionInput | undefined {
  const sheet = EXPANSION_SHEETS[themeOf(tierOf(levelNumber))];
  if (sheet === undefined) return undefined;
  return {
    sheet,
    imagePath: `../../assets/kenney/${sheet.image}`,
    imagewidth: sheet.columns * 18,
    imageheight: Math.ceil(sheet.tilecount / sheet.columns) * 18,
  };
}

/** Same keys in reverse order at every level, like a file saved by another tool. */
function reverseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reverseKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .reverse()
        .map(([k, v]) => [k, reverseKeys(v)]),
    );
  }
  return value;
}

describe("tierOf and targetTimeSeconds", () => {
  it("gives tier 1 to level 1 and 10 to level 100", () => {
    expect(tierOf(1)).toBe(1);
    expect(tierOf(10)).toBe(1);
    expect(tierOf(11)).toBe(2);
    expect(tierOf(100)).toBe(10);
  });

  it("gives 25 s to widths 97 and 100, 26 s to 101", () => {
    expect(targetTimeSeconds(97)).toBe(25);
    expect(targetTimeSeconds(100)).toBe(25);
    expect(targetTimeSeconds(101)).toBe(26);
  });
});

describe("buildManualLevel", () => {
  const map = mapOf(makeMap(100));

  it("gives the same string twice", () => {
    expect(buildManualLevel(input(map)).json).toBe(buildManualLevel(input(map)).json);
  });

  it("does not depend on key order in the source", () => {
    const reordered = mapOf(reverseKeys(makeMap(100)));
    expect(buildManualLevel(input(reordered))).toEqual(buildManualLevel(input(map)));
  });

  it("hashes the serialization without contentHash", () => {
    const { json, contentHash } = buildManualLevel(input(map));
    expect(contentHash).toMatch(/^[0-9a-f]{16}$/);
    const without = json.replace(
      /\n {4}\{\n {6}"name": "contentHash",\n {6}"type": "string",\n {6}"value": "[0-9a-f]{16}"\n {4}\},/,
      "",
    );
    expect(without).not.toBe(json);
    expect(sha256(without).slice(0, 16)).toBe(contentHash);
  });

  it("changes the hash when a GID changes", () => {
    const changed = mapOf(makeMap(100));
    changed.terrain[0] = 5;
    expect(buildManualLevel(input(changed)).contentHash).not.toBe(
      buildManualLevel(input(map)).contentHash,
    );
  });

  it("ends with LF, has no CR and one map row per data line", () => {
    const { json } = buildManualLevel(input(map));
    expect(json.endsWith("}\n")).toBe(true);
    expect(json).not.toContain("\r");
    const firstRow = json.split('"data": [\n')[1]?.split("\n")[0] ?? "";
    expect(firstRow.trim().split(",").filter(Boolean)).toHaveLength(100);
  });

  it("writes the level properties in name order and embeds the tileset", () => {
    const level = JSON.parse(buildManualLevel(input(map)).json);
    expect(level.properties.map((p: { name: string }) => p.name)).toEqual([
      "contentHash",
      "levelNumber",
      "source",
      "targetTimeSeconds",
      "tier",
    ]);
    expect(level.properties[3].value).toBe(25);
    expect(level.tilesets[0]).toMatchObject({ firstgid: 1, name: "tileset-tiles", image: IMAGE });
    expect(level.version).toBe("1.10");
  });

  it("keeps minTier on spawns, sorts them by id and counts the next object id", () => {
    const json = makeMap(30, {
      spawns: [
        { type: "start", x: 9, y: 207 },
        { type: "flag", x: 500, y: 207 },
        { type: "coin", x: 90, y: 90, properties: [{ name: "minTier", type: "int", value: 2 }] },
      ],
    });
    const parsed = mapOf(json);
    parsed.spawns.reverse();
    const level = JSON.parse(buildManualLevel(input(parsed)).json);
    const objects = level.layers[2].objects;
    expect(objects.map((o: { id: number }) => o.id)).toEqual([1, 2, 3]);
    expect(objects[2].properties).toEqual([{ name: "minTier", type: "int", value: 2 }]);
    expect(level.nextobjectid).toBe(4);
  });

  it.each([0, 101, 1.5])("rejects level number %s", (levelNumber) => {
    expect(() => buildManualLevel(input(map, levelNumber))).toThrow(/level number/);
  });

  it("reads back what the game needs", () => {
    const info = readLevelInfo(JSON.parse(buildManualLevel(input(map)).json));
    expect(info).toEqual({
      levelNumber: 1,
      widthInTiles: 100,
      targetTimeSeconds: 25,
      tilesets: [{ name: "tileset-tiles", firstgid: 1 }],
      theme: "meadow",
      secret: null,
      start: { x: 27, y: 207 },
      flag: { x: 98 * 18 + 9, y: 207 },
      items: [],
      spikes: [],
      enemies: [],
      pits: [],
      groundRow: 12,
      movers: [],
      fallers: [],
      timedSpikes: [],
      dropSpikes: [],
      lava: [],
      fireballs: [],
    });
  });

  it("writes the platform properties in name order and reads them back (ADR 0017)", () => {
    const int = (name: string, value: number) => ({ name, type: "int", value });
    const json = makeMap(30, {
      spawns: [
        { type: "start", x: 9, y: 207 },
        { type: "flag", x: 500, y: 207 },
        { type: "mover", x: 99, y: 153, properties: [int("travel", 3), int("length", 2)] },
        { type: "faller", x: 207, y: 153, properties: [int("length", 1)] },
      ],
    });
    const built = JSON.parse(buildManualLevel(input(mapOf(json))).json);
    expect(built.layers[2].objects[2].properties).toEqual([int("length", 2), int("travel", 3)]);
    const info = readLevelInfo(built);
    expect(info.movers).toEqual([{ id: 3, col: 5, row: 8, length: 2, travel: 3 }]);
    expect(info.fallers).toEqual([{ id: 4, col: 11, row: 8, length: 1, travel: 0 }]);
    built.layers[2].objects[2].properties = [int("length", 2)];
    expect(() => readLevelInfo(built)).toThrow(/"mover" 3 has no "travel"/);
  });
});

describe("buildManualLevel and readLevelInfo: spikes of ADR 0017", () => {
  const int = (name: string, value: number) => ({ name, type: "int", value });
  const json = () => {
    const map = makeMap(30, {
      spawns: [
        { type: "start", x: 9, y: 207 },
        { type: "flag", x: 500, y: 207 },
        { type: "spike-timed", x: 99, y: 207, properties: [int("phase", 3)] },
        { type: "spike-timed", x: 135, y: 207 },
        { type: "spike-drop", x: 207, y: 135 },
      ],
    });
    const layers = map.layers as { data?: number[] }[];
    (layers[0]?.data as number[])[6 * 30 + 11] = 23; // the block over the spike-drop
    return map;
  };

  it("reads phase (0 when absent) and the floor row of a spike-drop", () => {
    const built = JSON.parse(buildManualLevel(input(mapOf(json()))).json);
    expect(built.layers[2].objects[2].properties).toEqual([int("phase", 3)]);
    const info = readLevelInfo(built);
    expect(info.timedSpikes).toEqual([
      { id: 3, col: 5, row: 11, phase: 3 },
      { id: 4, col: 7, row: 11, phase: 0 },
    ]);
    expect(info.dropSpikes).toEqual([{ id: 5, col: 11, row: 7, floorRow: 12 }]);
  });

  it("rejects a spike-drop with no floor and a phase that is not a number", () => {
    const built = JSON.parse(buildManualLevel(input(mapOf(json()))).json);
    built.layers[0].data[6 * 30 + 11] = 0;
    for (const row of [12, 13, 14]) built.layers[0].data[row * 30 + 11] = 0;
    expect(() => readLevelInfo(built)).toThrow(/"spike-drop" 5 has no floor/);
    const phased = JSON.parse(buildManualLevel(input(mapOf(json()))).json);
    phased.layers[2].objects[2].properties = [{ name: "phase", type: "string", value: "x" }];
    expect(() => readLevelInfo(phased)).toThrow(/bad "phase" on 3/);
    phased.layers[2].objects[2].properties = [int("phase", 4)];
    expect(() => readLevelInfo(phased)).toThrow(/bad "phase" on 3/);
  });

  it("reads the phase of a fireball (0 when absent) and rejects a bad one", () => {
    const built = JSON.parse(buildManualLevel(input(mapOf(json()))).json);
    const objects = built.layers[2].objects;
    objects[2].type = "fireball";
    objects[3].type = "fireball";
    expect(readLevelInfo(built).fireballs).toEqual([
      { id: 3, col: 5, row: 11, phase: 3 },
      { id: 4, col: 7, row: 11, phase: 0 },
    ]);
    objects[2].properties = [{ name: "phase", type: "string", value: "x" }];
    expect(() => readLevelInfo(built)).toThrow(/bad "phase" on 3/);
    for (const value of [1.5, -1, 4]) {
      objects[2].properties = [int("phase", value)];
      expect(() => readLevelInfo(built)).toThrow(/bad "phase" on 3/);
    }
  });
});

describe("readLevelInfo", () => {
  const level = () => JSON.parse(buildManualLevel(input(mapOf(makeMap(27)))).json);

  it("rejects a file without the generated format", () => {
    expect(() => readLevelInfo({ width: 3 })).toThrow(/generated format/);
  });

  it("rejects a file without levelNumber", () => {
    const file = level();
    file.properties = [];
    expect(() => readLevelInfo(file)).toThrow(/levelNumber/);
  });

  it("rejects a file without targetTimeSeconds", () => {
    const file = level();
    file.properties = file.properties.filter(
      (p: { name: string }) => p.name !== "targetTimeSeconds",
    );
    expect(() => readLevelInfo(file)).toThrow(/targetTimeSeconds/);
  });

  it("rejects a file without a flag", () => {
    const file = level();
    file.layers[2].objects.pop();
    expect(() => readLevelInfo(file)).toThrow(/"flag"/);
  });

  it("treats a file without the spawns layer as having no start", () => {
    const file = level();
    file.layers.pop();
    expect(() => readLevelInfo(file)).toThrow(/"start"/);
  });

  it("reads the items, spikes and enemies of level 1", () => {
    const tmj = JSON.parse(readFileSync("levels/manual/001.tmj", "utf8"));
    const built = JSON.parse(buildManualLevel(input(mapOf(tmj))).json);
    const info = readLevelInfo(built);
    const count = (type: string) => info.items.filter((i) => i.type === type).length;
    expect(info.widthInTiles).toBe(180);
    expect(info.targetTimeSeconds).toBe(45);
    expect(built.properties).toContainEqual({
      name: "targetTimeSeconds",
      type: "int",
      value: 45,
    });
    expect(count("coin")).toBe(6);
    expect(count("heart")).toBe(1);
    expect(count("spring")).toBe(1);
    expect(info.items.find((i) => i.type === "spring")).toEqual({
      id: 6,
      type: "spring",
      x: 93 * 18 + 9,
      y: 207,
    });
    expect(info.spikes).toEqual([
      { col: 75, row: 11 },
      { col: 81, row: 11 },
      { col: 82, row: 11 },
    ]);
    expect(info.enemies).toEqual([
      { id: 10, type: "walker", x: 2313, y: 207, row: 11, range: { min: 2204, max: 2422 } },
      { id: 11, type: "walker", x: 2637, y: 171, row: 9, range: { min: 2564, max: 2710 } },
      { id: 12, type: "flyer", x: 2997, y: 171, row: 9, range: { min: 2942, max: 3052 } },
    ]);
  });

  it("reads the pits and the ground row below the start of level 1", () => {
    const tmj = JSON.parse(readFileSync("levels/manual/001.tmj", "utf8"));
    const info = readLevelInfo(JSON.parse(buildManualLevel(input(mapOf(tmj))).json));
    expect(info.pits).toEqual([38, 39, 46, 47, 48]);
    expect(info.groundRow).toBe(12);
  });

  it("takes the last row as the ground when the start has none below", () => {
    const map = mapOf(makeMap(27));
    map.terrain = map.terrain.map((gid, index) => (index % 27 === 1 ? 0 : gid));
    const info = readLevelInfo(JSON.parse(buildManualLevel(input(map)).json));
    expect(info.groundRow).toBe(14);
    expect(info.pits).toEqual([1]);
  });

  it("rejects a spawn without an id", () => {
    const file = level();
    delete file.layers[2].objects[0].id;
    expect(() => readLevelInfo(file)).toThrow(/generated format/);
  });
});

describe("buildGeneratedLevel", () => {
  const generated = () => {
    const map = { ...mapOf(makeMap(40)), kind: "generated" as const };
    return buildGeneratedLevel({
      levelNumber: 37,
      seed: 123,
      chunks: ["start", "meadow", "finish"],
      map,
      tileset: TILESET,
      imagePath: IMAGE,
      sha256,
    });
  };

  it("writes the generated properties in name order", () => {
    const level = JSON.parse(generated().json);
    expect(level.properties).toEqual([
      { name: "chunks", type: "string", value: "start,meadow,finish" },
      { name: "contentHash", type: "string", value: generated().contentHash },
      { name: "generatorVersion", type: "int", value: 7 },
      { name: "levelNumber", type: "int", value: 37 },
      { name: "seed", type: "int", value: 123 },
      { name: "targetTimeSeconds", type: "int", value: 10 },
      { name: "tier", type: "int", value: 4 },
    ]);
  });

  it("hashes the file without its contentHash", () => {
    const { json, contentHash } = generated();
    const level = JSON.parse(json);
    expect(contentHash).toMatch(/^[0-9a-f]{16}$/);
    const without = json.replace(/\n {4}\{\n {6}"name": "contentHash"[^}]*\},/, "");
    expect(without).not.toBe(json);
    expect(sha256(without).slice(0, 16)).toBe(contentHash);
    expect(readLevelInfo(level).levelNumber).toBe(37);
  });

  it("writes the routes layer after the spawns, with ids after theirs (ADR 0012)", () => {
    const map = {
      ...mapOf(makeMap(40)),
      kind: "generated" as const,
      routes: [
        { id: 1, col: 16, row: 0, width: 16, height: 7 },
        { id: 2, col: 32, row: 0, width: 8, height: 7 },
      ],
    };
    const built = buildGeneratedLevel({
      levelNumber: 37,
      seed: 123,
      chunks: ["start", "high-1", "finish-high"],
      map,
      tileset: TILESET,
      imagePath: IMAGE,
      sha256,
    });
    const level = JSON.parse(built.json);
    expect(level.layers.map((l: { name: string }) => l.name)).toEqual([
      "terrain",
      "decor",
      "spawns",
      "routes",
    ]);
    expect(level.nextlayerid).toBe(5);
    const spawnIds = level.layers[2].objects.map((o: { id: number }) => o.id);
    expect(level.layers[3].objects).toEqual([
      {
        height: 126,
        id: spawnIds.length + 1,
        name: "",
        rotation: 0,
        type: "route",
        visible: true,
        width: 288,
        x: 288,
        y: 0,
      },
      {
        height: 126,
        id: spawnIds.length + 2,
        name: "",
        rotation: 0,
        type: "route",
        visible: true,
        width: 144,
        x: 576,
        y: 0,
      },
    ]);
    expect(level.nextobjectid).toBe(spawnIds.length + 3);
    expect(readLevelInfo(level).levelNumber).toBe(37);
    expect(JSON.parse(generated().json).layers).toHaveLength(3);
  });

  it("refuses a level number outside 1 to 100", () => {
    const map = mapOf(makeMap(40));
    const base = { seed: 1, chunks: [], map, tileset: TILESET, imagePath: IMAGE, sha256 };
    expect(() => buildGeneratedLevel({ ...base, levelNumber: 101 })).toThrow(/level number/);
  });
});

describe("theme and secret item of readLevelInfo (plan 1g2)", () => {
  const withTier = (levelNumber: number) => {
    const level = {
      ...input(mapOf(makeMap(100)), levelNumber),
      expansion: expansionOf(levelNumber),
    };
    return JSON.parse(buildManualLevel(level).json);
  };

  it("reads the theme from the tier of the file", () => {
    expect(readLevelInfo(withTier(1)).theme).toBe("meadow");
    expect(readLevelInfo(withTier(25)).theme).toBe("farm");
    expect(readLevelInfo(withTier(35)).theme).toBe("desert");
  });

  it("rejects a file without a tier", () => {
    const file = withTier(1);
    file.properties = file.properties.filter((p: { name: string }) => p.name !== "tier");
    expect(() => readLevelInfo(file)).toThrow(/tier/);
  });

  it("reads the secret item, or null", () => {
    const file = withTier(1);
    expect(readLevelInfo(file).secret).toBeNull();
    file.layers[2].objects.push({ id: 90, type: "secret", x: 99, y: 171 });
    expect(readLevelInfo(file).secret).toEqual({ id: 90, x: 99, y: 171 });
  });

  it("reads the new enemy types with their range", () => {
    const file = withTier(1);
    file.layers[2].objects.push(
      { id: 91, type: "spiky", x: 99, y: 207 },
      { id: 92, type: "flyer-v", x: 99, y: 117 },
    );
    const { enemies } = readLevelInfo(file);
    expect(enemies.map((e) => e.type)).toEqual(["spiky", "flyer-v"]);
    expect(enemies[1]?.range).toEqual({ min: 60, max: 174 });
  });
});

describe("level with an expansion tileset (ADR 0012, plan 1g3)", () => {
  const build = (levelNumber: number, edit?: (map: TmjMap) => void) => {
    const map = mapOf(makeMap(100));
    edit?.(map);
    return buildManualLevel({ ...input(map, levelNumber), expansion: expansionOf(levelNumber) });
  };

  it("embeds the base and the farm sheet in a farm level, only the base in the desert", () => {
    const farm = JSON.parse(build(21).json);
    expect(
      farm.tilesets.map((t: { name: string; firstgid: number }) => [t.name, t.firstgid]),
    ).toEqual([
      ["tileset-tiles", 1],
      ["farm", 181],
    ]);
    expect(farm.tilesets[1]).toMatchObject({
      image: "../../assets/kenney/pixel-platformer-farm/Tilemap/tilemap_packed.png",
      columns: 16,
      tilecount: 112,
      imagewidth: 288,
      imageheight: 126,
      margin: 0,
      spacing: 0,
    });
    expect(JSON.parse(build(31).json).tilesets).toHaveLength(1);
    expect(readLevelInfo(farm).tilesets).toEqual([
      { name: "tileset-tiles", firstgid: 1 },
      { name: "farm", firstgid: 181 },
    ]);
  });

  it("without an expansion the file is the same as before the addition", () => {
    const map = mapOf(makeMap(100));
    expect(buildManualLevel({ ...input(map, 31), expansion: undefined })).toEqual(
      buildManualLevel(input(map, 31)),
    );
  });

  it("fails on a GID past the expansion sheet, or an expansion tile with no expansion", () => {
    expect(() => build(21, (map) => map.terrain.splice(12 * 100 + 5, 1, 293))).toThrow(
      /GID 293 at layer terrain, column 5, row 12/,
    );
    expect(() => build(21, (map) => map.terrain.splice(12 * 100 + 5, 1, 292))).not.toThrow();
    expect(() => build(31, (map) => map.decor.splice(3, 1, 181))).toThrow(
      /GID 181 at layer decor, column 3, row 0/,
    );
  });

  it("readLevelInfo rejects tilesets that do not match the theme", () => {
    const farm = JSON.parse(build(21).json);
    farm.tilesets[1].name = "food";
    expect(() => readLevelInfo(farm)).toThrow(/unexpected tilesets: tileset-tiles, food/);
    const three = JSON.parse(build(21).json);
    three.tilesets.push({ ...three.tilesets[1], firstgid: 300 });
    expect(() => readLevelInfo(three)).toThrow(/unexpected tilesets/);
    const desert = JSON.parse(build(31).json);
    desert.tilesets.push({ name: "farm", firstgid: 181 });
    expect(() => readLevelInfo(desert)).toThrow(/unexpected tilesets/);
  });
});
