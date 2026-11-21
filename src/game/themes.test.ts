import { describe, expect, it } from "vitest";
import { THEMES } from "../domain/theme.ts";
import { EXPANSION_SHEETS } from "../domain/tiles.ts";
import { EXPANSION_TEXTURES, THEME_LOOKS, themeLook } from "./themes.ts";

describe("THEME_LOOKS", () => {
  it("has a look for each of the ten themes", () => {
    for (const theme of THEMES) expect(themeLook(theme)).toBe(THEME_LOOKS[theme]);
  });

  it("keeps each strip inside the 192 px sheet, on whole cells", () => {
    for (const look of Object.values(THEME_LOOKS)) {
      expect(look.strip.x % 24).toBe(0);
      expect(look.strip.x + look.strip.width).toBeLessThanOrEqual(192);
    }
  });
});

describe("EXPANSION_TEXTURES", () => {
  it("has a texture for each expansion sheet, and no other", () => {
    const names = Object.values(EXPANSION_SHEETS).map((sheet) => sheet.name);
    expect(Object.keys(EXPANSION_TEXTURES).sort()).toEqual(names.sort());
    for (const sheet of Object.values(EXPANSION_SHEETS)) {
      expect(EXPANSION_TEXTURES[sheet.name]).toContain(
        sheet.image.split("/").at(-1)?.split(".")[0],
      );
    }
  });
});
