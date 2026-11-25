import { describe, expect, it } from "vitest";
import {
  activeHeartCount,
  chunkWeight,
  difficultyWindow,
  enemyDensity,
  middleChunkCount,
  tierOf,
} from "./curve.ts";

describe("curve", () => {
  it("groups levels in tiers of 10", () => {
    expect([1, 10, 11, 100].map(tierOf)).toEqual([1, 1, 2, 10]);
  });

  it("has 8 middle chunks up to level 12, 9 on 13 and 16 on level 100", () => {
    expect([1, 10, 12, 13, 100].map(middleChunkCount)).toEqual([8, 8, 8, 9, 16]);
  });

  it("raises the enemy density from 0.8 to 1 (revision 1h4)", () => {
    expect(enemyDensity(1)).toBeCloseTo(0.8, 10);
    expect(enemyDensity(2)).toBeCloseTo(0.8 + 0.2 / 99, 10);
    expect(enemyDensity(10)).toBeCloseTo(0.8 + (0.2 * 9) / 99, 10);
    expect(enemyDensity(100)).toBeCloseTo(1, 10);
  });

  it("keeps 1 heart in tiers 1 to 3, 2 in tier 4 and 4 in tier 10", () => {
    expect([1, 3, 4, 7, 10].map(activeHeartCount)).toEqual([1, 1, 2, 3, 4]);
  });

  it("draws from two tiers below to one above, within 1 to 10 (revision 1h4)", () => {
    expect(difficultyWindow(1)).toEqual({ min: 1, max: 2 });
    expect(difficultyWindow(2)).toEqual({ min: 1, max: 3 });
    expect(difficultyWindow(9)).toEqual({ min: 7, max: 10 });
    expect(difficultyWindow(10)).toEqual({ min: 8, max: 10 });
  });

  it("weighs 3 at the tier, 2 one below, 1 two below or one above, 0 outside", () => {
    expect([1, 2, 3].map((d) => chunkWeight(1, d))).toEqual([3, 1, 0]);
    expect([6, 7, 8, 9, 10].map((d) => chunkWeight(9, d))).toEqual([0, 1, 2, 3, 1]);
    expect([10, 9, 8, 7, 11].map((d) => chunkWeight(10, d))).toEqual([3, 2, 1, 0, 1]);
  });
});
