// How each theme looks (ADR 0015; plans 1g2 and 1g3): which strip of the background sheet,
// the flat sky color and an optional tint over the strip, and the URL of each expansion
// sheet. Visual only: neither the domain nor the level build imports it, so no level file
// depends on it.

import marbleUrl from "../../assets/kenney/pixel-platformer-blocks/Tilemap/marble_packed.png";
import rockUrl from "../../assets/kenney/pixel-platformer-blocks/Tilemap/rock_packed.png";
import farmUrl from "../../assets/kenney/pixel-platformer-farm/Tilemap/tilemap_packed.png";
import foodUrl from "../../assets/kenney/pixel-platformer-food/Tilemap/tilemap_packed.png";
import industrialUrl from "../../assets/kenney/pixel-platformer-industrial/Tilemap/tilemap_packed.png";
import type { Theme } from "../domain/theme.ts";

export interface ThemeLook {
  /** Strip of `tilemap-backgrounds_packed.png`: left edge and width, px (2 cells of 24). */
  strip: { x: number; width: number };
  /** Flat sky, 0xRRGGBB; it also replaces the strip's own sky color behind the hills. */
  sky: number;
  /** Multiplied over the hills and the base of the strip, or none. */
  tint: number | null;
}

const STRIP = {
  paleTrees: { x: 0, width: 48 },
  palePines: { x: 48, width: 48 },
  orangePalms: { x: 96, width: 48 },
  greenTrees: { x: 144, width: 48 },
} as const;

/** The ten themes; the type makes a theme without a look a compile error (plan 1g3). */
export const THEME_LOOKS: Record<Theme, ThemeLook> = {
  meadow: { strip: STRIP.greenTrees, sky: 0x9fd8ff, tint: null },
  forest: { strip: STRIP.greenTrees, sky: 0xa6cdb0, tint: 0x7aa07a },
  farm: { strip: STRIP.greenTrees, sky: 0xcfeaff, tint: 0xe6d58a },
  desert: { strip: STRIP.orangePalms, sky: 0xffe0aa, tint: null },
  cave: { strip: STRIP.paleTrees, sky: 0x2b2540, tint: 0x5a4f73 },
  factory: { strip: STRIP.paleTrees, sky: 0x9aa3ad, tint: 0x6e7682 },
  temple: { strip: STRIP.orangePalms, sky: 0x7fb6e0, tint: null },
  snow: { strip: STRIP.palePines, sky: 0xe3f2ff, tint: null },
  candy: { strip: STRIP.palePines, sky: 0xffd6ec, tint: 0xf4a6cf },
  castle: { strip: STRIP.palePines, sky: 0x4a5a8a, tint: 0x6a7aa8 },
};

export function themeLook(theme: Theme): ThemeLook {
  return THEME_LOOKS[theme];
}

/**
 * URL of each expansion sheet by the name of its embedded tileset (`EXPANSION_SHEETS`); the
 * scene loads only the one of the level it opens (plan 1g3, decision 6).
 */
export const EXPANSION_TEXTURES: Record<string, string> = {
  farm: farmUrl,
  industrial: industrialUrl,
  marble: marbleUrl,
  food: foodUrl,
  rock: rockUrl,
};
