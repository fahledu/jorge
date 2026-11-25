import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TILESET } from "./fixtures/maps.ts";
import { checkReachable, validatorReach } from "./reach.ts";
import { parseTmj, type Spawn } from "./tmj.ts";

/**
 * A 15-row map from a drawing of its bottom rows: `#` ground, `^` spike, `S` start, `F` flag
 * (both standing where they are drawn), `P` a cell of the track of a mover and `Q` of a
 * faller (one platform per run of letters), `T` a spike-timed and `D` a spike-drop, anything
 * else empty.
 */
function draw(lines: string[]) {
  const rows = [...Array<string>(15 - lines.length).fill(""), ...lines];
  const width = Math.max(...lines.map((l) => l.length));
  const terrain: number[] = [];
  let start = { x: 0, y: 0 };
  let flag = { x: 0, y: 0 };
  const spawns: Spawn[] = [];
  rows.forEach((line, row) => {
    for (const run of line.matchAll(/P+|Q+/g)) {
      const col = run.index;
      const cells = run[0].length;
      const mover = run[0][0] === "P";
      spawns.push({
        id: spawns.length + 1,
        type: mover ? "mover" : "faller",
        x: col * 18 + 9,
        y: row * 18 + 9,
        col,
        row,
        length: mover ? 2 : cells,
        ...(mover ? { travel: cells - 2 } : {}),
      });
    }
    // `M` a spring on its feet cell (revision 1h4b2).
    for (const one of line.matchAll(/M/g)) {
      spawns.push({
        id: spawns.length + 1,
        type: "spring",
        x: one.index * 18 + 9,
        y: row * 18 + 9,
        col: one.index,
        row,
      });
    }
    // `T` a spike-timed, `D` a spike-drop, each on one empty cell (ADR 0017).
    for (const one of line.matchAll(/[TD]/g)) {
      spawns.push({
        id: spawns.length + 1,
        type: one[0] === "T" ? "spike-timed" : "spike-drop",
        x: one.index * 18 + 9,
        y: row * 18 + 9,
        col: one.index,
        row,
      });
    }
    for (let col = 0; col < width; col += 1) {
      const ch = line[col] ?? ".";
      terrain.push(ch === "#" ? 23 : ch === "^" ? 69 : 0);
      const point = { x: col * 18 + 9, y: row * 18 + 9 };
      if (ch === "S") start = point;
      if (ch === "F") flag = point;
    }
  });
  return checkReachable({ width, terrain, start, flag, spawns });
}

const ground = (pattern: string): string[] => [pattern, pattern, pattern];

describe("validatorReach", () => {
  it("keeps one below the real jump: rise 3, gap 3, headroom 5", () => {
    expect(validatorReach()).toMatchObject({ rise: 3, gap: 3, headroomRows: 5 });
  });

  it("under a ceiling allows 1, 1 and 2 columns with 2, 3 and 4 free rows (ADR 0013)", () => {
    const { underCeiling } = validatorReach();
    expect([2, 3, 4].map((f) => underCeiling?.[f])).toEqual([1, 1, 2]);
  });
});

describe("spring launch (ADR 0013, revision 1h4b2)", () => {
  it("climbs 6 rows with 8 free over the feet, 5, 5, 4, 4, 4, 3 and 3 columns by rows climbed", () => {
    expect(validatorReach().spring).toEqual({
      rise: 6,
      headroomRows: 8,
      cols: [5, 5, 4, 4, 4, 3, 3],
    });
  });

  // Ground on row 12, the spring at (10, 11), columns 11 and 12 empty to the bottom, a wall
  // at column 13 with its top on row `top`; the flag on top of the wall.
  const wall = (top: number, spring = true) => {
    const rows: string[] = [];
    for (let row = 0; row < 15; row += 1) {
      let line = "";
      for (let col = 0; col < 17; col += 1) {
        if (col === 13 || col === 14 || col === 15 || col === 16) line += row >= top ? "#" : ".";
        else if (col >= 11) line += ".";
        else if (row >= 12) line += "#";
        else if (row === 11 && col === 10 && spring) line += "M";
        else if (row === 11 && col === 7) line += "S";
        else line += ".";
      }
      if (row === top - 1) line = `${line.slice(0, 15)}F.`;
      rows.push(line);
    }
    return rows;
  };

  it("crosses a gap of 2 up a wall 5 or 6 rows high only with the spring", () => {
    expect(draw(wall(7))).toEqual({ ok: true });
    expect(draw(wall(6))).toEqual({ ok: true });
    expect(draw(wall(7, false)).ok).toBe(false);
    expect(draw(wall(5)).ok).toBe(false);
  });
});

describe("checkReachable", () => {
  // Jump under a ceiling (ADR 0013, revision 1h4): a solid row above `f` free rows.
  const underCeiling = (f: number, feet: string): string[] => [
    "#".repeat(feet.length),
    ...Array<string>(f).fill(".".repeat(feet.length)),
    feet,
    ...ground("#".repeat(feet.length)),
  ];

  it("jumps one spike under a ceiling with 4 free rows, not with 2 or 3", () => {
    expect(draw(underCeiling(4, ".S..^..F."))).toEqual({ ok: true });
    expect(draw(underCeiling(3, ".S..^..F."))).toMatchObject({ ok: false });
    expect(draw(underCeiling(2, ".S..^..F."))).toMatchObject({ ok: false });
  });

  it("rejects two spikes in a row under a ceiling", () => {
    expect(draw(underCeiling(4, ".S..^^..F."))).toMatchObject({ ok: false });
  });

  it("rejects a spike hanging in the row above the feet under a ceiling", () => {
    const lines = underCeiling(4, ".S.....F.");
    lines[4] = "....^....";
    expect(draw(lines)).toMatchObject({ ok: false });
  });

  it("accepts a gap of 3 and rejects a gap of 4", () => {
    expect(draw([".S........F.", ...ground("#####...####")])).toEqual({ ok: true });
    expect(draw([".S.........F.", ...ground("#####....####")])).toEqual({
      ok: false,
      farthestCol: 4,
    });
  });

  it("accepts a step of 3 up and rejects a step of 4", () => {
    expect(draw(["......F.", "....####", "....####", ".S..####", ...ground("########")])).toEqual({
      ok: true,
    });
    expect(
      draw(["......F.", "....####", "....####", "....####", ".S..####", ...ground("########")]),
    ).toEqual({ ok: false, farthestCol: 3 });
  });

  it("accepts a step of 3 up across a gap of 3", () => {
    expect(
      draw([
        "........F.",
        ".......###",
        ".......###",
        ".S.....###",
        "####...###",
        "####...###",
        "####...###",
      ]),
    ).toEqual({ ok: true });
  });

  it("rejects a gap of 3 under a ceiling on row 6 and accepts it under row 5", () => {
    const ceiling = (row: number) => {
      const lines = Array<string>(15).fill("............");
      lines[row] = "############";
      lines[11] = ".S........F.";
      for (const r of [12, 13, 14]) lines[r] = "#####...####";
      return lines;
    };
    expect(draw(ceiling(6))).toEqual({ ok: false, farthestCol: 4 });
    expect(draw(ceiling(5))).toEqual({ ok: true });
  });

  it("does not jump up through a slab two rows above the feet", () => {
    expect(draw(["..F", "###", "...", "S..", "###"])).toEqual({ ok: false, farthestCol: 2 });
  });

  it("jumps over 1 and 3 spikes but not over 4", () => {
    expect(draw([".S...^.....F.", ...ground("#############")])).toEqual({ ok: true });
    expect(draw([".S...^^^...F.", ...ground("#############")])).toEqual({ ok: true });
    expect(draw([".S...^^^^..F.", ...ground("#############")])).toEqual({
      ok: false,
      farthestCol: 4,
    });
  });

  it("does not fall onto a spike", () => {
    // The ceiling on row 10 rules out jumps: only walking and falling are left.
    expect(draw(["###", "...", "S..", "#F#", "###"])).toEqual({ ok: true });
    expect(draw(["###", "...", "S.F", "#^#", "###"])).toEqual({ ok: false, farthestCol: 0 });
  });

  it("walks down and drops off ledges", () => {
    expect(draw([".S......", "####....", "####....", "####...F", "########"])).toEqual({
      ok: true,
    });
  });

  it("rejects a flag reachable only with a spring", () => {
    expect(
      draw([
        "......F.",
        "......##",
        "........",
        "........",
        "........",
        ".S......",
        ...ground("########"),
      ]),
    ).toEqual({ ok: false, farthestCol: 7 });
  });

  it("accepts the flag one row above where the player stands", () => {
    expect(draw([".S..F", "....#", "#####", "#####"])).toEqual({ ok: true });
  });

  it("rejects a start above a pit open to the bottom", () => {
    expect(draw(["..S...F.", "##.#####", "##.#####", "##.#####"])).toEqual({
      ok: false,
      farthestCol: 2,
    });
  });

  it("treats the sides and the top of the map as walls", () => {
    // Standing on row 4 the headroom reaches above the map: no jump, only walking.
    expect(draw(["S...F", "#####", ...Array(9).fill("....."), "....."])).toEqual({ ok: true });
    expect(draw(["S..F.", "##.##", ...Array(9).fill("....."), "....."]).ok).toBe(false);
  });

  it("passes the real level 1", () => {
    const json = JSON.parse(readFileSync("levels/manual/001.tmj", "utf8"));
    const parsed = parseTmj(json, {
      kind: "manual",
      file: "levels/manual/001.tmj",
      tileset: TILESET,
    });
    if (!parsed.ok) throw new Error("level 1 does not parse");
    const { map } = parsed;
    const point = (type: string) => map.spawns.find((s) => s.type === type) ?? { x: 0, y: 0 };
    expect(
      checkReachable({
        width: map.width,
        terrain: map.terrain,
        start: point("start"),
        flag: point("flag"),
      }),
    ).toEqual({ ok: true });
  });
});

describe("checkReachable with the platforms of ADR 0017", () => {
  it("crosses a gap of 6 on a mover covering it, and not without it", () => {
    expect(draw([".S.........F.", "####PPPPPP###", "####......###", "####......###"])).toEqual({
      ok: true,
    });
    expect(draw([".S.........F.", ...ground("####......###")])).toMatchObject({ ok: false });
  });

  it("a track leaving 4 columns to the other border fails, 3 passes", () => {
    const gap = (track: string, rest: string) => [
      `.S${".".repeat(track.length + rest.length + 2)}F.`,
      `####${track}${rest}###`,
      `####${".".repeat(track.length + rest.length)}###`,
      `####${".".repeat(track.length + rest.length)}###`,
    ];
    expect(draw(gap("PPPPPP", "...")).ok).toBe(true);
    expect(draw(gap("PPPPPP", "....")).ok).toBe(false);
  });

  it("does not board a mover from a faller; from the ground it does", () => {
    const route = (pillar: string) => [
      ".S................F.",
      `####.${pillar}...PPPPPP#####`,
      `####.${pillar === "Q" ? "." : "#"}.........#####`,
      `####.${pillar === "Q" ? "." : "#"}.........#####`,
    ];
    expect(draw(route("Q"))).toMatchObject({ ok: false });
    expect(draw(route("#"))).toEqual({ ok: true });
  });

  it("crosses a gap on a faller like on solid ground", () => {
    expect(draw([".S.........F.", "####..QQ..###", "####......###", "####......###"])).toEqual({
      ok: true,
    });
  });
});

describe("checkReachable with the spikes of ADR 0017", () => {
  it("jumps over 3 spike-timed in a row and not over 4: never counts on them down", () => {
    expect(draw([".S..TTT...F.", ...ground("############")])).toEqual({ ok: true });
    expect(draw([".S..TTTT...F.", ...ground("#############")])).toMatchObject({ ok: false });
  });

  it("walks under a spike-drop on the ceiling of a passage", () => {
    expect(
      draw([
        "....#####.....",
        ".....D........",
        "..............",
        ".S..........F.",
        ...ground("##############"),
      ]),
    ).toEqual({ ok: true });
  });

  it("rejects a jump that needs to cross the cell of a spike-drop", () => {
    const wall = (spike: string) => [
      ".....#........",
      `.....${spike}........`,
      "..............",
      "..........F...",
      "......########",
      "......########",
      ".S....########",
      ...ground("##############"),
    ];
    expect(draw(wall("."))).toEqual({ ok: true });
    expect(draw(wall("D"))).toMatchObject({ ok: false });
  });
});
