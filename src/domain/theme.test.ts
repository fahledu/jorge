import { describe, expect, it } from "vitest";
import { tierOf } from "./curve.ts";
import { isSolid, isSpike } from "./enemies.ts";
import { applyTheme, THEMES, themeOf } from "./theme.ts";
import {
  BASE_PALETTE,
  BASE_TILECOUNT,
  EXPANSION_SHEETS,
  expansionGid,
  THEME_TILES,
} from "./tiles.ts";

describe("themeOf", () => {
  it("gives the ten themes in the order of the tiers", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(themeOf)).toEqual([...THEMES]);
  });
  it("maps levels to themes", () => {
    const levels = [10, 11, 30, 31, 41, 51, 61, 71, 90, 91, 100];
    expect(levels.map((n) => themeOf(tierOf(n)))).toEqual([
      "meadow",
      "forest",
      "farm",
      "desert",
      "cave",
      "factory",
      "temple",
      "snow",
      "candy",
      "castle",
      "castle",
    ]);
  });
  it("rejects a tier outside 1 to 10", () => {
    expect(() => themeOf(0)).toThrow(/tier/);
    expect(() => themeOf(11)).toThrow(/tier/);
  });
});

describe("EXPANSION_SHEETS", () => {
  it("gives a sheet to the five expansion themes only, with unique names", () => {
    expect(Object.keys(EXPANSION_SHEETS).sort()).toEqual([
      "candy",
      "castle",
      "factory",
      "farm",
      "temple",
    ]);
    const names = Object.values(EXPANSION_SHEETS).map((sheet) => sheet.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it("numbers the expansion after the base", () => {
    expect(expansionGid(0)).toBe(BASE_TILECOUNT + 1);
    expect(expansionGid(111)).toBe(292);
  });
});

describe("applyTheme", () => {
  const terrain = [1, 2, 3, 4, 21, 22, 23, 24, 121, 122, 123, 124, 69, 0];
  const decor = [125, 126, 127, 129, 86, 0];

  it("swaps the tiles, drops the decoration with no equivalent, keeps the spike", () => {
    const desert = applyTheme(terrain, decor, "desert");
    expect(desert.terrain).toEqual([41, 42, 43, 44, 61, 62, 63, 64, 121, 122, 123, 124, 69, 0]);
    expect(desert.decor).toEqual([128, 128, 0, 0, 86, 0]);
    expect(applyTheme(terrain, decor, "cave").terrain.slice(0, 8)).toEqual([
      141, 142, 143, 144, 121, 122, 123, 124,
    ]);
    expect(applyTheme(terrain, decor, "snow").decor).toEqual([0, 127, 127, 146, 86, 0]);
    expect(applyTheme(terrain, decor, "forest").decor).toEqual([129, 127, 127, 129, 86, 0]);
  });

  it("the meadow changes nothing", () => {
    expect(applyTheme(terrain, decor, "meadow")).toEqual({ terrain, decor });
  });

  it("draws the expansion themes from their own sheet", () => {
    const farm = applyTheme(terrain, decor, "farm");
    expect(farm.terrain).toEqual([
      181, 182, 183, 184, 197, 198, 199, 200, 213, 214, 215, 216, 69, 0,
    ]);
    expect(farm.decor).toEqual([237, 201, 254, 185, 86, 0]);
    expect(applyTheme(terrain, decor, "factory").decor).toEqual([0, 223, 255, 245, 86, 0]);
    expect(applyTheme(terrain, decor, "candy").decor).toEqual([261, 262, 0, 0, 86, 0]);
    // The blocks have no edge variants: alone repeats the middle; no decoration.
    const temple = applyTheme(terrain, decor, "temple");
    expect(temple.terrain.slice(0, 12)).toEqual([
      184, 184, 184, 184, 209, 208, 209, 210, 218, 217, 218, 219,
    ]);
    expect(temple.decor).toEqual([0, 0, 0, 0, 86, 0]);
    expect(applyTheme(terrain, decor, "castle").terrain.slice(4, 12)).toEqual([
      239, 238, 239, 240, 248, 247, 248, 249,
    ]);
  });

  it("keeps every expansion tile inside its sheet", () => {
    for (const theme of THEMES) {
      const sheet = EXPANSION_SHEETS[theme];
      for (const gid of THEME_TILES[theme].values()) {
        if (gid <= BASE_TILECOUNT) continue;
        expect(sheet, theme).toBeDefined();
        expect(gid).toBeLessThanOrEqual(BASE_TILECOUNT + (sheet?.tilecount ?? 0));
      }
    }
  });

  it("never changes what is solid or a spike", () => {
    for (const theme of THEMES) {
      for (const gid of BASE_PALETTE) {
        const swapped = applyTheme([gid], [], theme, {
          [theme]: new Map([...THEME_TILES[theme]].map(([k, v]) => [k, v || gid])),
        }).terrain[0] as number;
        expect(isSpike(swapped)).toBe(isSpike(gid));
        expect(isSolid(swapped)).toBe(isSolid(gid));
      }
    }
  });

  it("has a table that covers the whole base palette in every theme", () => {
    for (const theme of THEMES) {
      expect([...THEME_TILES[theme].keys()].sort()).toEqual([...BASE_PALETTE].sort());
    }
  });

  it("fails for a theme with no table", () => {
    expect(() => applyTheme(terrain, decor, "snow", {})).toThrow(/no tile table/);
  });

  it("fails if terrain would leave the map", () => {
    const table = { meadow: new Map([[1, 0]]) };
    expect(() => applyTheme([1], [], "meadow", table)).toThrow(/terrain tile 1/);
  });
});
