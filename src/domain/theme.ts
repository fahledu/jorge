// Visual themes by block of 10 levels (ADR 0015): which tiles a level is drawn with. The
// five expansion themes draw from their own sheet, embedded as a second tileset (ADR 0012).
import { THEME_TILES } from "./tiles.ts";

/** In the order of the tiers: the theme of tier `n` is `THEMES[n - 1]`. */
export const THEMES = [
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
] as const;
export type Theme = (typeof THEMES)[number];

export function themeOf(tier: number): Theme {
  const theme = THEMES[tier - 1];
  if (!Number.isInteger(tier) || theme === undefined) {
    throw new Error(`tier must be 1 to ${THEMES.length}, got ${tier}`);
  }
  return theme;
}

/**
 * Swaps the tiles of the base palette for the theme's, tile by tile (ADR 0015). Decoration
 * with no equivalent leaves the map; terrain never does. The table is a parameter for the
 * tests; a theme missing from it is an error, never a silent default.
 */
export function applyTheme(
  terrain: readonly number[],
  decor: readonly number[],
  theme: Theme,
  table: Partial<Record<Theme, ReadonlyMap<number, number>>> = THEME_TILES,
): { terrain: number[]; decor: number[] } {
  const tiles = table[theme];
  if (tiles === undefined) throw new Error(`theme "${theme}" has no tile table`);
  const swap = (gid: number): number => (gid === 0 ? 0 : (tiles.get(gid) ?? gid));
  return {
    terrain: terrain.map((gid) => {
      const swapped = swap(gid);
      if (swapped === 0 && gid !== 0) throw new Error(`terrain tile ${gid} has no ${theme} tile`);
      return swapped;
    }),
    decor: decor.map(swap),
  };
}
