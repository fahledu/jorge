import { describe, expect, it } from "vitest";
import { type Fireball, fireballAt, fireballBox } from "./moving.ts";
import { fireballPassageErrors, fireballWindowHolds } from "./passage.ts";
import { simulateJump } from "./physics.ts";
import { MAP_HEIGHT, type Spawn } from "./tmj.ts";

const at = (phase: number, steps: number): Fireball =>
  fireballAt(phase, steps, { state: "hidden", risePx: 0, hurts: false });

describe("fireball cycle (plan 1h4b)", () => {
  it("hides 168 steps, rises 36 and falls 36, as a closed formula per step", () => {
    expect(at(0, 0)).toEqual({ state: "hidden", risePx: 0, hurts: false });
    expect(at(0, 167)).toEqual({ state: "hidden", risePx: 0, hurts: false });
    expect(at(0, 168)).toEqual({ state: "rising", risePx: 7, hurts: true });
    expect(at(0, 185).risePx).toBe(95);
    expect(at(0, 203)).toEqual({ state: "rising", risePx: 126, hurts: true });
    expect(at(0, 204)).toEqual({ state: "falling", risePx: 126, hurts: true });
    expect(at(0, 239)).toEqual({ state: "falling", risePx: 7, hurts: true });
    expect(at(0, 240)).toEqual(at(0, 0));
  });

  it("shifts by a quarter of the period per phase", () => {
    expect(at(1, 0).state).toBe("hidden");
    expect(at(3, 0)).toEqual({ state: "rising", risePx: 75, hurts: true });
  });

  it("hurts with a box 8 px wide, its top just under the top of the flame", () => {
    const box = fireballBox({ col: 4, row: 12 }, 50, { left: 0, top: 0, right: 0, bottom: 0 });
    expect(box).toEqual({ left: 77, right: 85, top: 13 * 18 - 50 + 1, bottom: 13 * 18 - 50 + 10 });
  });
});

describe("fireball waiting passage (ADR 0017, plan 1h4b)", () => {
  it("holds 3 whole jumps in the hidden part: 168 against 3 × 49", () => {
    expect(simulateJump({ run: true }).airSteps).toBe(49);
    expect(fireballWindowHolds()).toBe(true);
    expect(fireballWindowHolds(146)).toBe(false);
  });

  /**
   * Ground on row 13 (feet on 12) with a lava pit on rows 13 and 14; `B` a fireball on row
   * 12 over the pit, `^` a spike on the feet row, `P` the start of a mover over the pit.
   */
  function pit(line: string) {
    const width = line.length;
    const terrain = Array<number>(width * MAP_HEIGHT).fill(0);
    const spawns: Spawn[] = [];
    for (let col = 0; col < width; col += 1) {
      const ch = line[col] ?? ".";
      const lava = ch === "~" || ch === "B" || ch === "P";
      for (const row of [13, 14]) terrain[row * width + col] = lava ? 34 : 23;
      if (ch === "^") terrain[12 * width + col] = 69;
      const spawn = (type: Spawn["type"], extra = {}) =>
        spawns.push({ id: spawns.length + 1, type, x: 0, y: 0, col, row: 12, ...extra });
      if (ch === "B") spawn("fireball");
      if (ch === "P") spawn("mover", { length: 2, travel: 2, row: 11 });
    }
    return { width, terrain, spawns };
  }
  const errors = (line: string) => fireballPassageErrors(pit(line)).map((e) => e.col);

  it("accepts a pit of 3 with the ball in the middle and 2 standing columns each side", () => {
    expect(errors("...~B~...")).toEqual([]);
  });

  it("fails with the ball off the middle, a pit of 2 or 4, or a spike 2 columns out", () => {
    expect(errors("...B~~...")).toEqual([3]);
    expect(errors("...~B....")).toEqual([4]);
    expect(errors("...~B~~...")).toEqual([4]);
    expect(errors(".^.~B~...")).toEqual([4]);
  });

  it("fails with two balls in one pit or a mover over it", () => {
    expect(errors("...BBB...").length).toBe(3);
    expect(errors("...PB~...")).toEqual([4]);
  });
});
