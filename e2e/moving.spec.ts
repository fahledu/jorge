import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { watchProblems } from "./problems.ts";

// What moves (ADR 0017, plan 1h3): riding a mover across a gap of 6, a faller that falls and
// comes back, a spike that goes up and down and a spike that falls from a ceiling. The levels
// are read from the versioned files, so the test does not fix level numbers or columns.
interface LevelObject {
  id: number;
  type: string;
  x: number;
  y: number;
  properties?: { name: string; value: number }[];
}
interface LevelFile {
  width: number;
  layers: { name: string; data?: number[]; objects?: LevelObject[] }[];
}
interface Platform {
  id: number;
  col: number;
  row: number;
  length: number;
  travel: number;
}

const TILE = 18;
const read = (n: number): LevelFile =>
  JSON.parse(
    readFileSync(
      path.join(
        import.meta.dirname,
        "..",
        "levels/generated",
        `${String(n).padStart(3, "0")}.json`,
      ),
      "utf8",
    ),
  );

/** The first level with a platform of the type that `fits`, and the platform. */
function firstWith(
  type: "mover" | "faller",
  fits: (platform: Platform, solid: (col: number, row: number) => boolean) => boolean,
): { n: number; platform: Platform } {
  for (let n = 2; n <= 100; n += 1) {
    const level = read(n);
    const terrain = level.layers.find((l) => l.name === "terrain")?.data ?? [];
    const solid = (col: number, row: number): boolean =>
      row < 15 && (terrain[row * level.width + col] ?? 0) !== 0;
    for (const o of level.layers.find((l) => l.name === "spawns")?.objects ?? []) {
      if (o.type !== type) continue;
      const prop = (name: string): number => o.properties?.find((p) => p.name === name)?.value ?? 0;
      const platform = {
        id: o.id,
        col: Math.floor(o.x / TILE),
        row: Math.floor(o.y / TILE),
        length: prop("length"),
        travel: prop("travel"),
      };
      if (fits(platform, solid)) return { n, platform };
    }
  }
  throw new Error(`no level with a fitting ${type}`);
}

/** The first level with a spike of the type that `fits` (cell of the spike). */
function firstSpike(
  type: "spike-timed" | "spike-drop",
  fits: (
    spike: { id: number; col: number; row: number },
    solid: (col: number, row: number) => boolean,
    spawnAt: (col: number, row: number) => boolean,
  ) => boolean,
): { n: number; spike: { id: number; col: number; row: number } } {
  for (let n = 2; n <= 100; n += 1) {
    const level = read(n);
    const terrain = level.layers.find((l) => l.name === "terrain")?.data ?? [];
    const objects = level.layers.find((l) => l.name === "spawns")?.objects ?? [];
    const solid = (col: number, row: number): boolean =>
      row < 15 && (terrain[row * level.width + col] ?? 0) !== 0;
    const spawnAt = (col: number, row: number): boolean =>
      objects.some((o) => Math.floor(o.x / TILE) === col && Math.floor(o.y / TILE) === row);
    for (const o of objects) {
      if (o.type !== type) continue;
      const spike = { id: o.id, col: Math.floor(o.x / TILE), row: Math.floor(o.y / TILE) };
      if (fits(spike, solid, spawnAt)) return { n, spike };
    }
  }
  throw new Error(`no level with a fitting ${type}`);
}

/** The cell of the player's feet. */
async function feet(page: Page): Promise<{ col: number; row: number }> {
  const player = await page.evaluate(() => window.__jorgeTest?.player());
  if (!player) throw new Error("no player");
  return { col: Math.floor(player.x / TILE), row: Math.floor((player.bottom - 1) / TILE) };
}

let problems: string[] = [];

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the platforms do not depend on the input");
  problems = await watchProblems(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Jogar" }).click();
  await page.waitForFunction(() => window.__jorgeTest?.state().status === "playing");
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test("rides a mover across a gap of 6 and walks off on the other side", async ({ page }) => {
  // A platform of 3 on a track of 6 or more on the ground row, ground on both ends, a gap under.
  const { n, platform } = firstWith(
    "mover",
    (p, solid) =>
      p.length === 3 &&
      p.length + p.travel >= 6 &&
      solid(p.col - 1, p.row) &&
      !solid(p.col - 1, p.row - 1) &&
      solid(p.col + p.length + p.travel, p.row) &&
      !solid(p.col + 1, p.row + 1),
  );
  const { id, col, row, travel } = platform;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), {
    c: col - 1,
    r: row - 1,
  });
  const attempt = await page.evaluate(() => window.__jorgeTest?.state().attempt);
  // Wait for it far away, then back at the left end: its stop there has just begun.
  await page.waitForFunction(
    ([moverId, end]) =>
      window.__jorgeTest?.moving()?.movers.find((m) => m.id === moverId)?.left === end,
    [id, (col + travel) * TILE],
    { polling: "raf" },
  );
  await page.waitForFunction(
    ([moverId, end]) =>
      window.__jorgeTest?.moving()?.movers.find((m) => m.id === moverId)?.left === end,
    [id, col * TILE],
    { polling: "raf" },
  );
  // A short walk right puts the player on it; then it stands still and is carried.
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(
    (moverId) => window.__jorgeTest?.moving()?.standingOn === moverId,
    id,
    { polling: "raf" },
  );
  // A little further on, off its edge; the check that it is still stopped went with 1h4b2
  // (the first fitting mover now has a shorter walk to it than to the stop).
  await page.waitForTimeout(150);
  await page.keyboard.up("ArrowRight");
  await page.waitForFunction(
    ([moverId, end]) =>
      window.__jorgeTest?.moving()?.movers.find((m) => m.id === moverId)?.left === end,
    [id, (col + travel) * TILE],
    { polling: "raf" },
  );
  expect(await page.evaluate(() => window.__jorgeTest?.moving()?.standingOn)).toBe(id);
  // At the right end, the ground starts where the track ends.
  const exit = col + platform.length + travel;
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(exit + 1);
  await page.keyboard.up("ArrowRight");
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.player()))?.onGround)
    .toBe(true);
  expect(await feet(page)).toMatchObject({ row: row - 1 });
  const state = await page.evaluate(() => window.__jorgeTest?.state());
  expect(state).toMatchObject({ status: "playing", attempt, hearts: 3 });
});

test("a faller shakes, falls with the player on it and is back 3 s later", async ({ page }) => {
  // A faller on the ground row with ground left of the gap it sits in.
  const { n, platform } = firstWith(
    "faller",
    (p, solid) => solid(p.col - 3, p.row) && !solid(p.col, p.row + 1),
  );
  const { id, col, row } = platform;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  const state = (): Promise<string | undefined> =>
    page.evaluate(
      (fallerId) => window.__jorgeTest?.moving()?.fallers.find((f) => f.id === fallerId)?.state,
      id,
    );
  expect(await state()).toBe("idle");
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), { c: col, r: row - 1 });
  await expect.poll(state).toBe("shaking");
  // Once it falls the player falls with it; it is put back on the ground before the bottom.
  const fell = await page.evaluate(
    ({ fallerId, top, safeCol, safeRow }) =>
      new Promise<{ steps: number; bottom: number }>((resolve) => {
        const check = (): void => {
          const hooks = window.__jorgeTest;
          const moving = hooks?.moving();
          const player = hooks?.player();
          const faller = moving?.fallers.find((f) => f.id === fallerId);
          if (moving && player && faller?.state === "falling" && player.bottom > top + 4) {
            hooks?.placePlayer(safeCol, safeRow);
            resolve({ steps: moving.steps, bottom: player.bottom });
          } else requestAnimationFrame(check);
        };
        check();
      }),
    { fallerId: id, top: row * TILE, safeCol: col - 3, safeRow: row - 1 },
  );
  expect(fell.bottom).toBeGreaterThan(row * TILE);
  // Seen in the page on every frame, like the fall: under load a frame runs several steps.
  const back = await page.evaluate(
    (fallerId) =>
      new Promise<number>((resolve) => {
        const check = (): void => {
          const moving = window.__jorgeTest?.moving();
          const faller = moving?.fallers.find((f) => f.id === fallerId);
          if (moving && faller?.state === "idle") resolve(moving.steps);
          else requestAnimationFrame(check);
        };
        check();
      }),
    id,
  );
  // 180 steps from the start of the fall, each end seen within a few steps.
  expect(Math.abs(back - fell.steps - 180)).toBeLessThanOrEqual(12);
  expect(await page.evaluate(() => window.__jorgeTest?.state().status)).toBe("playing");
});

test("a spike-timed hurts when up and not when down", async ({ page }) => {
  // Two free cells of flat ground left of it, with nothing spawned there.
  const { n, spike } = firstSpike(
    "spike-timed",
    (t, solid, spawnAt) =>
      [1, 2].every((d) => solid(t.col - d, t.row + 1) && !solid(t.col - d, t.row)) &&
      !spawnAt(t.col - 1, t.row) &&
      !spawnAt(t.col - 2, t.row),
  );
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  const safe = { c: spike.col - 2, r: spike.row };
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), safe);
  // Down: stand on it for 20 steps, then step aside; all in the page, before it rises.
  const hearts = await page.evaluate(
    ({ id, col, row, safeCol }) =>
      new Promise<number>((resolve) => {
        let placedAt: number | null = null;
        const check = (): void => {
          const hooks = window.__jorgeTest;
          const moving = hooks?.moving();
          const timed = moving?.timedSpikes.find((t) => t.id === id);
          if (!hooks || !moving || !timed) return void requestAnimationFrame(check);
          if (placedAt === null && timed.state === "lowered") {
            hooks.placePlayer(col, row);
            placedAt = moving.steps;
          } else if (placedAt !== null && moving.steps - placedAt >= 20) {
            hooks.placePlayer(safeCol, row);
            resolve(hooks.state().hearts);
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      }),
    { id: spike.id, col: spike.col, row: spike.row, safeCol: safe.c },
  );
  expect(hearts).toBe(3);
  // Up: standing on it hurts. Placed in the page on the first frame it is up, with most of
  // its 90 steps up still ahead (a frame may run several steps under load).
  await page.evaluate(
    ({ id, col, row }) =>
      new Promise<void>((resolve) => {
        const check = (): void => {
          const hooks = window.__jorgeTest;
          const timed = hooks?.moving()?.timedSpikes.find((t) => t.id === id);
          if (hooks && timed?.state === "raised") {
            hooks.placePlayer(col, row);
            resolve();
          } else requestAnimationFrame(check);
        };
        check();
      }),
    { id: spike.id, col: spike.col, row: spike.row },
  );
  await expect
    .poll(async () => (await page.evaluate(() => window.__jorgeTest?.state()))?.hearts)
    .toBe(2);
});

test("a spike-drop falls when the player comes near and is passed under once gone", async ({
  page,
}) => {
  // Flat floor from 2 columns left to 2 columns right of it.
  const { n, spike } = firstSpike("spike-drop", (d, solid, spawnAt) => {
    let floor = d.row + 1;
    while (floor < 15 && !solid(d.col, floor)) floor += 1;
    return [-2, -1, 0, 1, 2].every(
      (k) =>
        solid(d.col + k, floor) &&
        !solid(d.col + k, floor - 1) &&
        !solid(d.col + k, floor - 2) &&
        !spawnAt(d.col + k, floor - 1),
    );
  });
  let floorRow = spike.row + 1;
  const terrain = read(n).layers.find((l) => l.name === "terrain")?.data ?? [];
  while ((terrain[floorRow * read(n).width + spike.col] ?? 0) === 0) floorRow += 1;
  const row = floorRow - 1;
  await page.evaluate((levelNumber) => window.__jorgeTest?.openLevel(levelNumber), n);
  await page.evaluate(() => window.__jorgeTest?.freezeEnemies(true));
  const state = (): Promise<string | undefined> =>
    page.evaluate(
      (id) => window.__jorgeTest?.moving()?.dropSpikes.find((d) => d.id === id)?.state,
      spike.id,
    );
  // Two columns away it stays on the ceiling.
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), {
    c: spike.col - 2,
    r: row,
  });
  await page.waitForTimeout(300);
  expect(await state()).toBe("armed");
  // In the next column it shakes, falls and vanishes; then the player walks under it.
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), {
    c: spike.col - 1,
    r: row,
  });
  await expect.poll(state).toBe("shaking");
  await expect.poll(state, { timeout: 8000 }).toBe("gone");
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await feet(page)).col).toBeGreaterThanOrEqual(spike.col + 2);
  await page.keyboard.up("ArrowRight");
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts)).toBe(3);
  // Back on the ceiling 3 s later; standing under it, it falls on the player. Waiting 2
  // columns off, so it is not set off again the step it is back.
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), {
    c: spike.col - 3,
    r: row,
  });
  await expect.poll(state, { timeout: 10000 }).toBe("armed");
  await page.evaluate(({ c, r }) => window.__jorgeTest?.placePlayer(c, r), {
    c: spike.col,
    r: row,
  });
  await expect.poll(state, { timeout: 8000 }).toBe("gone");
  expect(await page.evaluate(() => window.__jorgeTest?.state().hearts)).toBe(2);
});
