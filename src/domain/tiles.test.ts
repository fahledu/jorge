import { describe, expect, it } from "vitest";
import { PLATFORM_TILES, platformFrames } from "./tiles.ts";

describe("platformFrames (ADR 0017)", () => {
  const tiles = PLATFORM_TILES.mover;

  it("draws the middle alone, the two ends, and ends around the middles", () => {
    expect(platformFrames(tiles, 1)).toEqual([49]);
    expect(platformFrames(tiles, 2)).toEqual([48, 50]);
    expect(platformFrames(tiles, 4)).toEqual([48, 49, 49, 50]);
    expect(platformFrames(PLATFORM_TILES.faller, 3)).toEqual([153, 154, 155]);
  });
});
