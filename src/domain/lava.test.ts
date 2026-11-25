import { describe, expect, it } from "vitest";
import { isLava, isSolid, isSpike } from "./enemies.ts";
import { isLavaSurface, LAVA_TOP_PX, lavaBox, lavaShapeErrors } from "./lava.ts";
import { checkReachable } from "./reach.ts";
import { routeTally } from "./routes.ts";
import { MAP_HEIGHT } from "./tmj.ts";

const GROUND = 23;
const LAVA = 34;
const SPIKE = 69;

/** A 15-row map from its bottom rows: `#` ground, `~` lava, `^` spike, `S` start, `F` flag. */
function draw(lines: string[]) {
  const rows = [...Array<string>(MAP_HEIGHT - lines.length).fill(""), ...lines];
  const width = Math.max(...lines.map((l) => l.length));
  const terrain: number[] = [];
  let start = { x: 0, y: 0 };
  let flag = { x: 0, y: 0 };
  rows.forEach((line, row) => {
    for (let col = 0; col < width; col += 1) {
      const ch = line[col] ?? ".";
      terrain.push(ch === "#" ? GROUND : ch === "~" ? LAVA : ch === "^" ? SPIKE : 0);
      if (ch === "S") start = { x: col * 18 + 9, y: row * 18 + 9 };
      if (ch === "F") flag = { x: col * 18 + 9, y: row * 18 + 9 };
    }
  });
  return { width, terrain, start, flag, spawns: [] };
}

describe("lava (plan 1h4b)", () => {
  it("is lava and blocks like a spike, but is not solid", () => {
    expect([isLava(LAVA), isSpike(LAVA), isSolid(LAVA)]).toEqual([true, true, false]);
    expect(isLava(SPIKE)).toBe(false);
  });

  it("accepts a pit with lava on rows 13 and 14 and a pool sunk into the ground", () => {
    expect(lavaShapeErrors(draw(["##...##", "##~~~##", "##~~~##"]))).toEqual([]);
    expect(lavaShapeErrors(draw([".......", "##~~###", "#######"]))).toEqual([]);
  });

  it("rejects a pool standing on top of the ground", () => {
    expect(lavaShapeErrors(draw(["#.~...#", "#######", "#######"])).length).toBeGreaterThan(0);
  });

  it("rejects lava only on row 14, a pool of 2 rows, lava in the air and a low bank", () => {
    expect(lavaShapeErrors(draw(["##...##", "##...##", "##~~~##"])).length).toBeGreaterThan(0);
    expect(lavaShapeErrors(draw([".....", "#~###", "#~###", "#####"])).length).toBeGreaterThan(0);
    expect(lavaShapeErrors(draw(["..~..", ".....", "#####"])).length).toBeGreaterThan(0);
    const tooLow = draw(["#~~~#", "#~~~#"]);
    expect(lavaShapeErrors(tooLow).some((e) => e.message.includes("bank"))).toBe(true);
  });

  it("lets the validator jump 1 pool between floors, and 3 spikes and pools in a row", () => {
    expect(checkReachable(draw([".S.....F.", "####~####", "#########"]))).toEqual({ ok: true });
    expect(checkReachable(draw([".S..^..F.", "#####~~##", "#########"]))).toEqual({ ok: true });
    expect(checkReachable(draw([".S.^.....F.", "####~~~####", "###########"])).ok).toBe(false);
  });

  it("kills from the top of the drawn liquid on a surface cell, the whole cell below", () => {
    const box = { left: 0, top: 0, right: 0, bottom: 0 };
    expect(lavaBox({ col: 2, row: 13 }, true, box)).toEqual({
      left: 38,
      right: 52,
      top: 13 * 18 + LAVA_TOP_PX,
      bottom: 14 * 18,
    });
    expect(lavaBox({ col: 2, row: 14 }, false, box).top).toBe(14 * 18);
    const pit = draw(["##~~##", "##~~##"]);
    expect(isLavaSurface(pit.terrain, pit.width, 2, 13)).toBe(true);
    expect(isLavaSurface(pit.terrain, pit.width, 2, 14)).toBe(false);
  });

  it("counts a pool as one spike of danger and a pit as none (ADR 0016)", () => {
    const map = draw(["......", "##~#~~", "######"]);
    const zone = new Uint8Array(map.width * MAP_HEIGHT).fill(1);
    expect(routeTally({ ...map, zone }, 0, map.width - 1).zone.danger).toBe(3);
    const pit = draw(["#....#", "#~~~~#", "#~~~~#"]);
    expect(routeTally({ ...pit, zone }, 0, pit.width - 1).zone.danger).toBe(0);
  });
});
